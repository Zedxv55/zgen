import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { AudioPlayer } from './AudioPlayer';
import { VoiceRecorder } from './VoiceRecorder';
import {
  attachSharedVoicePreview,
  createSharedVoice,
  deleteSharedVoice,
  fetchSharedVoices,
  updateSharedVoice,
} from '../services/firestoreService';
import { requestSpeechGeneration } from '../services/ttsClient';
import type { SharedVoice } from '../types/studio';
import { blobToDataUrl, prepareReferenceAudio } from '../utils/audioUtils';
import { BUILTIN_VOICE_SCRIPT, DEFAULT_MODELS } from '../utils/studioLogic';

/** โคลนเสียงตัวอย่างประมาณ 9 วินาที ("ยินดีต้อนรับสู่ ซีเจน ...") จากไฟล์ต้นแบบ */
async function generatePreview(referenceBlob: Blob, referenceText: string): Promise<Blob> {
  const model = DEFAULT_MODELS[0];
  const res = await requestSpeechGeneration({
    modelId: model.id,
    openrouterModelId: model.openrouterModelId,
    text: BUILTIN_VOICE_SCRIPT,
    referenceAudioBase64: await blobToDataUrl(referenceBlob),
    referenceText: referenceText || undefined,
  });
  return res.audioBlob;
}

interface SharedVoicesAdminProps {
  adminEmail: string;
  onNotice: (msg: string) => void;
}

/**
 * แท็บ "คลังเสียง" ในหน้าแอดมิน
 * แอดมินเพิ่มเสียงต้นแบบ (อัปโหลดหรืออัดจากไมค์) ให้ผู้ใช้ทุกคนเลือกใช้ได้
 * ผู้ใช้ทั่วไปเลือกใช้ได้อย่างเดียว แก้ไขหรือลบไม่ได้
 */
