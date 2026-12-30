'use client';

import { useStorefrontBranding } from '@/hook/useStorefrontBranding';

/** The return window set by the business. Until it is known, no number of days is promised. */
export default function ReturnWindow({ sentence = false }: { sentence?: boolean }) {
  const days = useStorefrontBranding()?.returnWindowDays;
  if (sentence) return <>{days ? `within ${days} ${days === 1 ? 'day' : 'days'} of receiving them` : 'within our return window'}</>;
  return <>{days ? `${days}-day returns` : 'Returns policy'}</>;
}
