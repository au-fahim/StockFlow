import type { MetadataRoute } from 'next';
import { footerNav, siteUrl } from '@/libs/site';

type StoreResponse = { slug: string };
type ProductResponse = { slug: string }[];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticPaths = ['/', '/shop', '/about', '/contact', ...footerNav.care.map((link) => link.href), ...footerNav.legal.map((link) => link.href)];
  let productPaths: MetadataRoute.Sitemap = [];
  try {
    const base = process.env.API_URL ?? 'http://localhost:5000';
    const storeResponse = await fetch(`${base}/api/v1/storefront`, { next: { revalidate: 900 } });
    if (storeResponse.ok) {
      const storeBody = await storeResponse.json() as { data: StoreResponse };
      const productsResponse = await fetch(`${base}/api/v1/storefront/${storeBody.data.slug}/products?limit=100`, { next: { revalidate: 900 } });
      if (productsResponse.ok) {
        const productsBody = await productsResponse.json() as { data: ProductResponse };
        productPaths = productsBody.data.map((product) => ({ url: `${siteUrl}/product/${product.slug}`, lastModified: now, changeFrequency: 'daily', priority: 0.8 }));
      }
    }
  } catch { /* The API may be offline during a local build. */ }
  return [...staticPaths.map((path) => ({ url: `${siteUrl}${path}`, lastModified: now, changeFrequency: path === '/' || path === '/shop' ? 'daily' as const : 'monthly' as const, priority: path === '/' ? 1 : path === '/shop' ? 0.9 : 0.4 })), ...productPaths];
}
