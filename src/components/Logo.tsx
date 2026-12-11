import React from 'react';

/** โลโก้ zgen: แผ่นขาว ตัว Z ดำ (ธีมสว่างกลับสี) */
export const Logo: React.FC<{ size?: number; className?: string }> = ({ size = 36, className }) => (
  <svg width={size} height={size} viewBox="0 -6 692 692" role="img" aria-label="zgen" className={className}>
    <rect y="-6" width="692" height="692" rx="100" fill="var(--color-white)" />
    <path d="M193,156L564,156L564,213L284,439L564,439L564,516L129,516L129,460L414,229L193,229Z" fill="var(--color-black)" />
  </svg>
);
