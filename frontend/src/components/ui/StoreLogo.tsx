'use client';

import { useState } from 'react';

/** Shows the uploaded logo, or the fallback when there is none or it fails to load. */
export default function StoreLogo({ url, size, className = '', fallback = null }: { url: string | null | undefined; size: number; className?: string; fallback?: React.ReactNode }) {
  const [failed, setFailed] = useState('');
  if (!url || failed === url) return fallback;
  // eslint-disable-next-line @next/next/no-img-element -- the logo can be hosted anywhere
  return <img src={url} alt="" width={size} height={size} style={{ width: size, height: size }} className={`shrink-0 object-contain ${className}`} onError={() => setFailed(url)} />;
}
