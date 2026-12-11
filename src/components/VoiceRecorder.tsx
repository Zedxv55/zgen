import React, { useEffect, useRef, useState } from 'react';
import { Mic, RotateCcw, Square } from 'lucide-react';
import { CLONE_MAX_SEC, CLONE_MIN_SEC } from '../utils/studioLogic';

interface VoiceRecorderProps {
  onRecorded: (blob: Blob, durationSec: number) => void;
  onError: (msg: string) => void;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({ onRecorded, onError }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [level, setLevel] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const startTimeRef = useRef<number>(0);

  const cleanup = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setLevel(0);
  };

  useEffect(() => {
    return () => cleanup();
  }, []);

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const startRecording = async () => {
    onError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      // Audio level meter
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const updateMeter = () => {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
        const avg = sum / dataArray.length;
        setLevel(Math.min(100, Math.round((avg / 128) * 100)));
        rafRef.current = requestAnimationFrame(updateMeter);
      };
      updateMeter();

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const durationSec = (Date.now() - startTimeRef.current) / 1000;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        cleanup();
        onRecorded(blob, durationSec);
      };

      startTimeRef.current = Date.now();
      setElapsedSec(0);
      setIsRecording(true);
      recorder.start(250);

      timerRef.current = window.setInterval(() => {
        const secs = (Date.now() - startTimeRef.current) / 1000;
        setElapsedSec(secs);
        if (secs >= CLONE_MAX_SEC) {
          stopRecording();
        }
      }, 100);
    } catch {
      cleanup();
      setIsRecording(false);
      onError('ไม่สามารถเข้าถึงไมโครโฟนได้ กรุณาอนุญาตการใช้ไมโครโฟนในเบราว์เซอร์');
    }
  };

  const progressPct = Math.min(100, (elapsedSec / CLONE_MAX_SEC) * 100);
  const meetsMin = elapsedSec >= CLONE_MIN_SEC;

  return (
    <div className="bg-panel-low border border-white/[0.08] rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {!isRecording ? (
            <button
              type="button"
              onClick={startRecording}
              className="px-4 py-2.5 text-sm font-medium bg-zinc-100 text-zinc-950 hover:bg-white rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              เริ่มอัดเสียงจากไมค์
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="px-4 py-2.5 text-sm font-medium bg-red-500 text-[#fff] hover:bg-red-400 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              หยุดอัดเสียง
            </button>
          )}

          {elapsedSec > 0 && !isRecording && (
            <button
              type="button"
              onClick={() => {
                setElapsedSec(0);
                void startRecording();
              }}
              className="px-3 py-2 text-xs text-zinc-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              อัดใหม่
            </button>
          )}
        </div>

        <div className="text-right font-mono tabular-nums text-xs">
          <span className={isRecording ? (meetsMin ? 'text-emerald-400' : 'text-brand-400') : 'text-zinc-400'}>
            {elapsedSec.toFixed(1)}s
          </span>
          <span className="text-zinc-500"> / {CLONE_MIN_SEC}–{CLONE_MAX_SEC}s</span>
        </div>
      </div>

      {/* Input level meter & duration progress */}
      <div className="space-y-1.5">
        <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-100 ${
              meetsMin ? 'bg-emerald-500' : 'bg-brand-500'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
        {isRecording && (
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span>ระดับเสียงไมค์</span>
            <div className="flex-1 h-1 bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-brand-400 transition-all duration-75"
                style={{ width: `${level}%` }}
              />
            </div>
            {!meetsMin && <span className="text-brand-400">พูดต่อให้ถึง {CLONE_MIN_SEC} วินาที</span>}
          </div>
        )}
      </div>
    </div>
  );
};
