import { resolveApiBaseUrl } from '../utils/studioLogic';
import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Plus, Trash2 } from 'lucide-react';
import {
  activateApiKeys,
  createUserApiKey,
  deleteUserApiKey,
  fetchUserApiKeys,
  formatThaiDate,
  toggleApiKeyRevoked,
} from '../services/firestoreService';
import { isAdminEmail } from '../utils/studioLogic';
import type { ApiKeyRecord, UserProfile } from '../types/studio';

const RulesHelp = lazy(() => import('./admin/RulesHelp').then((m) => ({ default: m.RulesHelp })));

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
  const [inactive, setInactive] = useState(false);

  const baseUrl =
    resolveApiBaseUrl(import.meta.env.VITE_FUNCTIONS_BASE_URL as string | undefined) ||
    window.location.origin;

  useEffect(() => {
    void fetchUserApiKeys(user.uid)
      .then(async (list) => {
        setKeys(list);
        setLoading(false);
        setInactive(!(await activateApiKeys(list)));
      })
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
      setInactive(!(await activateApiKeys([record])));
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
      if (item.revoked) setInactive(!(await activateApiKeys([{ ...item, revoked: false }])));
      setKeys((prev) =>
        prev.map((k) => (k.id === item.id ? { ...k, revoked: !k.revoked } : k))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปเดตสถานะ API Key ไม่สำเร็จ');
    }
  };

  const aiPrompt = `ใช้เสียงจาก zgen ให้หน่อย วิธีเรียก API อยู่ที่ ${baseUrl}/llms.txt คีย์คือ ${newlyCreatedKey || 'ใส่คีย์ตรงนี้'}`;

  const curlExamples = [
    {
      id: 'generate',
      title: '1. สร้างเสียงแล้วบันทึกเป็นไฟล์',
      method: 'POST',
      path: '/api/generate',
      code: `curl -X POST "${baseUrl}/api/generate" \\\n  -H "Authorization: Bearer YOUR_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"text": "สวัสดีครับ", "voice": "Liam", "format": "audio"}' \\\n  -o voice.mp3`,
    },
    {
      id: 'voices',
      title: '2. ดูรายชื่อเสียง',
      method: 'GET',
      path: '/api/voices',
      code: `curl "${baseUrl}/api/voices"`,
    },
    {
      id: 'me',
      title: '3. เช็กว่าคีย์ใช้ได้ไหม',
      method: 'GET',
      path: '/api/me',
      code: `curl "${baseUrl}/api/me" \\\n  -H "Authorization: Bearer YOUR_API_KEY"`,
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

      {inactive &&
        (isAdminEmail(user.email) ? (
          <Suspense fallback={null}>
            <RulesHelp feature=" API" />
          </Suspense>
        ) : (
          <div role="alert" className="bg-yellow-400 text-black rounded-xl px-4 py-3 text-sm font-medium">
            API ยังไม่เปิดใช้งาน กรุณาแจ้งแอดมิน
          </div>
        ))}

      <div className="bg-white text-black rounded-xl p-5 space-y-3">
        <p className="font-bold">ให้ AI ใช้เสียงของเว็บ</p>
        <p className="text-sm">คัดลอกข้อความนี้ไปวางในแชตกับ AI ได้เลย อย่าส่งคีย์ให้คนอื่น</p>
        <code className="block rounded-lg bg-black/5 px-3 py-2.5 text-xs break-all">{aiPrompt}</code>
        <button
          type="button"
          onClick={() => void handleCopy(aiPrompt, 'ai')}
          className="h-11 px-5 rounded-lg bg-black text-white text-sm font-medium cursor-pointer"
        >
          {copiedCurl === 'ai' ? 'คัดลอกแล้ว' : 'คัดลอกให้ AI'}
        </button>
      </div>

      {/* Create Key Form */}
      <form
        onSubmit={handleCreateKey}
        className="bg-[#101012] border border-white/[0.08] rounded-xl p-5 flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          value={newKeyName}
          onChange={(e) => setNewKeyName(e.target.value)}
          placeholder="ตั้งชื่อ API Key เช่น AI Agent, n8n Workflow..."
          aria-label="ชื่อ API Key ใหม่"
          className="flex-1 bg-[#000000] border border-white/[0.08] focus:border-brand-500/60 focus:outline-none rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-zinc-500"
        />
        <button
          type="submit"
          disabled={creating}
          className="px-5 py-2.5 text-sm font-semibold bg-brand-500 text-zinc-950 hover:bg-brand-400 disabled:opacity-50 rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{creating ? 'กำลังสร้าง...' : 'สร้าง API Key'}</span>
        </button>
      </form>

      {/* One-time reveal banner */}
      {newlyCreatedKey && (
        <div className="bg-brand-500/10 border border-brand-500/30 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-semibold text-brand-300">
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
          <div className="flex items-center gap-2 bg-[#000000] border border-white/10 rounded-lg px-3.5 py-2.5">
            <code className="flex-1 text-xs font-mono text-white break-all">{newlyCreatedKey}</code>
            <button
              type="button"
              onClick={() => void handleCopy(newlyCreatedKey)}
              className="px-3 py-1.5 text-xs font-medium bg-brand-500 text-zinc-950 rounded-md flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
            >
              {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Existing Keys List */}
      <div className="bg-[#101012] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-brand-400" />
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
      <div className="bg-[#101012] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-white">เอกสารการเรียกใช้งาน REST API</h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            ใส่คีย์ใน Header <code className="text-brand-300">Authorization: Bearer &lt;API_KEY&gt;</code>{' '}
            เลือกเสียงด้วยชื่อหรือ id ใน <code className="text-zinc-200">voice</code> ถ้าใส่{' '}
            <code className="text-zinc-200">format: "audio"</code> จะได้ไฟล์เสียง ถ้าไม่ใส่จะได้ JSON ที่มี{' '}
            <code className="text-zinc-200">audioBase64</code>
          </p>
          <p className="text-xs text-zinc-400 leading-relaxed">
            ลิมิต: คนละ 10 ครั้ง/นาที (zgen v1 รวมทั้งเว็บ 10 ครั้ง/นาที) ครั้งละไม่เกิน 2,000 ตัวอักษร ถ้าติดลิมิตจะได้{' '}
            <code className="text-brand-300">HTTP 429</code> พร้อม{' '}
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
              <pre className="bg-[#000000] border border-white/[0.06] rounded-lg p-3.5 text-xs font-mono text-zinc-300 overflow-x-auto leading-relaxed">
                {ex.code}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
