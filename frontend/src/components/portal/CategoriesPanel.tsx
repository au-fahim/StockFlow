'use client';

import { useState } from 'react';
import { Tag } from 'lucide-react';
import CategoryForm from '@/components/forms/CategoryForm';
import EditCategoryForm from '@/components/forms/EditCategoryForm';
import { Modal, Pager } from '@/components/portal/ui';
import ErrorState from '@/components/shared/ErrorState';
import { Empty, Loading } from '@/components/ui/States';
import { useBusinessCategories, useToggleCategory } from '@/hook/category.hook';
import { usePaging } from '@/hook/paging.hook';
import type { Category } from '@/types/product.type';
import { pageOf } from '@/utils/pages';

const PAGE_SIZE = 20;

const panel = 'rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)]';
const action = 'rounded-lg border px-3 py-2 text-xs font-semibold text-[var(--portal-ink)] disabled:opacity-50';

/** The category list with the form that adds one. */
export default function CategoriesPanel() {
  const categories = useBusinessCategories();
  const toggle = useToggleCategory();
  const [editing, setEditing] = useState<Category | null>(null);
  const { page, goTo } = usePaging();
  const shown = categories.data && pageOf(categories.data, page, PAGE_SIZE);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className={panel} aria-labelledby="category-list-title">
        <div className="border-b px-5 py-4">
          <h2 id="category-list-title" className="font-semibold text-[var(--portal-ink)]">Categories</h2>
          <p className="mt-1 text-xs text-[var(--portal-muted)]">Inactive categories remain attached to existing products.</p>
        </div>
        {categories.isPending && <Loading label="Loading categories…" />}
        {!categories.data && categories.error && <ErrorState error={categories.error} onRetry={() => void categories.refetch()} className="p-5 text-[var(--portal-danger)]" />}
        {shown?.data.length === 0 && <Empty>No categories yet. Create the first one to start adding products.</Empty>}
        {shown && shown.data.length > 0 && (
          <ul className="divide-y">
            {shown.data.map((category) => {
              const saving = toggle.isPending && toggle.variables.id === category.id;
              return (
                <li key={category.id} className="flex items-center justify-between gap-3 px-5 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--portal-green-soft)] text-[var(--portal-ink)]"><Tag size={16} aria-hidden="true" /></span>
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-[var(--portal-ink)]">{category.name}</p>
                      <p className="mt-0.5 break-words text-xs text-[var(--portal-muted)]">/{category.slug} · {category.status}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button type="button" onClick={() => setEditing(category)} className={action}>Edit</button>
                    <button type="button" disabled={saving} onClick={() => toggle.mutate(category)} className={action}>{saving ? 'Saving…' : category.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <Pager meta={shown?.meta ?? null} onPage={goTo} />
      </section>

      <section className={`h-fit p-5 ${panel}`} aria-labelledby="category-form-title">
        <h2 id="category-form-title" className="font-semibold text-[var(--portal-ink)]">Add category</h2>
        <p className="mb-4 mt-1 text-xs text-[var(--portal-muted)]">Category names must be unique within this business.</p>
        <CategoryForm />
      </section>

      {editing && (
        <Modal title="Edit category" description="A category can be deleted only when it has no active subcategories or products." onClose={() => setEditing(null)}>
          <EditCategoryForm category={editing} categories={categories.data ?? []} onDone={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}
