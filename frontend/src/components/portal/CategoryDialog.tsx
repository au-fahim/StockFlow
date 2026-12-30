'use client';

import type { FormEvent } from 'react';
import { Field, inputClass, Modal, Notice, primaryClass, text } from '@/components/portal/ui';
import { useSubmit } from '@/hook/useRemote';
import { api, type Category } from '@/libs/api';

/** Renames, moves or deletes a category. */
export default function CategoryDialog({ category, categories, onClose, onSaved }: { category: Category; categories: Category[]; onClose: () => void; onSaved: (notice: string) => void }) {
  const { submit, busy, error } = useSubmit();
  const path = `/businesses/${category.businessId}/categories/${category.id}`;
  // A category cannot sit below itself.
  const isBelow = (item: Category): boolean => item.id === category.id || categories.some((parent) => parent.id === item.parentId && isBelow(parent));
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void submit(() => api(path, 'PATCH', { name: text(form, 'name'), parentId: text(form, 'parentId') || null })).then((done) => { if (done) onSaved('Category saved.'); });
  };
  const remove = () => {
    if (window.confirm(`Delete the category “${category.name}”?`)) void submit(() => api(path, 'DELETE')).then((done) => { if (done) onSaved('Category deleted.'); });
  };
  return (
    <Modal title="Edit category" description="A category can be deleted only when it has no active subcategories or products." onClose={onClose}>
      <Notice error={error} />
      <form onSubmit={save} className="space-y-4">
        <Field label="Name"><input name="name" required defaultValue={category.name} className={inputClass} /></Field>
        <Field label="Parent category"><select name="parentId" defaultValue={category.parentId ?? ''} className={inputClass}><option value="">None (top level)</option>{categories.filter((item) => !isBelow(item) && (item.status === 'ACTIVE' || item.id === category.parentId)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        <div className="flex justify-between gap-2"><button type="button" disabled={busy} onClick={remove} className="rounded-xl border px-4 py-2.5 text-sm font-semibold text-red-700">Delete</button><button type="submit" disabled={busy} className={primaryClass}>{busy ? 'Saving…' : 'Save category'}</button></div>
      </form>
    </Modal>
  );
}
