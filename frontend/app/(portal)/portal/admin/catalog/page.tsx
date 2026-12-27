'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Archive, Check, Plus, Search, Tag } from 'lucide-react';
import { api, type Category, type Product } from '@/lib/api';
import { usePortalAccess } from '@/components/portal/PortalAccess';

type CatalogTab = 'products' | 'categories';

export default function CatalogPage() {
  const { business } = usePortalAccess();
  const [tab, setTab] = useState<CatalogTab>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [productName, setProductName] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [variantName, setVariantName] = useState('Standard');
  const [basePrice, setBasePrice] = useState('');
  const [barcode, setBarcode] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const loadCatalog = useCallback(async () => {
    if (!business) return;
    setLoading(true);
    setError('');
    try {
      const [productRows, categoryRows] = await Promise.all([
        api<Product[]>(`/products/${business.id}?page=1&limit=100${search ? `&search=${encodeURIComponent(search)}` : ''}`),
        api<Category[]>(`/businesses/${business.id}/categories`),
      ]);
      setProducts(productRows);
      setCategories(categoryRows);
      setCategoryId((current) => current || categoryRows.find((category) => category.status === 'ACTIVE')?.id || '');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load catalog data.');
    } finally {
      setLoading(false);
    }
  }, [business, search]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void loadCatalog(); });
    return () => { active = false; };
  }, [loadCatalog]);

  const submitCategory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business || !categoryName.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api(`/businesses/${business.id}/categories`, 'POST', { name: categoryName.trim() });
      setCategoryName('');
      setNotice('Category created.');
      await loadCatalog();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create category.');
    } finally {
      setSaving(false);
    }
  };

  const submitProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!business || !categoryId || !productName.trim() || !sku.trim() || !variantName.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      if (editingProduct) {
        await api(`/products/${business.id}/${editingProduct.id}`, 'PATCH', { categoryId, name: productName.trim(), sku: sku.trim(), description: editingProduct.description });
        const firstVariant = editingProduct.variants[0];
        if (firstVariant) {
          await api(`/products/${business.id}/${editingProduct.id}/variants/${firstVariant.id}`, 'PATCH', {
            variantName: variantName.trim(),
            basePrice: Number(basePrice),
            barcode: barcode.trim() || null,
          });
        }
        setEditingProduct(null);
        setNotice('Product details updated.');
      } else {
        await api(`/products/${business.id}`, 'POST', {
          categoryId,
          name: productName.trim(),
          sku: sku.trim(),
          status: 'DRAFT',
          variants: [{ variantName: variantName.trim(), basePrice: Number(basePrice), ...(barcode.trim() ? { barcode: barcode.trim() } : {}) }],
        });
        setNotice('Product saved as a draft.');
      }
      setProductName('');
      setSku('');
      setVariantName('Standard');
      setBasePrice('');
      setBarcode('');
      await loadCatalog();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create product.');
    } finally {
      setSaving(false);
    }
  };

  const editProduct = (product: Product) => {
    const firstVariant = product.variants[0];
    setEditingProduct(product);
    setProductName(product.name);
    setSku(product.sku);
    setCategoryId(product.categoryId);
    setVariantName(firstVariant?.variantName ?? 'Standard');
    setBasePrice(firstVariant?.basePrice ?? '0');
    setBarcode(firstVariant?.barcode ?? '');
  };

  const setProductStatus = async (product: Product) => {
    if (!business) return;
    const nextStatus = product.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api(`/products/${business.id}/${product.id}`, 'PATCH', { status: nextStatus });
      setNotice(`Product moved to ${nextStatus.toLowerCase()}.`);
      await loadCatalog();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update product status.');
    } finally {
      setSaving(false);
    }
  };

  const archiveProduct = async (product: Product) => {
    if (!business || !window.confirm(`Archive “${product.name}”? This will remove it from active catalog listings.`)) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api(`/products/${business.id}/${product.id}`, 'DELETE');
      setNotice('Product archived.');
      await loadCatalog();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not archive product.');
    } finally {
      setSaving(false);
    }
  };

  const setCategoryStatus = async (category: Category) => {
    if (!business) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api(`/businesses/${business.id}/categories/${category.id}`, 'PATCH', { status: category.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' });
      setNotice(`Category ${category.status === 'ACTIVE' ? 'deactivated' : 'reactivated'}.`);
      await loadCatalog();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update category.');
    } finally {
      setSaving(false);
    }
  };

  return <div className="mx-auto w-full max-w-[1440px]">
    <div className="mb-7"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">Admin workspace</p><h1 className="text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">Catalog</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">Manage business categories and product records. New products begin as drafts until you publish them.</p></div>
    {(error || notice) && <p role={error ? 'alert' : 'status'} className={`mb-4 rounded-xl border bg-white px-4 py-3 text-sm ${error ? 'border-red-200 text-red-700' : 'text-[var(--portal-ink)]'}`}>{error || notice}</p>}
    <div className="mb-5 flex gap-2 border-b"><button type="button" onClick={() => setTab('products')} aria-pressed={tab === 'products'} className={`border-b-2 px-4 py-3 text-sm font-semibold ${tab === 'products' ? 'border-[var(--portal-green)] text-[var(--portal-ink)]' : 'border-transparent text-[var(--portal-muted)]'}`}>Products</button><button type="button" onClick={() => setTab('categories')} aria-pressed={tab === 'categories'} className={`border-b-2 px-4 py-3 text-sm font-semibold ${tab === 'categories' ? 'border-[var(--portal-green)] text-[var(--portal-ink)]' : 'border-transparent text-[var(--portal-muted)]'}`}>Categories</button></div>

    {tab === 'products' ? <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className="min-w-0 rounded-2xl border bg-white shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"><div><h2 className="font-semibold text-[var(--portal-ink)]">Products</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">{products.length} records loaded</p></div><label className="relative"><span className="sr-only">Search products</span><Search size={15} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--portal-muted)]"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products" className="w-56 rounded-xl border bg-white py-2 pl-9 pr-3 text-sm"/></label></div>
        {loading ? <p role="status" className="p-6 text-sm text-[var(--portal-muted)]">Loading products…</p> : products.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]"><tr><th className="px-5 py-3 font-semibold">Product</th><th className="px-5 py-3 font-semibold">Category</th><th className="px-5 py-3 font-semibold">Variants</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Actions</th></tr></thead><tbody className="divide-y">{products.map((product) => <tr key={product.id}><td className="px-5 py-4"><span className="block font-semibold text-[var(--portal-ink)]">{product.name}</span><span className="mt-1 block text-xs text-[var(--portal-muted)]">SKU {product.sku}</span></td><td className="px-5 py-4">{product.category?.name ?? '—'}</td><td className="px-5 py-4">{product.variants.length}</td><td className="px-5 py-4"><span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs font-semibold">{product.status}</span></td><td className="px-5 py-4"><div className="flex gap-2"><button type="button" disabled={saving || product.status === 'ARCHIVED'} onClick={() => editProduct(product)} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50">Edit</button>{product.status !== 'ARCHIVED' && <><button type="button" disabled={saving} onClick={() => void setProductStatus(product)} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50">{product.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}</button><button type="button" disabled={saving} onClick={() => void archiveProduct(product)} aria-label={`Archive ${product.name}`} className="rounded-lg p-2 text-[var(--portal-muted)] hover:bg-red-50 hover:text-red-700 disabled:opacity-50"><Archive size={15} aria-hidden="true"/></button></>}</div></td></tr>)}</tbody></table></div> : <p className="p-6 text-sm text-[var(--portal-muted)]">No products found. Create a draft to start the catalog.</p>}
      </section>
      <form onSubmit={(event) => void submitProduct(event)} className="h-fit rounded-2xl border bg-white p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="mb-5"><h2 className="font-semibold text-[var(--portal-ink)]">{editingProduct ? 'Edit product' : 'Add product'}</h2><p className="mt-1 text-xs leading-5 text-[var(--portal-muted)]">{editingProduct ? 'Update product details and its first variant.' : 'Create a draft with its first variant.'}</p></div><div className="space-y-3.5"><Field label="Product name"><input required maxLength={160} value={productName} onChange={(event) => setProductName(event.target.value)} className={inputClass}/></Field><Field label="SKU"><input required maxLength={100} value={sku} onChange={(event) => setSku(event.target.value)} className={inputClass}/></Field><Field label="Category"><select required value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className={inputClass}><option value="">Select category</option>{categories.filter((category) => category.status === 'ACTIVE').map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></Field><div className="grid grid-cols-2 gap-3"><Field label="First variant"><input required maxLength={160} value={variantName} onChange={(event) => setVariantName(event.target.value)} className={inputClass}/></Field><Field label="Base price"><input required type="number" min="0" step="0.01" value={basePrice} onChange={(event) => setBasePrice(event.target.value)} className={inputClass}/></Field></div><Field label="Barcode (optional)"><input maxLength={100} value={barcode} onChange={(event) => setBarcode(event.target.value)} className={inputClass}/></Field><button type="submit" disabled={saving || !categories.some((category) => category.status === 'ACTIVE')} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--portal-ink)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--portal-green)] disabled:cursor-not-allowed disabled:opacity-50"><Plus size={16} aria-hidden="true"/>{saving ? 'Saving…' : editingProduct ? 'Save product' : 'Save draft'}</button>{editingProduct && <button type="button" onClick={() => setEditingProduct(null)} className="w-full rounded-xl border px-4 py-2.5 text-sm font-semibold text-[var(--portal-muted)]">Cancel edit</button>}{!categories.some((category) => category.status === 'ACTIVE') && <p className="text-xs text-[var(--portal-muted)]">Create an active category before adding a product.</p>}</div></form>
    </div> : <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="rounded-2xl border bg-white shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><div className="border-b px-5 py-4"><h2 className="font-semibold text-[var(--portal-ink)]">Categories</h2><p className="mt-1 text-xs text-[var(--portal-muted)]">Inactive categories remain attached to existing products.</p></div>{categories.length ? <ul className="divide-y">{categories.map((category) => <li key={category.id} className="flex items-center justify-between gap-3 px-5 py-4"><div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><Tag size={16} aria-hidden="true"/></span><div><p className="text-sm font-semibold text-[var(--portal-ink)]">{category.name}</p><p className="mt-0.5 text-xs text-[var(--portal-muted)]">/{category.slug} · {category.status}</p></div></div><button type="button" disabled={saving} onClick={() => void setCategoryStatus(category)} className="rounded-lg border px-3 py-2 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50">{category.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}</button></li>)}</ul> : <p className="p-6 text-sm text-[var(--portal-muted)]">No categories yet.</p>}</section>
      <form onSubmit={(event) => void submitCategory(event)} className="h-fit rounded-2xl border bg-white p-5 shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]"><h2 className="font-semibold text-[var(--portal-ink)]">Add category</h2><p className="mb-4 mt-1 text-xs text-[var(--portal-muted)]">Category names must be unique within this business.</p><Field label="Category name"><input required maxLength={100} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} className={inputClass}/></Field><button type="submit" disabled={saving} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--portal-ink)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--portal-green)] disabled:opacity-50"><Check size={16} aria-hidden="true"/>{saving ? 'Saving…' : 'Create category'}</button></form>
    </div>}
  </div>;
}

const inputClass = 'mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 text-sm text-[var(--portal-text)] outline-none focus:ring-2 focus:ring-[var(--portal-green)]/30';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-xs font-semibold text-[var(--portal-ink)]">{label}{children}</label>;
}
