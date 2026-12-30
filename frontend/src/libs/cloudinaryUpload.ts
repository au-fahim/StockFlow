import { api } from '@/libs/api';

type UploadSignature = { cloudName: string; apiKey: string; timestamp: number; folder: string; signature: string };

export async function uploadStoreImage(businessId: string, file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon'].includes(file.type)) throw new Error('Choose a JPG, PNG, WebP, or ICO image.');
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose an image smaller than 10 MB.');
  const signature = await api<UploadSignature>(`/businesses/${businessId}/cloudinary/upload-signature`, 'POST', {});
  const body = new FormData();
  body.set('file', file);
  body.set('api_key', signature.apiKey);
  body.set('timestamp', String(signature.timestamp));
  body.set('folder', signature.folder);
  body.set('signature', signature.signature);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`, { method: 'POST', body });
  const result = await response.json();
  if (!response.ok || typeof result.secure_url !== 'string') throw new Error(result.error?.message || 'Cloudinary upload failed.');
  return result.secure_url as string;
}
