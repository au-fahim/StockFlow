'use client';

import Image from 'next/image';
import { useEffect, useId, useState } from 'react';
import { useUploadImage } from '@/hook/business.hook';
import { isImageAddress } from '@/schemas/business.schema';

interface CloudinaryImageFieldProps {
  businessId: string;
  label: string;
  value: string;
  onChange: (url: string) => void;
  accept?: string;
  /** The message when the address is not valid. */
  problem?: string;
}

export default function CloudinaryImageField({ businessId, label, value, onChange, accept = 'image/jpeg,image/png,image/webp,image/x-icon', problem }: CloudinaryImageFieldProps) {
  const id = useId();
  const upload = useUploadImage(businessId);
  const [picked, setPicked] = useState<{ file: File; preview: string } | null>(null);
  const shown = picked?.preview ?? (isImageAddress(value) ? value : '');

  useEffect(() => () => {
    if (picked) URL.revokeObjectURL(picked.preview);
  }, [picked]);

  const pick = (file: File | undefined) => setPicked(file ? { file, preview: URL.createObjectURL(file) } : null);

  const send = (file: File) =>
    upload.mutate(file, {
      onSuccess: (url) => {
        onChange(url);
        setPicked(null);
      },
    });

  return (
    <div className="block text-sm font-semibold text-[var(--portal-ink)]">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="text" inputMode="url" value={value} onChange={(event) => onChange(event.target.value)} placeholder="Paste an image URL (optional)" aria-invalid={problem ? true : undefined} aria-describedby={problem ? `${id}-error` : undefined} className="mt-2 w-full rounded-xl border px-3 py-2.5 text-sm font-normal aria-invalid:border-destructive" />
      {problem && <p id={`${id}-error`} className="mt-1.5 text-sm font-normal text-destructive">{problem}</p>}
      <input type="file" accept={accept} aria-label={`${label}: choose a file`} onChange={(event) => pick(event.target.files?.[0])} className="mt-2 block w-full rounded-xl border px-3 py-2 text-sm font-normal" />
      {shown && (
        <div className="mt-3 rounded-xl border bg-[var(--portal-canvas)] p-3">
          <p className="mb-2 text-xs font-medium text-[var(--portal-muted)]">{picked ? 'Preview before upload' : 'Current image'}</p>
          <Image unoptimized src={shown} alt={`${label} preview`} width={0} height={0} className="h-auto max-h-36 w-auto max-w-full rounded-lg object-contain" />
        </div>
      )}
      {picked && <button type="button" disabled={upload.isPending} onClick={() => send(picked.file)} className="mt-3 rounded-xl border px-4 py-2 text-sm font-semibold disabled:opacity-50">{upload.isPending ? 'Uploading…' : 'Upload preview to Cloudinary'}</button>}
    </div>
  );
}
