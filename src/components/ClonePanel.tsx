import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { createVoiceProfile } from '../services/firestoreService';
import type { VoiceProfile } from '../types/studio';
import { prepareReferenceAudio } from '../utils/audioUtils';
import { VoiceRecorder } from './VoiceRecorder';

/** ประโยคให้ผู้ใช้อ่านตอนอัดเสียงตัวเอง */
const SCRIPT =
  'สวัสดี วันนี้อากาศดีมาก ฉันกำลังอัดเสียงของตัวเองเพื่อใช้สร้างเสียงพูด ' +
  'หนึ่ง สอง สาม สี่ ห้า หก เจ็ด แปด เก้า สิบ ขอบคุณที่รับฟัง แล้วพบกันใหม่นะ';

interface ClonePanelProps {
  uid: string;
  isAdmin: boolean;
  onCreated: (profile: VoiceProfile) => void;
}

export const ClonePanel: React.FC<ClonePanelProps> = ({ uid, isAdmin, onCreated }) => {
  const [audio, setAudio] = useState<{ blob: Blob; dataUrl: string; mime: string; sec: number; fromMic: boolean } | null>(null);
  const [name, setName] = useState('');
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement | null>(null);

  const accept = async (blob: Blob, fromMic: boolean) => {
    setError('');
    try {
      const p = await prepareReferenceAudio(blob);
      setAudio({ blob: p.uploadBlob, dataUrl: p.dataUrl, mime: p.mimeType, sec: p.durationSec, fromMic });
    } catch (err) {
      setAudio(null);
      setError(err instanceof Error ? err.message : 'ใช้ไฟล์เสียงนี้ไม่ได้');
    }
  };

  const save = async () => {
    if (!audio) return;
    setSaving(true);
    setError('');
    const label = name.trim() || 'เสียงของฉัน';
    try {
      const profile = await createVoiceProfile({
        uid,
        name: label,
        referenceText: '',
        audioBlob: audio.blob,
        durationSec: audio.sec,
        mimeType: audio.mime,
      });
      // ใช้เสียงในหน่วยความจำก่อน ไม่ต้องโหลดกลับมาใหม่
      onCreated({ ...profile, audioUrl: audio.dataUrl });
    } catch {
      setError('บันทึกไม่สำเร็จ แต่ใช้เสียงนี้ได้จนกว่าจะปิดหน้าเว็บ');
      onCreated({
        id: `tmp-${Date.now()}`,
        uid,
        name: label,
        referenceText: '',
        storagePath: '',
        audioUrl: audio.dataUrl,
        durationSec: Number(audio.sec.toFixed(1)),
        mimeType: audio.mime,
        consentConfirmed: true,
        createdAt: new Date(),
      });
    } finally {
      setSaving(false);
      setAudio(null);
      setName('');
      setConsent(false);
    }
  };

  return (
    <div className="grid md:grid-cols-2 gap-5 rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:p-5">
      <div className="space-y-2">
        <h3 className="text-[15px] font-semibold text-white">สร้างเสียงของคุณเอง</h3>
        <p className="text-sm text-zinc-400">กดอัด แล้วอ่านข้อความนี้ให้ชัด 10–60 วินาที ใช้ได้เฉพาะบัญชีของคุณ</p>
        <p className="text-[15px] leading-relaxed text-zinc-100 bg-[#000000] rounded-lg p-4">{SCRIPT}</p>
      </div>
      <div className="space-y-3">
        <VoiceRecorder onRecorded={(b) => void accept(b, true)} onError={setError} />
        {isAdmin && (
          <>
            <input ref={file} type="file" accept=".mp3,.wav,audio/mpeg,audio/wav" className="hidden" onChange={(e) => e.target.files?.[0] && void accept(e.target.files[0], false)} />
            <button type="button" onClick={() => file.current?.click()} className="text-[13px] text-zinc-300 hover:text-white flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-4 h-4" /> อัปโหลดไฟล์แทน (แอดมิน)
            </button>
          </>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
        {audio && (
          <>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder="ตั้งชื่อเสียง"
              aria-label="ชื่อเสียง"
              className="w-full h-11 bg-[#000000] border border-white/10 focus:border-brand-400/70 focus:outline-none rounded-lg px-3.5 text-sm placeholder:text-zinc-500"
            />
            <label className="flex items-start gap-2.5 text-sm text-zinc-300 cursor-pointer">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 w-4 h-4 accent-brand-500" />
              นี่คือเสียงของฉันเอง ไม่ใช่เสียงของคนอื่น
            </label>
            <button
              type="button"
              disabled={!consent || saving}
              onClick={() => void save()}
              className="w-full h-11 rounded-lg bg-brand-500 hover:bg-brand-400 disabled:opacity-40 text-zinc-950 text-sm font-semibold cursor-pointer disabled:cursor-not-allowed"
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกและใช้เสียงนี้'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
