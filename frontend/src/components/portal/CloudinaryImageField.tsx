'use client';

import { useEffect, useState } from 'react';
import { uploadStoreImage } from '@/libs/cloudinaryUpload';

export default function CloudinaryImageField({ businessId, label, value, onChange, accept = 'image/jpeg,image/png,image/webp,image/x-icon' }: { businessId: string; label: string; value: string; onChange: (url: string) => void; accept?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const upload = async () => {
    if (!file) return;
    setBusy(true); setError('');
    try { onChange(await uploadStoreImage(businessId, file)); setFile(null); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not upload image.'); }
    finally { setBusy(false); }
  };
  return <div className="block text-sm font-semibold text-[var(--portal-ink)]">{label}<input type="url" value={value} onChange={(event) => onChange(event.target.value)} placeholder="Paste an image URL (optional)" className="mt-2 w-full rounded-xl border px-3 py-2.5 text-sm font-normal"/><input type="file" accept={accept} onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="mt-2 block w-full rounded-xl border px-3 py-2 text-sm font-normal"/>{(preview || value) && <div className="mt-3 rounded-xl border bg-[var(--portal-canvas)] p-3"><p className="mb-2 text-xs font-medium text-[var(--portal-muted)]">{preview ? 'Preview before upload' : 'Current image'}</p><img src={preview || value} alt={`${label} preview`} className="max-h-36 max-w-full rounded-lg object-contain"/></div>}{file && <button type="button" disabled={busy} onClick={() => void upload()} className="mt-3 rounded-xl border px-4 py-2 text-sm font-semibold disabled:opacity-50">{busy ? 'Uploading…' : 'Upload preview to Cloudinary'}</button>}{error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}</div>;
}
