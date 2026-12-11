import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Cpu,
  Loader2,
  Play,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  Users,
  Mic,
} from 'lucide-react';
import { AudioPlayer } from '../components/AudioPlayer';
import { auth } from '../lib/firebase';
import { SharedVoicesAdmin } from '../components/SharedVoicesAdmin';
import {
  deleteModel,
  fetchAllModels,
  fetchAllUsersAdmin,
  fetchRecentGenerationsAdmin,
  fetchSystemConfig,
  formatThaiDate,
  resetAllUsersTokensAdmin,
  saveModel,
  saveSystemConfig,
  setDefaultModel,
  updateUserAdminFields,
} from '../services/firestoreService';
import { refreshSiteStats, type SiteStats } from '../services/siteStats';
import { adminEngines, requestSpeechGeneration } from '../services/ttsClient';
import type {
  GenerationRecord,
  ModelVoice,
  TTSModel,
  UserProfile,
} from '../types/studio';
import { DEFAULT_VERSIONS, FREE_POOL, generateSafeId, isAdminEmail, isVersionId, usesFreePool } from '../utils/studioLogic';

/** ต้องตรงกับ server/versions.ts */
const ENGINE_FREE = 'free-tts';
const DEFAULT_V1_ENGINE = 'fish-audio/s3-pro:free';
const engineLabel = (e?: string) => (!e ? 'ยังไม่ได้ตั้ง' : e === ENGINE_FREE ? 'Edge TTS (ฟรี)' : `OpenRouter: ${e}`);

interface AdminPageProps {
  currentUser: UserProfile;
  onModelsChanged: () => void;
  onSystemConfigChanged: () => void;
}

type AdminTab = 'models' | 'voices' | 'users' | 'stats' | 'settings';

