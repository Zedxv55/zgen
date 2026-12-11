import React, { useEffect, useState } from 'react';
import { RefreshCw, Search, Trash2 } from 'lucide-react';
import { AudioPlayer } from '../components/AudioPlayer';
import {
  deleteGenerationRecord,
  fetchUserGenerations,
  formatThaiDate,
} from '../services/firestoreService';
import type { GenerationRecord, UserProfile } from '../types/studio';
import { publicModelName } from '../utils/studioLogic';

interface HistoryPageProps {
  user: UserProfile;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ user }) => {
  const [items, setItems] = useState<GenerationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'error'>('all');
  const [error, setError] = useState('');

  const loadHistory = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchUserGenerations(user.uid);
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'โหลดประวัติไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, [user.uid]);

  const handleDelete = async (item: GenerationRecord) => {
    try {
      await deleteGenerationRecord(item.id, item.storagePath);
      setItems((prev) => prev.filter((x) => x.id !== item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบรายการไม่สำเร็จ');
    }
  };

  const filtered = items.filter((item) => {
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        item.text.toLowerCase().includes(q) ||
        publicModelName(item.modelName).toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">ประวัติการเจนเสียง</h1>
          <p className="text-sm text-zinc-400 mt-1">
            ฟังซ้ำ ดาวน์โหลดไฟล์ MP3 หรือจัดการรายการที่คุณเคยสร้างไว้
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadHistory()}
          className="px-3.5 py-2 text-xs font-medium bg-[#13161D] hover:bg-white/[0.06] border border-white/[0.08] rounded-lg text-zinc-300 flex items-center gap-2 self-start sm:self-auto whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          รีเฟรช
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาจากข้อความหรือชื่อรุ่น..."
            aria-label="ค้นหาประวัติ"
            className="w-full bg-[#13161D] border border-white/[0.08] focus:border-amber-500/60 focus:outline-none rounded-lg pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#13161D] border border-white/[0.08] rounded-lg self-start">
          {(['all', 'success', 'error'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === tab
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {tab === 'all' ? 'ทั้งหมด' : tab === 'success' ? 'สำเร็จ' : 'ไม่สำเร็จ'}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 bg-[#13161D] border border-white/[0.06] rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#13161D] border border-white/[0.08] rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-zinc-200">ยังไม่มีประวัติการสร้างเสียง</p>
          <p className="text-xs text-zinc-500">
            เมื่อคุณสร้างเสียงในหน้าสตูดิโอ รายการจะมาปรากฏที่นี่โดยอัตโนมัติ
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="bg-[#13161D] border border-white/[0.08] rounded-xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400 tabular-nums">
                    <span className="font-medium text-zinc-200">{publicModelName(item.modelName)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.isCloned ? 'โคลนเสียง' : `เสียง: ${item.voice}`}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.chars.toLocaleString()} ตัวอักษร</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatThaiDate(item.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span className={item.status === 'success' ? 'text-emerald-400' : 'text-red-400'}>
                      {item.status === 'success' ? 'สำเร็จ' : 'ล้มเหลว'}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-100 leading-relaxed break-words">
                    {item.text}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleDelete(item)}
                  aria-label={`ลบรายการ ${item.id}`}
                  className="p-2 text-zinc-500 hover:text-red-400 hover:bg-white/[0.05] rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {item.status === 'success' && item.audioUrl ? (
                <AudioPlayer
                  src={item.audioUrl}
                  downloadFilename={`${item.id}.${item.storagePath?.endsWith('.wav') ? 'wav' : 'mp3'}`}
                  compact
                />
              ) : item.status === 'error' && item.error ? (
                <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  {/openrouter|api\//i.test(item.error) ? 'สร้างเสียงไม่สำเร็จ' : item.error}
                </p>
              ) : (
                <p className="text-xs text-zinc-500">ไม่มีไฟล์เสียงจัดเก็บสำหรับรายการนี้</p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
