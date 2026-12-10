import React, { useEffect, useRef, useState } from 'react';
import { Check, Crown, Loader2, Lock, Save, Trash2, Upload, Volume2 } from 'lucide-react';
import { AudioPlayer } from '../components/AudioPlayer';
import { VoiceRecorder } from '../components/VoiceRecorder';
import {
  createVoiceProfile,
  deleteVoiceProfile,
  fetchSharedVoices,
  fetchVoiceProfiles,
  saveGenerationRecord,
} from '../services/firestoreService';
import { RateLimitError, requestSpeechGeneration } from '../services/ttsClient';
import type { SharedVoice, TTSModel, UserProfile, VoiceProfile } from '../types/studio';
import { audioExtension, blobToDataUrl, prepareReferenceAudio } from '../utils/audioUtils';
import {
  canAffordGeneration,
  countChars,
  BUILTIN_VOICES,
  EMOTION_TAGS,
  isAdminEmail,
  modelNeedsReference,
  RATE_LIMIT_PER_MIN,
} from '../utils/studioLogic';

/** เสียงในคลังที่แสดงให้เลือก: เสียงเริ่มต้นของ zgen + เสียงที่แอดมินเพิ่ม */
interface LibraryVoice {
  id: string;
  name: string;
  description: string;
  audioUrl: string;
  /** เสียงตัวอย่างที่ให้กดฟัง (ไม่ใช่ไฟล์ต้นแบบ) */
  previewUrl: string;
  referenceText: string;
  nativeVoiceId?: string;
  builtin: boolean;
  featured?: boolean;
  badge?: string;
}

interface VoicePrefs {
  modelId?: string;
  voice?: string;
  libraryId?: string;
}

const prefsKey = (uid: string) => `zgen:voicePrefs:${uid}`;

function loadVoicePrefs(uid: string): VoicePrefs | null {
  try {
    const raw = localStorage.getItem(prefsKey(uid));
    return raw ? (JSON.parse(raw) as VoicePrefs) : null;
  } catch {
    return null;
  }
}

/** ประโยคให้ผู้ใช้อ่านตอนอัดเสียงตัวเอง เพื่อใช้เป็นเสียงต้นแบบและคำถอดเสียง */
const OWN_VOICE_SCRIPT =
  'สวัสดีครับ วันนี้อากาศดีมาก ผมกำลังอัดเสียงของตัวเองเพื่อใช้ในการสร้างเสียงพูด ' +
  'หนึ่ง สอง สาม สี่ ห้า ขอบคุณที่รับฟังนะครับ แล้วพบกันใหม่';

interface StudioPageProps {
  user: UserProfile;
  models: TTSModel[];
  onGenerated?: () => void;
}

