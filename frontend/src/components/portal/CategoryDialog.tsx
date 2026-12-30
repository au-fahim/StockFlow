'use client';

import type { FormEvent } from 'react';
import { Field, inputClass, Modal, primaryClass, text } from '@/components/portal/ui';
import { useSubmit } from '@/hook/useRemote';
import { api, type Category } from '@/libs/api';
import { confirmAction } from '@/libs/confirm';
import SearchSelect from '@/components/ui/SearchSelect';

/** Renames, moves or deletes a category. */
export default function CategoryDialog({ category, categories, onClose, onSaved }: { category: Category; categories: Category[]; onClose: () => void; onSaved: () => void }) {
  const { submit, busy } = useSubmit();
  const path = `/businesses/${category.businessId}/categories/${category.id}`;
  // A category cannot sit below itself.
  const isBelow = (item: Category): boolean => item.id === category.id || categories.some((parent) => parent.id === item.parentId && isBelow(parent));
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void submit(() => api(path, 'PATCH', { name: text(form, 'name'), parentId: text(form, 'parentId') || null }), 'Category saved.').then((done) => { if (done) onSaved(); });
  };
  const remove = async () => {
    if (await confirmAction(`Delete the category “${category.name}”?`, 'Delete', true)) void submit(() => api(path, 'DELETE'), 'Category deleted.').then((done) => { if (done) onSaved(); });
  };
  return (
    <Modal title="Edit category" description="A category can be deleted only when it has no active subcategories or products." onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Name"><input name="name" required defaultValue={category.name} className={inputClass} /></Field>
        <Field label="Parent category"><SearchSelect name="parentId" defaultValue={category.parentId ?? ''} className={inputClass} options={[{ value: '', label: 'None (top level)' }, ...categories.filter((item) => !isBelow(item) && (item.status === 'ACTIVE' || item.id === category.parentId)).map((item) => ({ value: item.id, label: item.name }))]} /></Field>
        <div className="flex justify-between gap-2"><button type="button" disabled={busy} onClick={() => void remove()} className="rounded-xl border px-4 py-2.5 text-sm font-semibold text-red-700">Delete</button><button type="submit" disabled={busy} className={primaryClass}>{busy ? 'Saving…' : 'Save category'}</button></div>
      </form>
    </Modal>
  );
}
