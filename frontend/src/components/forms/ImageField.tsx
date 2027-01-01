'use client';

import CloudinaryImageField from '@/components/portal/CloudinaryImageField';
import { usePortalBusiness } from '@/components/portal/PortalAccess';
import { useTextField } from '@/components/shared/FieldFrame';

/** An image address that can also be filled by an upload. Use it inside `form.AppField`. */
export default function ImageField({ label, accept }: { label: string; accept?: string }) {
  const { id } = usePortalBusiness();
  const { value, change, problem } = useTextField();
  return <CloudinaryImageField businessId={id} label={label} accept={accept} value={value} onChange={change} problem={problem?.message} />;
}
