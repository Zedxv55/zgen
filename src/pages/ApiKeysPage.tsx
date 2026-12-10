import { resolveApiBaseUrl } from '../utils/studioLogic';
import React, { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Plus, Trash2 } from 'lucide-react';
import {
  createUserApiKey,
  deleteUserApiKey,
  fetchUserApiKeys,
  formatThaiDate,
  toggleApiKeyRevoked,
} from '../services/firestoreService';
import type { ApiKeyRecord, UserProfile } from '../types/studio';

interface ApiKeysPageProps {
  user: UserProfile;
}

export const ApiKeysPage: React.FC<ApiKeysPageProps> = ({ user }) => {
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [newKeyName, setNewKeyName] = useState('');
  const [creating, setCreating] = useState(false);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState<string>('');
  const [error, setError] = useState('');

  const baseUrl =
    resolveApiBaseUrl(import.meta.env.VITE_FUNCTIONS_BASE_URL as string | undefined) ||
    window.location.origin;

  useEffect(() => {
    void fetchUserApiKeys(user.uid)
      .then(setKeys)
      .catch((err) => setError(err instanceof Error ? err.message : 'โหลด API Keys ไม่สำเร็จ'))
      .finally(() => setLoading(false));
  }, [user.uid]);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!newKeyName.trim()) {
      setError('กรุณาตั้งชื่อ API Key');
      return;
    }
    setCreating(true);
    try {
      const { record, rawKey } = await createUserApiKey(user.uid, newKeyName.trim());
      setKeys((prev) => [record, ...prev]);
      setNewlyCreatedKey(rawKey);
      setNewKeyName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'สร้าง API Key ไม่สำเร็จ');
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async (value: string, label?: string) => {
    await navigator.clipboard.writeText(value);
    if (label) {
      setCopiedCurl(label);
      setTimeout(() => setCopiedCurl(''), 1800);
    } else {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 1800);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteUserApiKey(id);
      setKeys((prev) => prev.filter((k) => k.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบ API Key ไม่สำเร็จ');
    }
  };

  const handleToggleRevoke = async (item: ApiKeyRecord) => {
    try {
      await toggleApiKeyRevoked(item.id, !item.revoked);
      setKeys((prev) =>
        prev.map((k) => (k.id === item.id ? { ...k, revoked: !k.revoked } : k))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปเดตสถานะ API Key ไม่สำเร็จ');
    }
  };

  const curlExamples = [
    {
      id: 'models',
      title: '1. ดูรายการโมเดลที่เปิดใช้งาน',
      method: 'GET',
      path: '/api/models',
      code: `curl -X GET "${baseUrl}/api/models" \\\n  -H "Authorization: Bearer YOUR_API_KEY"`,
    },
    {
      id: 'generate',
      title: '2. สร้างเสียงพูดจากข้อความ (และโคลนเสียง)',
      method: 'POST',
      path: '/api/generate',
      code: `curl -X POST "${baseUrl}/api/generate" \\\n  -H "Authorization: Bearer YOUR_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "model": "fish-audio/s3-pro:free",\n    "text": "[excited] สวัสดีครับ ทดสอบเรียกใช้งานผ่าน API",\n    "voice": "default"\n  }'`,
    },
    {
      id: 'me',
      title: '3. ตรวจสอบข้อมูลผู้ใช้และยอดโทเค็น',
      method: 'GET',
      path: '/api/me',
      code: `curl -X GET "${baseUrl}/api/me" \\\n  -H "Authorization: Bearer YOUR_API_KEY"`,
    },
    {
      id: 'history',
      title: '4. ดูประวัติการสร้างเสียงล่าสุด',
      method: 'GET',
      path: '/api/history',
      code: `curl -X GET "${baseUrl}/api/history" \\\n  -H "Authorization: Bearer YOUR_API_KEY"`,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">API สำหรับ AI และระบบอัตโนมัติ</h1>
        <p className="text-sm text-zinc-400 mt-1">
          สร้าง API Key ส่วนตัวเพื่อให้ AI Agent หรือสคริปต์เรียกเจนเสียงผ่าน REST API (จำกัด 10 ครั้ง/นาที)
        </p>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* Create Key Form */}
      <form
        onSubmit={handleCreateKey}
        className="bg-[#13161D] border border-white/[0.08] rounded-xl p-5 flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          value={newKeyName}
          onChange={(e) => setNewKeyName(e.target.value)}
          placeholder="ตั้งชื่อ API Key เช่น AI Agent, n8n Workflow..."
          aria-label="ชื่อ API Key ใหม่"
          className="flex-1 bg-[#0B0D11] border border-white/[0.08] focus:border-amber-500/60 focus:outline-none rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-zinc-500"
        />
        <button
          type="submit"
          disabled={creating}
          className="px-5 py-2.5 text-sm font-semibold bg-amber-500 text-zinc-950 hover:bg-amber-400 disabled:opacity-50 rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{creating ? 'กำลังสร้าง...' : 'สร้าง API Key'}</span>
        </button>
      </form>

      {/* One-time reveal banner */}
      {newlyCreatedKey && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-semibold text-amber-300">
              บันทึก API Key นี้ไว้ทันที — ระบบจะแสดงคีย์เต็มเพียงครั้งเดียวเท่านั้น
            </p>
            <button
              type="button"
              onClick={() => setNewlyCreatedKey('')}
              className="text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              ปิดข้อความนี้
            </button>
          </div>
          <div className="flex items-center gap-2 bg-[#0B0D11] border border-white/10 rounded-lg px-3.5 py-2.5">
            <code className="flex-1 text-xs font-mono text-white break-all">{newlyCreatedKey}</code>
            <button
              type="button"
              onClick={() => void handleCopy(newlyCreatedKey)}
              className="px-3 py-1.5 text-xs font-medium bg-amber-500 text-zinc-950 rounded-md flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
            >
              {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Existing Keys List */}
      <div className="bg-[#13161D] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-white">คีย์ของคุณ (จัดเก็บแบบเข้ารหัส SHA-256)</h2>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-zinc-400">กำลังโหลด...</div>
        ) : keys.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500">
            ยังไม่มี API Key กดสร้างด้านบนเพื่อเริ่มใช้งาน
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {keys.map((item) => (
              <div
                key={item.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-white">{item.name}</span>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span className={item.revoked ? 'text-xs text-red-400' : 'text-xs text-emerald-400'}>
                      {item.revoked ? 'ถูกระงับ' : 'ใช้งานได้'}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-zinc-400 tabular-nums">
                    {item.keyPrefix} · สร้างเมื่อ {formatThaiDate(item.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleRevoke(item)}
                    className="px-3 py-1.5 text-xs bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] rounded-lg text-zinc-300 whitespace-nowrap cursor-pointer"
                  >
                    {item.revoked ? 'เปิดใช้งาน' : 'ระงับชั่วคราว'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item.id)}
                    aria-label={`ลบคีย์ ${item.name}`}
                    className="p-2 text-zinc-500 hover:text-red-400 hover:bg-white/[0.05] rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* API Documentation */}
      <div className="bg-[#13161D] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-white">เอกสารการเรียกใช้งาน REST API</h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            ทุก Endpoint ยืนยันตัวตนด้วย Header{' '}
            <code className="text-amber-300">Authorization: Bearer &lt;API_KEY&gt;</code>{' '}
            และใช้กติกาโทเค็นเดียวกับหน้าเว็บ สำหรับ <code className="text-zinc-200">POST /api/generate</code>{' '}
            รองรับฟิลด์ <code className="text-zinc-200">model</code>, <code className="text-zinc-200">text</code>,{' '}
            <code className="text-zinc-200">voice</code>, <code className="text-zinc-200">sharedVoiceId</code>{' '}
            (เสียงจากคลัง ดูได้ที่ <code className="text-zinc-200">GET /api/voices</code>),{' '}
            <code className="text-zinc-200">voiceProfileId</code>,{' '}
            <code className="text-zinc-200">referenceAudioBase64</code>, <code className="text-zinc-200">referenceText</code>{' '}
            และตอบกลับ <code className="text-zinc-200">{`{ id, audioUrl, chars, cost }`}</code>
          </p>
          <p className="text-xs text-zinc-400 leading-relaxed">
            ลิมิต: ต่อบัญชี 10 ครั้ง/นาที และรวมทั้งเว็บ 10 ครั้ง/นาที ถ้าติดลิมิตจะได้{' '}
            <code className="text-amber-300">HTTP 429</code> พร้อม{' '}
            <code className="text-zinc-200">{`{ error, retryAfterSec }`}</code> และ Header{' '}
            <code className="text-zinc-200">Retry-After</code> ให้รอตามจำนวนวินาทีนั้นแล้วค่อยส่งใหม่
          </p>
        </div>

        <div className="space-y-4">
          {curlExamples.map((ex) => (
            <div key={ex.id} className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-medium text-zinc-200">
                  {ex.title} <span className="font-mono text-zinc-500 ml-1">{ex.method} {ex.path}</span>
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopy(ex.code, ex.id)}
                  className="px-2.5 py-1 text-xs text-zinc-300 hover:text-white bg-white/[0.05] rounded-md flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  {copiedCurl === ex.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCurl === ex.id ? 'คัดลอกแล้ว' : 'คัดลอก curl'}</span>
                </button>
              </div>
              <pre className="bg-[#0B0D11] border border-white/[0.06] rounded-lg p-3.5 text-xs font-mono text-zinc-300 overflow-x-auto leading-relaxed">
                {ex.code}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
