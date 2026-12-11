import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { applyDefaultTheme } from '../components/ThemeButton';
import { db } from '../lib/firebase';
import { publicInfo } from '../services/publicInfo';
import { DEFAULT_SITE, mergeSite, type Site } from './content';

const SiteContext = createContext<{ site: Site; setSite: (s: Site) => void }>({ site: DEFAULT_SITE, setSite: () => {} });

export const useSite = () => useContext(SiteContext).site;
export const useSetSite = () => useContext(SiteContext).setSite;

/** หน้าที่แอดมินกำลังดูตัวอย่างใน iframe (?preview=cover) */
export const previewPage = new URLSearchParams(window.location.search).get('preview');
const inPreview = Boolean(previewPage) && window.parent !== window;

const ref = () => doc(db, 'site', 'content');
const CACHE = 'zgen:site';

export async function saveSite(site: Site): Promise<void> {
  const json = JSON.stringify(site);
  if (json.length > 99_000) throw new Error('เนื้อหารวมยาวเกินไป ลองใช้โลโก้ไฟล์เล็กลงหรือลดข้อความในหน้าเพิ่มเติม');
  await setDoc(ref(), { json, updatedAt: serverTimestamp() });
  localStorage.setItem(CACHE, json);
}

/** อ่านตรงจากฐานข้อมูล สำหรับแอดมิน (ของใน CDN อาจช้าไป 1 นาที) */
export async function loadSite(): Promise<Site> {
  return mergeSite(JSON.parse(((await getDoc(ref())).data()?.json as string | undefined) || 'null'));
}

function cached(): Site {
  try {
    return mergeSite(JSON.parse(localStorage.getItem(CACHE) || 'null'));
  } catch {
    return DEFAULT_SITE;
  }
}

export const SiteProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [site, setSite] = useState<Site>(cached);

  useEffect(() => {
    if (inPreview) {
      const onMessage = (e: MessageEvent) => {
        if (e.origin === window.location.origin && e.data?.type === 'zgen-site') setSite(mergeSite(e.data.site));
      };
      window.addEventListener('message', onMessage);
      window.parent.postMessage({ type: 'zgen-preview-ready' }, window.location.origin);
      return () => window.removeEventListener('message', onMessage);
    }
    publicInfo()
      .then(async (info) => {
        const next = info ? mergeSite(JSON.parse(info.site || 'null')) : await loadSite();
        setSite(next);
        localStorage.setItem(CACHE, JSON.stringify(next));
      })
      .catch(() => {}); // ยังไม่ได้อัปเดตกฎ Firestore ก็ใช้ค่าเริ่มต้นไปก่อน
  }, []);

  const { tabTitle, name, logo, theme } = site.brand;
  useEffect(() => {
    document.title = tabTitle.trim() || name || 'zgen';
    if (logo) document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]').forEach((l) => (l.href = logo));
  }, [tabTitle, name, logo]);
  useEffect(() => applyDefaultTheme(theme), [theme]);

  return <SiteContext.Provider value={{ site, setSite }}>{children}</SiteContext.Provider>;
};
