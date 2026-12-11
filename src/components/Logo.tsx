import React from 'react';
import { useSite } from '../site/SiteContext';

/** โลโก้ zgen: แผ่นขาว ตัว Z ดำ (ธีมสว่างกลับสี) */
export const Logo: React.FC<{ size?: number; className?: string }> = ({ size = 36, className }) => {
  const { logo, name } = useSite().brand;
  if (logo) return <img src={logo} width={size} height={size} alt={name} className={`object-contain rounded-[14%] ${className || ''}`} style={{ width: size, height: size }} />;
  return (
  <svg width={size} height={size} viewBox="0 -6 692 692" role="img" aria-label={name} className={className}>
    <rect y="-6" width="692" height="692" rx="100" fill="var(--color-white)" />
    <path d="M193,156L564,156L564,213L284,439L564,439L564,516L129,516L129,460L414,229L193,229Z" fill="var(--color-black)" />
  </svg>
);
};