export const StudioPage: React.FC<StudioPageProps> = ({ user, models, onGenerated }) => {
  const defaultModel = models.find((m) => m.isDefault) || models[0];
  // จำเสียง/โมเดลที่เลือกไว้ต่อบัญชี: เปิดเว็บครั้งหน้าก็ใช้น้ำเสียงเดิม
  const [savedPrefs] = useState<VoicePrefs | null>(() => loadVoicePrefs(user.uid));
  const [selectedModelId, setSelectedModelId] = useState<string>(
    savedPrefs?.modelId || defaultModel?.id || ''
  );
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'standard' | 'clone'>('standard');
  const [selectedVoice, setSelectedVoice] = useState<string>(savedPrefs?.voice || 'default');
  const isAdmin = isAdminEmail(user.email);

  // คลังเสียง: เสียงเริ่มต้นของ zgen + เสียงที่แอดมินเพิ่ม (ค่าเริ่มต้นเลือกเสียงแรกไว้เลย)
  const [sharedVoices, setSharedVoices] = useState<SharedVoice[]>([]);
  const [selectedSharedId, setSelectedSharedId] = useState<string>(
    savedPrefs ? savedPrefs.libraryId || '' : BUILTIN_VOICES[0].id
  );
  const libraryVoices: LibraryVoice[] = [
    ...BUILTIN_VOICES.map((v) => ({ ...v, builtin: true })),
    ...sharedVoices.map((v) => ({
      id: v.id,
      name: v.name,
      description: v.description,
      audioUrl: v.audioUrl,
      previewUrl: v.previewUrl || v.audioUrl,
      referenceText: v.referenceText,
      builtin: false,
    })),
  ];
  const selectedLibraryVoice = libraryVoices.find((v) => v.id === selectedSharedId);

  useEffect(() => {
    try {
      localStorage.setItem(
        prefsKey(user.uid),
        JSON.stringify({ modelId: selectedModelId, voice: selectedVoice, libraryId: selectedSharedId })
      );
    } catch {
      // localStorage ใช้ไม่ได้ (เช่นโหมดส่วนตัว) ก็แค่ไม่จำ
    }
  }, [user.uid, selectedModelId, selectedVoice, selectedSharedId]);

  // Rate-limit cooldown (วินาทีที่ต้องรอ)
  const [cooldownSec, setCooldownSec] = useState(0);

  // Voice cloning state
  const [voiceProfiles, setVoiceProfiles] = useState<VoiceProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [refAudioDataUrl, setRefAudioDataUrl] = useState<string>('');
  const [refAudioUploadBlob, setRefAudioUploadBlob] = useState<Blob | null>(null);
  const [refAudioMime, setRefAudioMime] = useState<string>('audio/wav');
  const [refAudioDuration, setRefAudioDuration] = useState<number>(0);
  const [refAudioLabel, setRefAudioLabel] = useState<string>('');
  const [referenceText, setReferenceText] = useState<string>('');
  const [saveProfileName, setSaveProfileName] = useState<string>('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  // Generation state
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resultAudioUrl, setResultAudioUrl] = useState('');
  const [resultMeta, setResultMeta] = useState<{
    chars: number;
    durationMs: number;
    modelName: string;
    mimeType: string;
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!selectedModelId && defaultModel) {
      setSelectedModelId(defaultModel.id);
    } else if (selectedModelId && models.length > 0 && !models.some((m) => m.id === selectedModelId)) {
      setSelectedModelId(defaultModel?.id || models[0].id);
    }
  }, [models, defaultModel, selectedModelId]);

  useEffect(() => {
    void fetchSharedVoices()
      .then(setSharedVoices)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = setTimeout(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldownSec]);

  useEffect(() => {
    void fetchVoiceProfiles(user.uid)
      .then(setVoiceProfiles)
      .catch(() => {});
  }, [user.uid]);

  const currentModel = models.find((m) => m.id === selectedModelId) || models[0];
  const charCount = countChars(text);
  const maxChars = currentModel?.maxChars || 2000;
  const overCharLimit = charCount > maxChars;

  const insertEmotionTag = (tag: string) => {
    const el = textareaRef.current;
    if (!el) {
      setText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${tag} `);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const before = text.slice(0, start);
    const after = text.slice(end);
    const prefixSpace = before && !before.endsWith(' ') && !before.endsWith('\n') ? ' ' : '';
    const next = `${before}${prefixSpace}${tag} ${after}`;
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + prefixSpace.length + tag.length + 1;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleFileSelected = async (file: File) => {
    setErrorMsg('');
    setSelectedProfileId('');
    try {
      const prepared = await prepareReferenceAudio(file);
      setRefAudioDataUrl(prepared.dataUrl);
      setRefAudioUploadBlob(prepared.uploadBlob);
      setRefAudioMime(prepared.mimeType);
      setRefAudioDuration(prepared.durationSec);
      setRefAudioLabel(`${file.name} (${prepared.durationSec.toFixed(1)} วินาที)`);
    } catch (err) {
      setRefAudioDataUrl('');
      setRefAudioUploadBlob(null);
      setRefAudioLabel('');
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์เสียงได้');
    }
  };

  const handleMicRecorded = async (blob: Blob, _rawDuration: number) => {
    setErrorMsg('');
    setSelectedProfileId('');
    try {
      const prepared = await prepareReferenceAudio(blob);
      setRefAudioDataUrl(prepared.dataUrl);
      setRefAudioUploadBlob(prepared.uploadBlob);
      setRefAudioMime(prepared.mimeType);
      setRefAudioDuration(prepared.durationSec);
      setRefAudioLabel(`เสียงที่อัดจากไมค์ (${prepared.durationSec.toFixed(1)} วินาที)`);
    } catch (err) {
      setRefAudioDataUrl('');
      setRefAudioUploadBlob(null);
      setRefAudioLabel('');
      setErrorMsg(err instanceof Error ? err.message : 'ไฟล์เสียงที่อัดไม่ผ่านเงื่อนไข 10–60 วินาที');
    }
  };

  const handleSelectSavedProfile = async (profile: VoiceProfile) => {
    setErrorMsg('');
    setSelectedProfileId(profile.id);
    setReferenceText(profile.referenceText || '');
    setRefAudioLabel(`${profile.name} (${profile.durationSec} วินาที)`);
    setRefAudioDuration(profile.durationSec);
    setRefAudioMime(profile.mimeType);
    setRefAudioUploadBlob(null);
    setConsentChecked(true);

    try {
      const res = await fetch(profile.audioUrl);
      const blob = await res.blob();
      const dataUrl = await blobToDataUrl(blob);
      setRefAudioDataUrl(dataUrl);
    } catch {
      setErrorMsg('ไม่สามารถโหลดไฟล์เสียงต้นแบบที่บันทึกไว้ได้ กรุณาลองอัปโหลดใหม่');
    }
  };

  const handleSaveVoiceProfile = async () => {
    setErrorMsg('');
    if (!refAudioUploadBlob) {
      setErrorMsg('กรุณาอัปโหลดหรืออัดเสียงต้นแบบก่อนบันทึก');
      return;
    }
    if (!saveProfileName.trim()) {
      setErrorMsg('กรุณาตั้งชื่อโปรไฟล์เสียงของฉัน');
      return;
    }
    if (!consentChecked) {
      setErrorMsg('กรุณาติ๊กยืนยันสิทธิ์การใช้งานเสียงต้นแบบก่อนบันทึก');
      return;
    }

    setSavingProfile(true);
    try {
      const created = await createVoiceProfile({
        uid: user.uid,
        name: saveProfileName.trim(),
        referenceText,
        audioBlob: refAudioUploadBlob,
        durationSec: refAudioDuration,
        mimeType: refAudioMime,
      });
      setVoiceProfiles((prev) => [created, ...prev]);
      setSelectedProfileId(created.id);
      setSaveProfileName('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'บันทึกเสียงของฉันไม่สำเร็จ');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteProfile = async (profile: VoiceProfile) => {
    try {
      await deleteVoiceProfile(profile.id, profile.storagePath);
      setVoiceProfiles((prev) => prev.filter((p) => p.id !== profile.id));
      if (selectedProfileId === profile.id) {
        setSelectedProfileId('');
        setRefAudioDataUrl('');
        setRefAudioLabel('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ลบโปรไฟล์เสียงไม่สำเร็จ');
    }
  };

  const handleGenerate = async () => {
    setErrorMsg('');
    if (!currentModel) {
      setErrorMsg('ยังไม่มีโมเดลเสียงที่เปิดใช้งาน');
      return;
    }
    if (!text.trim()) {
      setErrorMsg('กรุณาพิมพ์ข้อความที่ต้องการสร้างเสียง');
      return;
    }
    if (overCharLimit) {
      setErrorMsg(`ข้อความยาวเกินขีดจำกัดของโมเดล (${charCount}/${maxChars} ตัวอักษร)`);
      return;
    }

    if (cooldownSec > 0) {
      setErrorMsg(`ติดลิมิตการใช้งาน กรุณารออีก ${cooldownSec} วินาที แล้วค่อยเจนต่อ`);
      return;
    }

    let sharedVoice: LibraryVoice | undefined =
      mode === 'standard' ? selectedLibraryVoice : undefined;
    // โมเดลที่พูดไทยได้เฉพาะเมื่อมีเสียงต้นแบบ: ถ้ายังไม่ได้เลือก ใช้เสียงเริ่มต้นตัวแรกให้
    if (mode === 'standard' && !sharedVoice && modelNeedsReference(currentModel.openrouterModelId)) {
      sharedVoice = { ...BUILTIN_VOICES[0], builtin: true };
    }
    // ถ้าโมเดลมีเสียงชื่อเดียวกันในตัว (เช่น HeyGen) ใช้เสียงในตัวเลย ไม่ต้องโคลน
    const nativeVoiceId =
      sharedVoice?.nativeVoiceId &&
      (currentModel.voices || []).some((v) => v.voiceId === sharedVoice?.nativeVoiceId)
        ? sharedVoice.nativeVoiceId
        : undefined;
    if (sharedVoice && !nativeVoiceId && !currentModel.supportsCloning) {
      setErrorMsg('โมเดลที่เลือกใช้เสียงจากคลังไม่ได้ กรุณาเปลี่ยนโมเดลหรือเลือกเสียงของโมเดล');
      return;
    }

    if (mode === 'clone') {
      if (!currentModel.supportsCloning) {
        setErrorMsg('โมเดลที่เลือกไม่รองรับการโคลนเสียง กรุณาเปลี่ยนโมเดล');
        return;
      }
      if (!refAudioDataUrl) {
        setErrorMsg('กรุณาอัปโหลด อัดเสียงจากไมค์ หรือเลือกเสียงต้นแบบจาก "เสียงของฉัน"');
        return;
      }
      if (!consentChecked) {
        setErrorMsg('กรุณาติ๊กยืนยันว่า "นี่คือเสียงของฉันเอง"');
        return;
      }
    }

    const afford = canAffordGeneration({
      unlimited: user.unlimited,
      tokenBalance: user.tokenBalance,
      chars: charCount,
      costPerChar: currentModel.costPerChar,
    });
    if (!afford.allowed) {
      setErrorMsg(afford.reason || 'โทเค็นไม่เพียงพอ');
      return;
    }

    setGenerating(true);
    const started = Date.now();
    try {
      let sharedRefDataUrl: string | undefined;
      if (sharedVoice && !nativeVoiceId) {
        const res = await fetch(sharedVoice.audioUrl);
        if (!res.ok) throw new Error('โหลดเสียงจากคลังไม่สำเร็จ กรุณาลองใหม่');
        sharedRefDataUrl = await blobToDataUrl(await res.blob());
      }

      const response = await requestSpeechGeneration({
        modelId: currentModel.id,
        openrouterModelId: currentModel.openrouterModelId,
        text: text.trim(),
        voice: mode === 'standard' ? nativeVoiceId || (sharedVoice ? undefined : selectedVoice) : undefined,
        referenceAudioBase64: mode === 'clone' ? refAudioDataUrl : sharedRefDataUrl,
        referenceText:
          mode === 'clone' ? referenceText : sharedRefDataUrl ? sharedVoice?.referenceText || undefined : undefined,
      });

      setResultAudioUrl((prev) => {
        if (prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return response.audioObjectUrl;
      });
      setResultMeta({
        chars: response.chars,
        durationMs: response.durationMs,
        modelName: currentModel.displayName,
        mimeType: response.audioBlob.type,
      });

      // Save generation history + MP3 to Storage/Firestore
      await saveGenerationRecord({
        id: response.id,
        uid: user.uid,
        userEmail: user.email,
        modelId: currentModel.id,
        modelName: currentModel.displayName,
        text: text.trim(),
        voice: mode === 'clone' ? 'cloned' : sharedVoice ? `library:${sharedVoice.name}`.slice(0, 120) : selectedVoice,
        isCloned: mode === 'clone' || Boolean(sharedRefDataUrl),
        chars: response.chars,
        cost: response.cost,
        status: 'success',
        durationMs: response.durationMs,
        audioBlob: response.audioBlob,
      }).catch(() => {});

      onGenerated?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการสร้างเสียง';
      setErrorMsg(message);
      if (err instanceof RateLimitError) {
        // ติดลิมิต: ไม่ต้องบันทึกเป็น error ในประวัติ แค่นับถอยหลังให้รอ
        setCooldownSec(err.retryAfterSec);
        return;
      }
      await saveGenerationRecord({
        id: `gen_${Date.now().toString(36)}`,
        uid: user.uid,
        userEmail: user.email,
        modelId: currentModel.id,
        modelName: currentModel.displayName,
        text: text.trim(),
        voice: mode === 'clone' ? 'cloned' : selectedVoice,
        isCloned: mode === 'clone',
        chars: charCount,
        cost: 0,
        status: 'error',
        durationMs: Date.now() - started,
        error: message,
      }).catch(() => {});
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">สตูดิโอสร้างเสียงพูด</h1>
          <p className="text-sm text-zinc-400 mt-1">
            พิมพ์ข้อความ เลือกโมเดล หรือโคลนเสียงต้นแบบของคุณเป็นไฟล์ MP3
          </p>
        </div>
        <div className="text-xs text-zinc-400 tabular-nums">
          <span>จำกัดคำขอ {RATE_LIMIT_PER_MIN} ครั้ง/นาที</span>
          <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
          <span>รูปแบบผลลัพธ์ MP3</span>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-200"
        >
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Main column: Text Input & Audio Output */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-[#13161D] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="tts-text" className="text-sm font-medium text-zinc-200">
                ข้อความสำหรับสร้างเสียง
              </label>
              <span
                className={`text-xs font-mono tabular-nums ${
                  overCharLimit ? 'text-red-400 font-semibold' : 'text-zinc-400'
                }`}
              >
                {charCount.toLocaleString()} / {maxChars.toLocaleString()} ตัวอักษร
              </span>
            </div>

            <textarea
              id="tts-text"
              ref={textareaRef}
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="พิมพ์ข้อความภาษาไทยหรือภาษาอังกฤษที่ต้องการให้ AI อ่านออกเสียง เช่น [excited] สวัสดีครับ ยินดีต้อนรับสู่ zgen!"
              className="w-full bg-[#0B0D11] border border-white/[0.08] focus:border-amber-500/60 focus:outline-none rounded-lg px-4 py-3 text-sm text-white placeholder:text-zinc-500 leading-relaxed resize-y"
            />

            {/* Emotion tags hint */}
            <div className="space-y-2">
              <p className="text-xs text-zinc-400">
                คำแนะนำ: สามารถแทรกแท็กอารมณ์ด้วยวงเล็บเหลี่ยม เช่น{' '}
                <code className="text-amber-300">[excited]</code>{' '}
                <code className="text-amber-300">[sad]</code>{' '}
                <code className="text-amber-300">[whisper]</code> (คลิกเพื่อแทรกลงในข้อความ)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {EMOTION_TAGS.map((item) => (
                  <button
                    key={item.tag}
                    type="button"
                    onClick={() => insertEmotionTag(item.tag)}
                    className="px-2.5 py-1 text-xs font-mono bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-zinc-300 hover:text-amber-300 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {item.tag} {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/[0.06]">
              <div className="text-xs text-zinc-400 tabular-nums">
                {user.unlimited ? (
                  <span>ใช้โทเค็น: ไม่จำกัด (∞)</span>
                ) : (
                  <span>
                    ค่าใช้จ่ายโดยประมาณ:{' '}
                    {Math.ceil(charCount * (currentModel?.costPerChar || 0)).toLocaleString()} โทเค็น
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating || overCharLimit || !text.trim() || cooldownSec > 0}
                className="px-6 py-3 text-sm font-semibold bg-amber-500 text-zinc-950 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>กำลังเจนเสียง...</span>
                  </>
                ) : cooldownSec > 0 ? (
                  <span className="tabular-nums">ติดลิมิต รออีก {cooldownSec} วินาที</span>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>เจนเสียง</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {generating && (
            <div className="bg-[#13161D] border border-white/[0.08] rounded-xl px-5 py-4 text-xs text-zinc-300 flex items-center gap-3">
              <Loader2 className="w-4 h-4 text-amber-400 animate-spin shrink-0" />
              <span>
                กำลังสังเคราะห์เสียงผ่านโมเดล AI (หากโมเดลฟรีตอบกลับล่าช้า ระบบจะลองใหม่ให้อัตโนมัติสูงสุด 4 ครั้ง)
              </span>
            </div>
          )}

          {resultAudioUrl && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
                <span className="font-medium text-zinc-200">ผลลัพธ์เสียงล่าสุด</span>
                {resultMeta && (
                  <span className="tabular-nums">
                    {resultMeta.modelName} · {resultMeta.chars.toLocaleString()} ตัวอักษร ·{' '}
                    {(resultMeta.durationMs / 1000).toFixed(1)}s
                  </span>
                )}
              </div>
              <AudioPlayer
                src={resultAudioUrl}
                downloadFilename={`zgen-${Date.now()}.${audioExtension(resultMeta?.mimeType)}`}
              />
            </div>
          )}
        </div>

        {/* Right column: Model & Voice / Cloning controls */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-[#13161D] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="model-select" className="text-sm font-medium text-zinc-200 block">
                เลือกโมเดลเสียง
              </label>
              <select
                id="model-select"
                value={currentModel?.id || ''}
                onChange={(e) => {
                  setSelectedModelId(e.target.value);
                  setSelectedVoice('default');
                }}
                className="w-full bg-[#0B0D11] border border-white/[0.08] focus:border-amber-500/60 focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName} {m.isDefault ? '(ค่าเริ่มต้น)' : ''}
                  </option>
                ))}
              </select>
              {currentModel?.note && (
                <p className="text-xs text-zinc-400 pt-1">{currentModel.note}</p>
              )}
              {currentModel && (
                <p className="text-xs text-zinc-500 font-mono tabular-nums">
                  {currentModel.openrouterModelId} · สูงสุด {currentModel.maxChars.toLocaleString()} ตัวอักษร
                </p>
              )}
            </div>

            {/* Mode Switcher: Standard vs Clone */}
            <div className="pt-2 border-t border-white/[0.06] space-y-4">
              <div
                className="grid grid-cols-2 gap-1 p-1 bg-[#0B0D11] border border-white/[0.06] rounded-lg"
                role="tablist"
                aria-label="โหมดเสียง"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'standard'}
                  onClick={() => setMode('standard')}
                  className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'standard'
                      ? 'bg-[#1C212C] text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  เลือกเสียง
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'clone'}
                  disabled={!currentModel?.supportsCloning}
                  onClick={() => setMode('clone')}
                  className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    mode === 'clone'
                      ? 'bg-amber-500 text-zinc-950 font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  โคลนเสียงตัวเอง
                </button>
              </div>

              {mode === 'standard' ? (
                <div className="space-y-3">
                  <div className="space-y-2">
                    <label htmlFor="voice-select" className="text-xs font-medium text-zinc-300 block">
                      เสียงของโมเดล
                    </label>
                    <select
                      id="voice-select"
                      value={selectedSharedId ? '' : selectedVoice}
                      onChange={(e) => {
                        setSelectedVoice(e.target.value);
                        setSelectedSharedId('');
                      }}
                      className="w-full bg-[#0B0D11] border border-white/[0.08] focus:border-amber-500/60 focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white"
                    >
                      {selectedSharedId && <option value="">— ใช้เสียงจากคลังด้านล่าง —</option>}
                      <option value="default">เสียงเริ่มต้นของโมเดล</option>
                      {(currentModel?.voices || []).map((v) => (
                        <option key={v.voiceId} value={v.voiceId}>
                          {v.label} ({v.voiceId})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2 pt-1">
                    <span className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                      <Lock className="w-3 h-3 text-zinc-500" />
                      คลังเสียง zgen ({libraryVoices.length})
                    </span>
                    <p className="text-xs text-zinc-500">
                      {selectedLibraryVoice
                        ? `ใช้เสียง "${selectedLibraryVoice.name}" ทุกครั้ง (ระบบจำไว้ให้ เปิดเว็บครั้งหน้าก็ใช้เสียงเดิม) กดซ้ำเพื่อยกเลิก`
                        : 'เลือกเสียงเพื่อให้ได้น้ำเสียงเดิมทุกครั้ง ระบบจะจำเสียงที่เลือกไว้ให้'}
                    </p>
                    {!currentModel?.supportsCloning ? (
                      <p className="text-xs text-zinc-500">โมเดลนี้ใช้เสียงจากคลังไม่ได้ กรุณาเลือกโมเดลที่รองรับโคลนเสียง</p>
                    ) : (
                      <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                        {libraryVoices.map((v) => {
                          const isSelected = selectedSharedId === v.id;
                          return (
                            <div
                              key={v.id}
                              className={`rounded-lg border px-3 py-2 space-y-2 ${
                                isSelected
                                  ? 'bg-amber-500/10 border-amber-500/40'
                                  : 'bg-[#0B0D11] border-white/[0.08]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedSharedId(isSelected ? '' : v.id)}
                                aria-pressed={isSelected}
                                className="w-full flex items-start justify-between gap-2 text-left cursor-pointer"
                              >
                                <span className="min-w-0">
                                  <span className={`flex items-center gap-1.5 text-xs font-medium ${isSelected ? 'text-amber-200' : 'text-zinc-200'}`}>
                                    {v.featured && (
                                      <Crown className="w-3.5 h-3.5 text-amber-400 fill-amber-400/30" aria-label="เสียงหลัก" />
                                    )}
                                    {v.name}
                                    {v.featured ? (
                                      <span className="text-amber-400/80 font-normal">· {v.badge || 'เสียงพิเศษ'}</span>
                                    ) : (
                                      v.builtin && <span className="text-zinc-500 font-normal">· เสียงเริ่มต้น</span>
                                    )}
                                  </span>
                                  {v.description && (
                                    <span className="block text-xs text-zinc-500 mt-0.5">{v.description}</span>
                                  )}
                                </span>
                                {isSelected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                              </button>
                              <AudioPlayer src={v.previewUrl} compact allowDownload={false} />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Saved "เสียงของฉัน" profiles */}
                  {voiceProfiles.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-medium text-zinc-300 block">
                        เสียงของฉัน (ที่บันทึกไว้)
                      </span>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {voiceProfiles.map((vp) => {
                          const isSelected = selectedProfileId === vp.id;
                          return (
                            <div
                              key={vp.id}
                              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                                isSelected
                                  ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                                  : 'bg-[#0B0D11] border-white/[0.08] text-zinc-300'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleSelectSavedProfile(vp)}
                                className="flex-1 text-left truncate cursor-pointer"
                              >
                                <span className="font-medium">{vp.name}</span>
                                <span className="text-zinc-500 ml-2 tabular-nums">
                                  {vp.durationSec}s
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProfile(vp)}
                                aria-label={`ลบเสียงของฉัน ${vp.name}`}
                                className="p-1 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="text-xs text-zinc-300 bg-white/[0.03] border border-white/[0.08] rounded-lg px-3 py-2.5 space-y-1.5">
                    <p className="font-medium text-zinc-200">โคลนได้เฉพาะเสียงของคุณเอง</p>
                    <p className="text-zinc-400">
                      กดอัดเสียงแล้วอ่านประโยคนี้ให้ชัด 10–60 วินาที เสียงที่บันทึกไว้จะเห็นและใช้ได้เฉพาะบัญชีนี้
                    </p>
                    <p className="text-amber-200 leading-relaxed">“{OWN_VOICE_SCRIPT}”</p>
                    <button
                      type="button"
                      onClick={() => setReferenceText(OWN_VOICE_SCRIPT)}
                      className="text-amber-400 hover:text-amber-300 underline cursor-pointer"
                    >
                      ใช้ประโยคนี้เป็นคำถอดเสียง
                    </button>
                  </div>

                  {/* Upload MP3/WAV (แอดมินเท่านั้น) */}
                  {isAdmin && (
                  <div className="space-y-2">
                    <span className="text-xs font-medium text-zinc-300 block">
                      อัปโหลดไฟล์เสียงต้นแบบ (MP3 / WAV ความยาว 10–60 วินาที)
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,.mp3,.wav"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleFileSelected(file);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full px-4 py-2.5 text-xs font-medium bg-[#0B0D11] hover:bg-white/[0.04] border border-dashed border-white/20 rounded-lg text-zinc-300 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-4 h-4 text-amber-400" />
                      <span>เลือกไฟล์ MP3 หรือ WAV จากเครื่อง (แอดมิน)</span>
                    </button>
                  </div>
                  )}

                  {/* Live Microphone Recorder */}
                  <VoiceRecorder
                    onRecorded={(blob, dur) => void handleMicRecorded(blob, dur)}
                    onError={setErrorMsg}
                  />

                  {refAudioLabel && (
                    <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-2">
                      พร้อมใช้งาน: {refAudioLabel}
                    </div>
                  )}

                  {/* Optional Reference Transcript */}
                  <div className="space-y-1.5">
                    <label htmlFor="ref-text" className="text-xs font-medium text-zinc-300 block">
                      คำถอดเสียงของไฟล์ต้นแบบ (ใส่หรือไม่ใส่ก็ได้)
                    </label>
                    <input
                      id="ref-text"
                      type="text"
                      value={referenceText}
                      onChange={(e) => setReferenceText(e.target.value)}
                      placeholder="ข้อความที่พูดในคลิปเสียงต้นแบบ ช่วยให้โคลนแม่นยำขึ้น"
                      className="w-full bg-[#0B0D11] border border-white/[0.08] focus:border-amber-500/60 focus:outline-none rounded-lg px-3 py-2 text-xs text-white placeholder:text-zinc-500"
                    />
                  </div>

                  {/* Save as "เสียงของฉัน" */}
                  {refAudioUploadBlob && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={saveProfileName}
                        onChange={(e) => setSaveProfileName(e.target.value)}
                        placeholder="ตั้งชื่อเพื่อบันทึกเป็น 'เสียงของฉัน'"
                        aria-label="ชื่อโปรไฟล์เสียงของฉัน"
                        className="flex-1 bg-[#0B0D11] border border-white/[0.08] focus:border-amber-500/60 focus:outline-none rounded-lg px-3 py-2 text-xs text-white placeholder:text-zinc-500"
                      />
                      <button
                        type="button"
                        onClick={handleSaveVoiceProfile}
                        disabled={savingProfile || !saveProfileName.trim()}
                        className="px-3 py-2 text-xs font-medium bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 text-white rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{savingProfile ? 'กำลังบันทึก...' : 'บันทึก'}</span>
                      </button>
                    </div>
                  )}

                  {/* Mandatory Consent Checkbox */}
                  <label className="flex items-start gap-2.5 text-xs text-zinc-300 cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={consentChecked}
                      onChange={(e) => setConsentChecked(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-amber-500 rounded cursor-pointer shrink-0"
                    />
                    <span className="leading-relaxed">
                      นี่คือเสียงของฉันเอง ไม่ใช่เสียงของบุคคลอื่น
                    </span>
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
