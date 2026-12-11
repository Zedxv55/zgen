import React, { useState } from 'react';
import rules from '../../../firestore.rules?raw';
import config from '../../../firebase-applet-config.json';

const CONSOLE = `https://console.firebase.google.com/project/${config.projectId}/firestore/databases/${config.firestoreDatabaseId}/rules`;

/** บอกวิธีอัปเดตกฎ Firestore แบบคัดลอกวาง แสดงเมื่อฐานข้อมูลยังไม่อนุญาต */
export const RulesHelp: React.FC<{ feature: string }> = ({ feature }) => {
  const [copied, setCopied] = useState(false);
  return (
    <div role="alert" className="rounded-2xl on-color bg-yellow-400 text-black p-6 space-y-4">
      <p className="text-xl font-bold">ก่อนใช้{feature} ต้องอัปเดตกฎในฐานข้อมูล 1 ครั้ง</p>
      <ol className="list-decimal pl-5 space-y-1 text-[15px]">
        <li>กด "คัดลอกกฎ"</li>
        <li>กด "เปิด Firebase" แล้วลบของเดิมในช่องออกให้หมด วางของใหม่</li>
        <li>กด Publish แล้วกลับมารีเฟรชหน้านี้</li>
      </ol>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void navigator.clipboard.writeText(rules).then(() => setCopied(true))}
          className="h-12 px-5 rounded-xl bg-black text-white font-medium cursor-pointer"
        >
          {copied ? 'คัดลอกแล้ว' : 'คัดลอกกฎ'}
        </button>
        <a href={CONSOLE} target="_blank" rel="noreferrer" className="h-12 px-5 rounded-xl border-2 border-black font-medium grid place-items-center">
          เปิด Firebase
        </a>
      </div>
    </div>
  );
};