export const AdminPage: React.FC<AdminPageProps> = ({
  currentUser,
  onModelsChanged,
  onSystemConfigChanged,
}) => {
  const [tab, setTab] = useState<AdminTab>('models');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Models state
  const [models, setModels] = useState<TTSModel[]>([]);
  const [editingModel, setEditingModel] = useState<Omit<TTSModel, 'updatedAt'> | null>(null);
  const [legacyModels, setLegacyModels] = useState<TTSModel[]>([]);
  const [engines, setEngines] = useState<Record<string, { engine: string; broken: boolean }>>({});
  const [editingEngine, setEditingEngine] = useState('');
  const [secretSet, setSecretSet] = useState(true);
  const [settingUp, setSettingUp] = useState(false);
  const [testingModelId, setTestingModelId] = useState<string>('');
  const [testAudioUrl, setTestAudioUrl] = useState<string>('');
  const [testAudioModelName, setTestAudioModelName] = useState<string>('');

  // Users state
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [tokenAdjustMap, setTokenAdjustMap] = useState<Record<string, string>>({});
  const [showResetAllModal, setShowResetAllModal] = useState(false);
  const [resetAllAmount, setResetAllAmount] = useState('10000');
  const [resettingAll, setResettingAll] = useState(false);

  // Stats state
  const [logs, setLogs] = useState<GenerationRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Settings state
  const [allowSignups, setAllowSignups] = useState(true);
  const [announcement, setAnnouncement] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [siteStats, setSiteStats] = useState<SiteStats | null>(null);
  const [keyStatus, setKeyStatus] = useState<Record<string, unknown> | null>(null);
  const [checkingKey, setCheckingKey] = useState(false);

  const handleCheckKey = async () => {
    setCheckingKey(true);
    setKeyStatus(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/admin/key-status', { headers: { Authorization: `Bearer ${token}` } });
      setKeyStatus(await res.json());
    } catch (err) {
      setKeyStatus({ valid: false, message: err instanceof Error ? err.message : 'ตรวจสอบไม่สำเร็จ' });
    } finally {
      setCheckingKey(false);
    }
  };

  if (!isAdminEmail(currentUser.email)) {
    return (
      <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6 text-sm text-red-200">
        คุณไม่มีสิทธิ์เข้าถึงหน้าผู้ดูแลระบบ
      </div>
    );
  }

  const loadAllAdminData = async () => {
    setLoadingData(true);
    setError('');
    try {
      const [m, u, g, cfg] = await Promise.all([
        fetchAllModels(),
        fetchAllUsersAdmin(),
        fetchRecentGenerationsAdmin(),
        fetchSystemConfig(),
      ]);
      await applyModels(m);
      setUsers(u);
      setLogs(g);
      setAllowSignups(cfg.allowSignups);
      setAnnouncement(cfg.announcement);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'โหลดข้อมูลผู้ดูแลระบบไม่สำเร็จ');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    // อัปเดตตัวเลขผู้ใช้จริงบนหน้าปก
    refreshSiteStats()
      .then((st) => {
        setSiteStats(st);
        onSystemConfigChanged();
      })
      .catch(() => {});
    void loadAllAdminData();
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  // --- Version (รุ่น zgen) Handlers ---
  /** แยกรุ่น zgen ออกจากโมเดลชุดเก่า แล้วขอให้เซิร์ฟเวอร์ถอดรหัสว่าแต่ละรุ่นใช้โมเดลอะไร */
  const applyModels = async (all: TTSModel[]) => {
    const versions = all.filter((m) => isVersionId(m.id));
    setModels(versions);
    setLegacyModels(all.filter((m) => !isVersionId(m.id)));
    try {
      const res = await adminEngines({ open: versions.map((m) => ({ id: m.id, value: m.openrouterModelId })) });
      setEngines(res.engines || {});
      setSecretSet(Boolean(res.secretSet));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อ่านโมเดลของแต่ละรุ่นไม่สำเร็จ');
    }
  };

  /** ครั้งแรก: บันทึกรุ่นเริ่มต้นลง Firestore เพื่อให้แอดมินแก้ได้ */
  const handleSetupVersions = async () => {
    setError('');
    setSettingUp(true);
    try {
      for (const v of DEFAULT_VERSIONS) {
        const engine = usesFreePool(v) ? ENGINE_FREE : DEFAULT_V1_ENGINE;
        const { sealed } = await adminEngines({ seal: engine });
        await saveModel({ ...v, openrouterModelId: sealed || '' });
      }
      await applyModels(await fetchAllModels());
      onModelsChanged();
      flashNotice('พร้อมตั้งค่ารุ่นแล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เริ่มตั้งค่ารุ่นไม่สำเร็จ');
    } finally {
      setSettingUp(false);
    }
  };

  const openEditForm = (m: TTSModel) => {
    setEditingEngine(engines[m.id]?.engine || '');
    setEditingModel({ ...m });
  };

  // --- Model CRUD Handlers ---
  const openNewModelForm = () => {
    setEditingEngine('');
    setEditingModel({
      id: generateSafeId('zgen').replace(/_/g, '-'),
      displayName: '',
      openrouterModelId: '',
      enabled: true,
      isDefault: models.length === 0,
      supportsCloning: true,
      voices: [],
      maxChars: 2000,
      costPerChar: 0,
      order: models.length + 1,
      note: '',
    });
  };

  const handleSaveModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingModel) return;
    setError('');
    const engine = editingEngine.trim();
    if (!editingModel.displayName.trim() || !engine) {
      setError('กรุณากรอกชื่อรุ่นและโมเดลที่ใช้จริง');
      return;
    }
    try {
      const free = engine === ENGINE_FREE;
      const { sealed } = await adminEngines({ seal: engine });
      await saveModel({
        ...editingModel,
        displayName: editingModel.displayName.trim(),
        openrouterModelId: sealed || '',
        supportsCloning: free ? false : editingModel.supportsCloning,
        note: editingModel.note.trim(),
        voices: free
          ? [{ voiceId: FREE_POOL, label: 'free' }]
          : editingModel.voices.filter((v) => v.voiceId.trim() && v.label.trim() && v.voiceId !== FREE_POOL),
      });
      const updated = await fetchAllModels();
      await applyModels(updated);
      setEditingModel(null);
      onModelsChanged();
      flashNotice('บันทึกรุ่นแล้ว ผู้ใช้จะได้ใช้ทันที');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกโมเดลไม่สำเร็จ');
    }
  };

  const handleToggleModelEnabled = async (m: TTSModel) => {
    if (m.enabled && models.filter((x) => x.enabled).length <= 1) {
      setError('ต้องเปิดไว้อย่างน้อย 1 รุ่น');
      return;
    }
    try {
      await saveModel({ ...m, enabled: !m.enabled });
      setModels((prev) => prev.map((x) => (x.id === m.id ? { ...x, enabled: !x.enabled } : x)));
      onModelsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปเดตสถานะโมเดลไม่สำเร็จ');
    }
  };

  const handleSetDefault = async (m: TTSModel) => {
    try {
      await setDefaultModel(m.id, models);
      setModels((prev) => prev.map((x) => ({ ...x, isDefault: x.id === m.id })));
      onModelsChanged();
      flashNotice(`ตั้ง "${m.displayName}" เป็นโมเดลเริ่มต้นแล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ตั้งค่าเริ่มต้นไม่สำเร็จ');
    }
  };

  const handleReorderModel = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= models.length) return;
    const copy = [...models];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);

    const reordered = copy.map((m, idx) => ({ ...m, order: idx + 1 }));
    setModels(reordered);
    try {
      await Promise.all(
        reordered.map((m) => saveModel({ ...m, order: m.order }))
      );
      onModelsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกลำดับไม่สำเร็จ');
    }
  };

  const handleDeleteModel = async (m: TTSModel) => {
    if (isVersionId(m.id) && models.filter((x) => x.enabled && x.id !== m.id).length === 0) {
      setError('ต้องเหลือรุ่นที่เปิดใช้อย่างน้อย 1 รุ่น');
      return;
    }
    if (!window.confirm(`ลบ "${m.displayName}" ถาวร?`)) return;
    try {
      await deleteModel(m.id);
      setModels((prev) => prev.filter((x) => x.id !== m.id));
      setLegacyModels((prev) => prev.filter((x) => x.id !== m.id));
      onModelsChanged();
      flashNotice(`ลบโมเดล "${m.displayName}" แล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบโมเดลไม่สำเร็จ');
    }
  };

  const handleTestModel = async (m: TTSModel) => {
    setError('');
    setTestingModelId(m.id);
    try {
      const res = await requestSpeechGeneration({
        modelId: m.id,
        text: 'สวัสดีครับ นี่คือเสียงทดสอบจากระบบผู้ดูแล zgen',
        isAdminTest: true,
      });
      setTestAudioUrl((prev) => {
        if (prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return res.audioObjectUrl;
      });
      setTestAudioModelName(m.displayName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ทดสอบโมเดลไม่สำเร็จ');
    } finally {
      setTestingModelId('');
    }
  };

  // --- Users Handlers ---
  const handleUpdateUser = async (
    target: UserProfile,
    patch: Partial<Pick<UserProfile, 'role' | 'disabled' | 'unlimited' | 'tokenBalance'>>
  ) => {
    setError('');
    try {
      await updateUserAdminFields(target.uid, patch);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, ...patch } : u))
      );
      flashNotice(`อัปเดตบัญชี ${target.email} แล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปเดตผู้ใช้ไม่สำเร็จ');
    }
  };

  const handleAdjustTokens = async (target: UserProfile, mode: 'add' | 'sub' | 'set') => {
    const raw = Number(tokenAdjustMap[target.uid] || 0);
    if (!Number.isFinite(raw) || raw < 0) return;
    let next = target.tokenBalance;
    if (mode === 'add') next = target.tokenBalance + raw;
    if (mode === 'sub') next = Math.max(0, target.tokenBalance - raw);
    if (mode === 'set') next = raw;
    await handleUpdateUser(target, { tokenBalance: next });
  };

  const handleConfirmResetAll = async () => {
    const amount = Number(resetAllAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      setError('กรุณาระบุจำนวนโทเค็นที่ถูกต้อง');
      return;
    }
    setResettingAll(true);
    try {
      const count = await resetAllUsersTokensAdmin(amount);
      setUsers((prev) => prev.map((u) => ({ ...u, tokenBalance: amount })));
      setShowResetAllModal(false);
      flashNotice(`รีเซ็ตโทเค็นผู้ใช้ทั้งหมด ${count} บัญชี เป็น ${amount.toLocaleString()} แล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'รีเซ็ตโทเค็นทั้งหมดไม่สำเร็จ');
    } finally {
      setResettingAll(false);
    }
  };

  // --- Settings Handlers ---
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setError('');
    try {
      await saveSystemConfig({ allowSignups, announcement });
      onSystemConfigChanged();
      flashNotice('บันทึกการตั้งค่าระบบเรียบร้อยแล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกการตั้งค่าไม่สำเร็จ');
    } finally {
      setSavingSettings(false);
    }
  };

  // --- Stats aggregation ---
  const totalGenerations = logs.length;
  const errorCount = logs.filter((l) => l.status === 'error').length;
  const errorRatePct = totalGenerations > 0 ? ((errorCount / totalGenerations) * 100).toFixed(1) : '0.0';

  const dailyByModel = (() => {
    const map = new Map<string, { date: string; modelName: string; count: number; errors: number }>();
    for (const item of logs) {
      let d: Date | null = null;
      if (item.createdAt instanceof Date) d = item.createdAt;
      else if (item.createdAt && typeof item.createdAt === 'object' && 'toDate' in item.createdAt) {
        d = (item.createdAt as { toDate: () => Date }).toDate();
      }
      const dateStr = d ? d.toISOString().slice(0, 10) : 'ไม่ระบุวันที่';
      const key = `${dateStr}__${item.modelName}`;
      const cur = map.get(key) || { date: dateStr, modelName: item.modelName, count: 0, errors: 0 };
      cur.count += 1;
      if (item.status === 'error') cur.errors += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).slice(0, 30);
  })();

  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.trim().toLowerCase();
    return u.email.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">ศูนย์จัดการผู้ดูแลระบบ</h1>
          <p className="text-sm text-zinc-400 mt-1">
            จัดการโมเดลเสียง คลังเสียง บัญชีผู้ใช้ โทเค็น สถิติการใช้งาน และประกาศระบบ
          </p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 bg-[#101012] border border-white/[0.08] rounded-lg self-start">
          {[
            { id: 'models', label: 'รุ่น zgen', icon: <Cpu className="w-3.5 h-3.5" /> },
            { id: 'voices', label: 'คลังเสียง', icon: <Mic className="w-3.5 h-3.5" /> },
            { id: 'users', label: 'จัดการผู้ใช้', icon: <Users className="w-3.5 h-3.5" /> },
            { id: 'stats', label: 'สถิติ & Log', icon: <BarChart3 className="w-3.5 h-3.5" /> },
            { id: 'settings', label: 'ตั้งค่าระบบ', icon: <Settings className="w-3.5 h-3.5" /> },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as AdminTab)}
              className={`px-3 py-2 text-xs font-medium rounded-md flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                tab === item.id
                  ? 'bg-brand-500 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {notice && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3 text-sm text-emerald-200">
          {notice}
        </div>
      )}

      {loadingData && (
        <div className="text-xs text-zinc-400">กำลังโหลดข้อมูล...</div>
      )}

      {/* TAB 1: MODELS */}
      {tab === 'models' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">รุ่นที่ผู้ใช้เห็น ({models.length})</h2>
              <p className="text-[13px] text-zinc-400 mt-1">ผู้ใช้เห็นแค่ชื่อรุ่น ส่วนโมเดลจริงเห็นเฉพาะแอดมิน</p>
            </div>
            <button
              type="button"
              onClick={openNewModelForm}
              disabled={models.length === 0}
              className="px-4 py-2 text-xs font-semibold bg-brand-500 text-zinc-950 hover:bg-brand-400 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              เพิ่มรุ่นใหม่
            </button>
          </div>

          {models.length === 0 && !loadingData && (
            <div className="bg-[#101012] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <p className="text-sm text-zinc-200">
                ตอนนี้เว็บใช้ค่าเริ่มต้นอยู่: zgen v1 และ zgen free กดปุ่มนี้ครั้งเดียวเพื่อเริ่มเปลี่ยนโมเดลหรือเพิ่มรุ่นเองได้
              </p>
              <button
                type="button"
                onClick={() => void handleSetupVersions()}
                disabled={settingUp}
                className="px-4 py-2 text-sm font-semibold bg-brand-500 text-zinc-950 hover:bg-brand-400 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {settingUp ? 'กำลังเตรียม...' : 'เริ่มตั้งค่ารุ่น'}
              </button>
            </div>
          )}
          {models.some((m) => engines[m.id]?.broken) && (
            <p className="bg-brand-500/10 border border-brand-500/30 rounded-xl px-4 py-3 text-sm text-brand-200">
              มีรุ่นที่อ่านค่าโมเดลไม่ได้ เพราะคีย์ของเว็บเปลี่ยนไป กด "แก้ไข" แล้วบันทึกโมเดลใหม่อีกครั้ง
            </p>
          )}
          {models.length > 0 && !secretSet && (
            <p className="text-[13px] text-zinc-400">
              แนะนำ: ตั้ง MODEL_SECRET (ข้อความสุ่มยาวๆ) ใน Vercel ไว้ก่อนเปลี่ยน OPENROUTER_API_KEY ไม่อย่างนั้นต้องบันทึกโมเดลของแต่ละรุ่นใหม่
            </p>
          )}

          {testAudioUrl && (
            <div className="space-y-2">
              <p className="text-xs text-brand-300">ผลทดสอบเสียงโมเดล: {testAudioModelName}</p>
              <AudioPlayer src={testAudioUrl} downloadFilename="admin-test.mp3" compact />
            </div>
          )}

          {/* Add/Edit Modal/Inline Editor */}
          {editingModel && (
            <form
              onSubmit={handleSaveModel}
              className="bg-[#101012] border border-brand-500/30 rounded-xl p-5 space-y-4"
            >
              <h3 className="text-sm font-semibold text-white">
                {models.some((m) => m.id === editingModel.id) ? 'แก้ไขรุ่น' : 'เพิ่มรุ่นใหม่'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400 block">ชื่อรุ่นที่ผู้ใช้เห็น</label>
                  <input
                    type="text"
                    required
                    value={editingModel.displayName}
                    onChange={(e) =>
                      setEditingModel({ ...editingModel, displayName: e.target.value })
                    }
                    className="w-full bg-[#000000] border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400 block">โมเดลจริง (ผู้ใช้ไม่เห็น)</label>
                  <input
                    type="text"
                    required
                    value={editingEngine}
                    onChange={(e) => setEditingEngine(e.target.value)}
                    list="engine-options"
                    placeholder="fish-audio/s3-pro:free"
                    className="w-full bg-[#000000] border border-white/[0.08] rounded-lg px-3 py-2 text-sm font-mono text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400 block">ตัวอักษรสูงสุด (maxChars)</label>
                  <input
                    type="number"
                    min={10}
                    max={20000}
                    value={editingModel.maxChars}
                    onChange={(e) =>
                      setEditingModel({ ...editingModel, maxChars: Number(e.target.value) })
                    }
                    className="w-full bg-[#000000] border border-white/[0.08] rounded-lg px-3 py-2 text-sm font-mono text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400 block">โทเค็นต่อตัวอักษร (costPerChar)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={editingModel.costPerChar}
                    onChange={(e) =>
                      setEditingModel({ ...editingModel, costPerChar: Number(e.target.value) })
                    }
                    className="w-full bg-[#000000] border border-white/[0.08] rounded-lg px-3 py-2 text-sm font-mono text-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <datalist id="engine-options">
                  <option value={ENGINE_FREE}>Edge TTS (ฟรี)</option>
                  <option value={DEFAULT_V1_ENGINE} />
                </datalist>
                <label className="text-xs text-zinc-400 block">คำอธิบายที่ผู้ใช้เห็น</label>
                <input
                  type="text"
                  value={editingModel.note}
                  onChange={(e) => setEditingModel({ ...editingModel, note: e.target.value })}
                  className="w-full bg-[#000000] border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="flex flex-wrap gap-6 text-xs text-zinc-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingModel.enabled}
                    onChange={(e) =>
                      setEditingModel({ ...editingModel, enabled: e.target.checked })
                    }
                    className="accent-brand-500"
                  />
                  เปิดใช้งาน (Enabled)
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingModel.supportsCloning}
                    onChange={(e) =>
                      setEditingModel({ ...editingModel, supportsCloning: e.target.checked })
                    }
                    className="accent-brand-500"
                  />
                  รองรับโคลนเสียง
                </label>
              </div>

              {/* Voices array management */}
              <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-300">
                    รายการเสียงในโมเดล (Voices)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingModel({
                        ...editingModel,
                        voices: [...editingModel.voices, { voiceId: '', label: '' }],
                      })
                    }
                    className="px-2.5 py-1 text-xs bg-white/[0.06] hover:bg-white/[0.1] rounded-md text-zinc-200 cursor-pointer"
                  >
                    + เพิ่ม Voice
                  </button>
                </div>

                {editingModel.voices.map((v: ModelVoice, idx: number) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="voiceId"
                      value={v.voiceId}
                      onChange={(e) => {
                        const next = [...editingModel.voices];
                        next[idx] = { ...next[idx], voiceId: e.target.value };
                        setEditingModel({ ...editingModel, voices: next });
                      }}
                      className="flex-1 bg-[#000000] border border-white/[0.08] rounded-lg px-3 py-1.5 text-xs font-mono text-white"
                    />
                    <input
                      type="text"
                      placeholder="ชื่อแสดง (Label)"
                      value={v.label}
                      onChange={(e) => {
                        const next = [...editingModel.voices];
                        next[idx] = { ...next[idx], label: e.target.value };
                        setEditingModel({ ...editingModel, voices: next });
                      }}
                      className="flex-1 bg-[#000000] border border-white/[0.08] rounded-lg px-3 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = editingModel.voices.filter((_, i) => i !== idx);
                        setEditingModel({ ...editingModel, voices: next });
                      }}
                      aria-label="ลบ Voice"
                      className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingModel(null)}
                  className="px-4 py-2 text-xs text-zinc-300 bg-white/[0.05] hover:bg-white/[0.1] rounded-lg cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-brand-500 text-zinc-950 hover:bg-brand-400 rounded-lg cursor-pointer"
                >
                  บันทึกรุ่น
                </button>
              </div>
            </form>
          )}

          {/* Models list */}
          <div className="space-y-3">
            {models.map((m, idx) => (
              <div
                key={m.id}
                className="bg-[#101012] border border-white/[0.08] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold text-sm text-white">{m.displayName}</span>
                    {m.isDefault && (
                      <span className="text-xs text-brand-400 font-medium">· ค่าเริ่มต้น</span>
                    )}
                    <span
                      className={`text-xs ${m.enabled ? 'text-emerald-400' : 'text-zinc-500'}`}
                    >
                      · {m.enabled ? 'เปิดใช้งาน' : 'ปิดอยู่'}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-zinc-400 tabular-nums">
                    {engineLabel(engines[m.id]?.engine)} · max {m.maxChars} ตัวอักษร · cost {m.costPerChar} ·{' '}
                    {m.supportsCloning ? 'รองรับโคลนเสียง' : 'ไม่รองรับโคลน'} ·{' '}
                    {usesFreePool(m) ? 'เสียงชุดฟรี' : `${m.voices.length} voices`}
                  </p>
                  {m.note && <p className="text-xs text-zinc-500">{m.note}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleReorderModel(idx, -1)}
                    disabled={idx === 0}
                    aria-label="เลื่อนขึ้น"
                    className="p-2 text-zinc-400 hover:text-white disabled:opacity-30 bg-white/[0.04] rounded-lg cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleReorderModel(idx, 1)}
                    disabled={idx === models.length - 1}
                    aria-label="เลื่อนลง"
                    className="p-2 text-zinc-400 hover:text-white disabled:opacity-30 bg-white/[0.04] rounded-lg cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTestModel(m)}
                    disabled={testingModelId === m.id}
                    className="px-3 py-1.5 text-xs bg-brand-500/15 text-brand-300 hover:bg-brand-500/25 border border-brand-500/30 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    {testingModelId === m.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    <span>ทดสอบโมเดล</span>
                  </button>
                  {!m.isDefault && (
                    <button
                      type="button"
                      onClick={() => void handleSetDefault(m)}
                      className="px-3 py-1.5 text-xs bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 rounded-lg flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5" />
                      <span>ตั้งค่าเริ่มต้น</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleToggleModelEnabled(m)}
                    className="px-3 py-1.5 text-xs bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    {m.enabled ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(m)}
                    className="px-3 py-1.5 text-xs bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    แก้ไข
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteModel(m)}
                    aria-label={`ลบโมเดล ${m.displayName}`}
                    className="p-2 text-zinc-500 hover:text-red-400 bg-white/[0.04] rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'models' && legacyModels.length > 0 && (
        <details className="bg-[#101012] border border-white/[0.08] rounded-xl p-4">
          <summary className="text-sm text-zinc-300 cursor-pointer">โมเดลชุดเก่า {legacyModels.length} รายการ (เว็บใหม่ไม่ใช้แล้ว)</summary>
          <p className="text-[13px] text-zinc-400 mt-2">ลบได้หลังจากอัปเดตเว็บครบทุกที่แล้ว ถ้ายังมีเว็บรุ่นเก่าเปิดอยู่ให้เก็บไว้ก่อน</p>
          <ul className="mt-3 space-y-2">
            {legacyModels.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 text-sm text-zinc-200">
                <span className="truncate">
                  {m.displayName} <span className="text-zinc-500 font-mono text-xs">{m.openrouterModelId}</span>
                </span>
                <button type="button" onClick={() => void handleDeleteModel(m)} className="text-[13px] text-red-300 hover:text-red-200 cursor-pointer">
                  ลบ
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {/* TAB 2: USERS */}
      {tab === 'users' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="ค้นหาผู้ใช้จากอีเมล..."
                aria-label="ค้นหาผู้ใช้จากอีเมล"
                className="w-full bg-[#101012] border border-white/[0.08] rounded-lg pl-10 pr-4 py-2 text-sm text-white placeholder:text-zinc-500"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowResetAllModal(true)}
              className="px-4 py-2 text-xs font-semibold bg-red-500/15 text-red-200 hover:bg-red-500/25 border border-red-500/30 rounded-lg whitespace-nowrap cursor-pointer self-start sm:self-auto"
            >
              รีเซ็ตโทเค็นทุกคน
            </button>
          </div>

          {showResetAllModal && (
            <div className="bg-[#101012] border border-red-500/30 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-white">
                ยืนยันการรีเซ็ตโทเค็นผู้ใช้ทั้งหมด ({users.length} บัญชี)
              </h3>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <input
                  type="number"
                  min={0}
                  value={resetAllAmount}
                  onChange={(e) => setResetAllAmount(e.target.value)}
                  className="bg-[#000000] border border-white/[0.08] rounded-lg px-3 py-2 text-sm font-mono text-white w-48"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowResetAllModal(false)}
                    className="px-4 py-2 text-xs bg-white/[0.06] text-zinc-300 rounded-lg cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmResetAll()}
                    disabled={resettingAll}
                    className="px-4 py-2 text-xs font-semibold bg-red-500 text-white hover:bg-red-400 rounded-lg cursor-pointer"
                  >
                    {resettingAll ? 'กำลังดำเนินการ...' : 'ยืนยันรีเซ็ตทุกคน'}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {filteredUsers.map((u) => (
              <div
                key={u.uid}
                className="bg-[#101012] border border-white/[0.08] rounded-xl p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-white">
                      {u.displayName}{' '}
                      <span className="text-xs font-normal text-zinc-400">· {u.email}</span>
                    </p>
                    <p className="text-xs text-zinc-400 tabular-nums mt-0.5">
                      สิทธิ์: {u.role} · โทเค็น: {u.tokenBalance.toLocaleString()} ·{' '}
                      {u.unlimited ? 'ไม่จำกัด (∞)' : 'จำกัดโทเค็น'} ·{' '}
                      {u.disabled ? 'ถูกปิดบัญชี' : 'ปกติ'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={u.role}
                      aria-label={`สิทธิ์ของ ${u.email}`}
                      onChange={(e) =>
                        void handleUpdateUser(u, { role: e.target.value as 'admin' | 'user' })
                      }
                      className="bg-[#000000] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => void handleUpdateUser(u, { unlimited: !u.unlimited })}
                      className="px-3 py-1.5 text-xs bg-white/[0.05] hover:bg-white/[0.1] rounded-lg text-zinc-200 whitespace-nowrap cursor-pointer"
                    >
                      {u.unlimited ? 'ปิด Unlimited' : 'ตั้งเป็น Unlimited'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleUpdateUser(u, { disabled: !u.disabled })}
                      className={`px-3 py-1.5 text-xs rounded-lg whitespace-nowrap cursor-pointer ${
                        u.disabled
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-red-500/15 text-red-300'
                      }`}
                    >
                      {u.disabled ? 'เปิดบัญชี' : 'ปิดบัญชี'}
                    </button>
                  </div>
                </div>

                {/* Individual token adjustment */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
                  <input
                    type="number"
                    min={0}
                    placeholder="จำนวนโทเค็น"
                    value={tokenAdjustMap[u.uid] || ''}
                    onChange={(e) =>
                      setTokenAdjustMap((prev) => ({ ...prev, [u.uid]: e.target.value }))
                    }
                    className="w-36 bg-[#000000] border border-white/[0.08] rounded-lg px-3 py-1.5 text-xs font-mono text-white"
                  />
                  <button
                    type="button"
                    onClick={() => void handleAdjustTokens(u, 'add')}
                    className="px-2.5 py-1.5 text-xs bg-white/[0.06] hover:bg-white/[0.12] rounded-lg text-zinc-200 cursor-pointer"
                  >
                    + เพิ่ม
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAdjustTokens(u, 'sub')}
                    className="px-2.5 py-1.5 text-xs bg-white/[0.06] hover:bg-white/[0.12] rounded-lg text-zinc-200 cursor-pointer"
                  >
                    - ลด
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAdjustTokens(u, 'set')}
                    className="px-2.5 py-1.5 text-xs bg-white/[0.06] hover:bg-white/[0.12] rounded-lg text-zinc-200 cursor-pointer"
                  >
                    รีเซ็ตเป็นค่านี้
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: STATS & LOGS */}
      {tab === 'stats' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#101012] border border-white/[0.08] rounded-xl p-5">
              <p className="text-xs text-zinc-400">การเจนล่าสุดทั้งหมด</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-white mt-1">
                {totalGenerations.toLocaleString()}
              </p>
            </div>
            <div className="bg-[#101012] border border-white/[0.08] rounded-xl p-5">
              <p className="text-xs text-zinc-400">จำนวน Error</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-red-400 mt-1">
                {errorCount.toLocaleString()}
              </p>
            </div>
            <div className="bg-[#101012] border border-white/[0.08] rounded-xl p-5">
              <p className="text-xs text-zinc-400">อัตรา Error</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-brand-400 mt-1">
                {errorRatePct}%
              </p>
            </div>
          </div>

          <div className="bg-[#101012] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08]">
              <h2 className="text-sm font-semibold text-white">จำนวนการเจนต่อวัน แยกตามโมเดล</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06] text-zinc-400">
                    <th className="py-3 px-5 font-medium">วันที่</th>
                    <th className="py-3 px-4 font-medium">โมเดล</th>
                    <th className="py-3 px-4 font-medium text-right">จำนวนครั้ง</th>
                    <th className="py-3 px-5 font-medium text-right">Error</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {dailyByModel.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-zinc-500">
                        ยังไม่มีข้อมูลสถิติ
                      </td>
                    </tr>
                  ) : (
                    dailyByModel.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-5 font-mono tabular-nums text-zinc-300">
                          {row.date}
                        </td>
                        <td className="py-2.5 px-4 text-zinc-200">{row.modelName}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-white">
                          {row.count}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums text-red-400">
                          {row.errors}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#101012] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08]">
              <h2 className="text-sm font-semibold text-white">Log การเจนเสียงล่าสุด</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06] text-zinc-400">
                    <th className="py-3 px-4 font-medium">เวลา</th>
                    <th className="py-3 px-4 font-medium">ผู้ใช้</th>
                    <th className="py-3 px-4 font-medium">โมเดล</th>
                    <th className="py-3 px-4 font-medium text-right">ตัวอักษร</th>
                    <th className="py-3 px-4 font-medium text-right">เวลาประมวลผล</th>
                    <th className="py-3 px-4 font-medium">สถานะ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {logs.slice(0, 40).map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-zinc-400 whitespace-nowrap">
                        {formatThaiDate(item.createdAt)}
                      </td>
                      <td className="py-2.5 px-4 text-zinc-300 truncate max-w-[180px]">
                        {item.userEmail || item.uid}
                      </td>
                      <td className="py-2.5 px-4 text-zinc-200">{item.modelName}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-zinc-300">
                        {item.chars}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-zinc-400">
                        {(item.durationMs / 1000).toFixed(1)}s
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={
                            item.status === 'success' ? 'text-emerald-400' : 'text-red-400'
                          }
                        >
                          {item.status === 'success' ? 'สำเร็จ' : item.error || 'error'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SHARED VOICE LIBRARY */}
      {tab === 'voices' && (
        <SharedVoicesAdmin adminEmail={currentUser.email} onNotice={flashNotice} />
      )}

      {/* TAB 4: SYSTEM SETTINGS */}
      {tab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-[#101012] border border-white/[0.08] rounded-xl p-6 space-y-5 max-w-2xl"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-white">เปิดรับสมัครผู้ใช้ใหม่</p>
              <p className="text-xs text-zinc-400 mt-0.5">
                หากปิด บัญชีใหม่ที่เข้าสู่ระบบครั้งแรก (ยกเว้นแอดมิน) จะถูกปฏิเสธ
              </p>
            </div>
            <input
              type="checkbox"
              checked={allowSignups}
              onChange={(e) => setAllowSignups(e.target.checked)}
              aria-label="เปิดรับสมัครผู้ใช้ใหม่"
              className="w-5 h-5 accent-brand-500 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between gap-4 pt-4 border-t border-white/[0.06]">
            <div>
              <p className="text-sm font-medium text-white">ตัวเลขบนหน้าปก</p>
              <p className="text-[13px] text-zinc-400 mt-0.5">
                {siteStats
                  ? `ผู้ใช้ ${siteStats.users.toLocaleString()} คน สร้างเสียงสำเร็จ ${siteStats.clips.toLocaleString()} ครั้ง (นับใหม่เองเมื่อแอดมินเข้าหน้านี้)`
                  : 'นับจากฐานข้อมูลจริง'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                refreshSiteStats(true)
                  .then((st) => {
                    setSiteStats(st);
                    onSystemConfigChanged();
                    flashNotice('อัปเดตตัวเลขหน้าปกแล้ว');
                  })
                  .catch(() => setError('นับผู้ใช้ไม่สำเร็จ'))
              }
              className="px-4 py-2 text-[13px] font-semibold bg-white/[0.08] hover:bg-white/[0.14] rounded-lg whitespace-nowrap cursor-pointer"
            >
              นับใหม่
            </button>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
            <label htmlFor="announcement-input" className="text-sm font-medium text-white block">
              ข้อความประกาศหน้าแรก
            </label>
            <textarea
              id="announcement-input"
              rows={3}
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              placeholder="เว้นว่างไว้หากไม่ต้องการแสดงประกาศ"
              className="w-full bg-[#000000] border border-white/[0.08] rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-white">ตรวจสอบคีย์ OpenRouter</p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  เช็กว่า OpenRouter ยอมรับคีย์ใน Secrets (OPENROUTER_API_KEY) ของเว็บนี้ไหม โดยไม่แสดงคีย์
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCheckKey()}
                disabled={checkingKey}
                className="px-4 py-2 text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-50 text-white rounded-lg whitespace-nowrap cursor-pointer"
              >
                {checkingKey ? 'กำลังตรวจ...' : 'ตรวจสอบคีย์'}
              </button>
            </div>
            {keyStatus && (
              <div
                className={`text-xs rounded-lg px-3 py-2 border space-y-0.5 ${
                  keyStatus.valid
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-red-500/10 border-red-500/30 text-red-200'
                }`}
              >
                <p className="font-medium">{keyStatus.valid ? 'คีย์ใช้งานได้' : 'คีย์ใช้งานไม่ได้'}</p>
                {keyStatus.message ? <p>เหตุผล: {String(keyStatus.message)}</p> : null}
                {keyStatus.label ? <p>คีย์: {String(keyStatus.label)}</p> : null}
                {keyStatus.keyLength ? (
                  <p>
                    ความยาวคีย์ {String(keyStatus.keyLength)} ตัวอักษร
                    {keyStatus.looksRight === false ? ' · ไม่ได้ขึ้นต้นด้วย sk-or- (น่าจะวางผิดค่า)' : ''}
                  </p>
                ) : null}
                {keyStatus.freeModelDailyRequests ? (
                  <p>
                    โควตาโมเดลฟรีวันนี้: ใช้ไป{' '}
                    {String((keyStatus.freeModelDailyRequests as { used?: number }).used ?? '-')} /{' '}
                    {String((keyStatus.freeModelDailyRequests as { limit?: number }).limit ?? '-')} ครั้ง
                  </p>
                ) : null}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="px-5 py-2.5 text-sm font-semibold bg-brand-500 text-zinc-950 hover:bg-brand-400 disabled:opacity-50 rounded-lg cursor-pointer"
          >
            {savingSettings ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่าระบบ'}
          </button>
        </form>
      )}
    </div>
  );
};