export const SharedVoicesAdmin: React.FC<SharedVoicesAdminProps> = ({ adminEmail, onNotice }) => {
  const [voices, setVoices] = useState<SharedVoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [referenceText, setReferenceText] = useState('');
  const [audio, setAudio] = useState<{ blob: Blob; mimeType: string; durationSec: number; label: string; previewUrl: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewingId, setPreviewingId] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setVoices(await fetchSharedVoices(true));
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(
        msg.includes('insufficient permissions')
          ? 'Firebase ยังไม่อนุญาตให้ใช้คลังเสียง: ต้องอัปเดตกฎความปลอดภัย (firestore.rules และ storage.rules) ใน Firebase ก่อน'
          : msg || 'โหลดคลังเสียงไม่สำเร็จ'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const acceptAudio = async (blob: Blob, label: string) => {
    setError('');
    try {
      const prepared = await prepareReferenceAudio(blob);
      setAudio((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return {
          blob: prepared.uploadBlob,
          mimeType: prepared.mimeType,
          durationSec: prepared.durationSec,
          label: `${label} (${prepared.durationSec.toFixed(1)} วินาที)`,
          previewUrl: URL.createObjectURL(prepared.uploadBlob),
        };
      });
    } catch (err) {
      setAudio(null);
      setError(err instanceof Error ? err.message : 'ไฟล์เสียงไม่ผ่านเงื่อนไข');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('กรุณาตั้งชื่อเสียง');
      return;
    }
    if (!audio) {
      setError('กรุณาอัปโหลดหรืออัดเสียงต้นแบบก่อน');
      return;
    }
    setSaving(true);
    try {
      const created = await createSharedVoice({
        name,
        description,
        referenceText,
        audioBlob: audio.blob,
        durationSec: audio.durationSec,
        mimeType: audio.mimeType,
        order: voices.length + 1,
        adminEmail,
      });
      setVoices((prev) => [...prev, created]);
      setName('');
      setDescription('');
      setReferenceText('');
      setAudio(null);
      onNotice(`เพิ่มเสียง "${created.name}" เข้าคลังแล้ว กำลังทำเสียงตัวอย่าง...`);
      // ทำเสียงตัวอย่างให้อัตโนมัติ ผู้ใช้จะได้ฟังตัวอย่าง ไม่ใช่ไฟล์ต้นฉบับ
      void makePreview(created, audio.blob);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เพิ่มเสียงไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  const makePreview = async (v: SharedVoice, referenceBlob?: Blob) => {
    setPreviewingId(v.id);
    try {
      const blob = referenceBlob || (await (await fetch(v.audioUrl)).blob());
      const preview = await generatePreview(blob, v.referenceText);
      const previewUrl = await attachSharedVoicePreview(v.id, preview);
      setVoices((prev) => prev.map((x) => (x.id === v.id ? { ...x, previewUrl } : x)));
      onNotice(`ทำเสียงตัวอย่างของ "${v.name}" แล้ว`);
    } catch (err) {
      setError(`ทำเสียงตัวอย่างไม่สำเร็จ: ${err instanceof Error ? err.message : ''} (กด "ทำเสียงตัวอย่างใหม่" เพื่อลองอีกครั้ง)`);
    } finally {
      setPreviewingId('');
    }
  };

  const handleToggle = async (v: SharedVoice) => {
    try {
      await updateSharedVoice(v.id, { enabled: !v.enabled });
      setVoices((prev) => prev.map((x) => (x.id === v.id ? { ...x, enabled: !v.enabled } : x)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปเดตไม่สำเร็จ');
    }
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= voices.length) return;
    const next = [...voices];
    [next[index], next[target]] = [next[target], next[index]];
    const renumbered = next.map((v, i) => ({ ...v, order: i + 1 }));
    setVoices(renumbered);
    try {
      await Promise.all([
        updateSharedVoice(renumbered[index].id, { order: renumbered[index].order }),
        updateSharedVoice(renumbered[target].id, { order: renumbered[target].order }),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'จัดลำดับไม่สำเร็จ');
      void load();
    }
  };

  const handleDelete = async (v: SharedVoice) => {
    if (!window.confirm(`ลบเสียง "${v.name}" ออกจากคลัง? ผู้ใช้จะเลือกเสียงนี้ไม่ได้อีก`)) return;
    try {
      await deleteSharedVoice(v.id, v.storagePath, v.previewPath);
      setVoices((prev) => prev.filter((x) => x.id !== v.id));
      onNotice(`ลบเสียง "${v.name}" แล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบไม่สำเร็จ');
    }
  };

  const inputCls =
    'w-full bg-[#0B0D11] border border-white/[0.08] focus:border-amber-500/60 focus:outline-none rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleCreate}
        className="lg:col-span-5 bg-[#13161D] border border-white/[0.08] rounded-xl p-5 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-white">เพิ่มเสียงเข้าคลัง</h2>
          <p className="text-xs text-zinc-400 mt-1">
            ผู้ใช้ทุกคนจะเลือกใช้เสียงนี้ได้ แต่แก้ไข ลบ หรือดาวน์โหลดไฟล์ต้นแบบจากหน้าเว็บไม่ได้
            ใช้เฉพาะเสียงที่คุณมีสิทธิ์ใช้งาน
          </p>
        </div>

        {error && (
          <div role="alert" className="bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2 text-xs text-red-200">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="sv-name" className="text-xs font-medium text-zinc-300 block">ชื่อเสียง</label>
          <input id="sv-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80}
            placeholder="เช่น ผู้ชาย บรรยายสารคดี" className={inputCls} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="sv-desc" className="text-xs font-medium text-zinc-300 block">คำอธิบายสั้นๆ</label>
          <input id="sv-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300}
            placeholder="เช่น เสียงทุ้ม นุ่ม เหมาะกับเล่าเรื่อง" className={inputCls} />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-zinc-300 block">เสียงต้นแบบ (10–60 วินาที)</span>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,.mp3,.wav"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void acceptAudio(file, file.name);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full px-4 py-2.5 text-xs font-medium bg-[#0B0D11] hover:bg-white/[0.04] border border-dashed border-white/20 rounded-lg text-zinc-300 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-amber-400" />
            <span>เลือกไฟล์ MP3 หรือ WAV</span>
          </button>
          <VoiceRecorder onRecorded={(blob) => void acceptAudio(blob, 'อัดจากไมค์')} onError={setError} />
          {audio && (
            <div className="space-y-1.5">
              <p className="text-xs text-emerald-300">พร้อมบันทึก: {audio.label}</p>
              <AudioPlayer src={audio.previewUrl} compact allowDownload={false} />
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="sv-ref" className="text-xs font-medium text-zinc-300 block">
            คำถอดเสียงของคลิปต้นแบบ (แนะนำให้ใส่ ช่วยให้เสียงเหมือนขึ้น)
          </label>
          <textarea id="sv-ref" rows={3} value={referenceText} onChange={(e) => setReferenceText(e.target.value)}
            maxLength={2000} placeholder="ข้อความที่พูดในคลิปต้นแบบ" className={inputCls} />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full px-4 py-2.5 text-sm font-semibold bg-amber-500 text-zinc-950 hover:bg-amber-400 disabled:opacity-50 rounded-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          <span>{saving ? 'กำลังบันทึก...' : 'เพิ่มเข้าคลังเสียง'}</span>
        </button>
      </form>

      <div className="lg:col-span-7 space-y-3">
        <h2 className="text-base font-semibold text-white">เสียงในคลัง ({voices.length})</h2>
        {loading && <p className="text-xs text-zinc-400">กำลังโหลด...</p>}
        {!loading && voices.length === 0 && (
          <p className="text-sm text-zinc-400 bg-[#13161D] border border-white/[0.08] rounded-xl p-5">
            ยังไม่มีเสียงในคลัง เพิ่มเสียงแรกได้จากฟอร์มด้านซ้าย
          </p>
        )}
        {voices.map((v, i) => (
          <div key={v.id} className="bg-[#13161D] border border-white/[0.08] rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {v.name}
                  {!v.enabled && <span className="ml-2 text-xs font-normal text-zinc-500">(ปิดอยู่)</span>}
                </p>
                {v.description && <p className="text-xs text-zinc-400 mt-0.5">{v.description}</p>}
                <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">{v.durationSec} วินาที</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button type="button" onClick={() => void handleMove(i, -1)} disabled={i === 0}
                  aria-label={`เลื่อน ${v.name} ขึ้น`} className="p-1.5 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer">
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => void handleMove(i, 1)} disabled={i === voices.length - 1}
                  aria-label={`เลื่อน ${v.name} ลง`} className="p-1.5 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer">
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => void handleToggle(v)}
                  className={`px-2.5 py-1 text-xs rounded-md border cursor-pointer ${v.enabled ? 'border-emerald-500/40 text-emerald-300' : 'border-white/10 text-zinc-400'}`}>
                  {v.enabled ? 'เปิดใช้' : 'ปิดอยู่'}
                </button>
                <button type="button" onClick={() => void handleDelete(v)} aria-label={`ลบ ${v.name}`}
                  className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                <span>{v.previewUrl ? 'เสียงตัวอย่าง (ที่ผู้ใช้ได้ยิน)' : 'ยังไม่มีเสียงตัวอย่าง ผู้ใช้จะได้ยินไฟล์ต้นแบบ'}</span>
                <button
                  type="button"
                  onClick={() => void makePreview(v)}
                  disabled={previewingId === v.id}
                  className="text-amber-400 hover:text-amber-300 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {previewingId === v.id ? 'กำลังทำ...' : 'ทำเสียงตัวอย่างใหม่'}
                </button>
              </div>
              <AudioPlayer src={v.previewUrl || v.audioUrl} compact allowDownload={false} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
