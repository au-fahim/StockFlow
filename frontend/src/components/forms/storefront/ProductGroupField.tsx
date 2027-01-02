'use client';

import { useSelector } from '@tanstack/react-form';
import { useId, useState, type KeyboardEvent } from 'react';
import { Empty } from '@/components/ui/States';
import type { Product } from '@/libs/api';
import { useFieldContext } from '@/libs/form-context';

const MAX_RESULTS = 8;

/** The products of one group on the home page, with a search box to add more. Use it inside `form.AppField`. */
export default function ProductGroupField({ label, products }: { label: string; products: Product[] }) {
  const errorId = useId();
  const field = useFieldContext<string[]>();
  const ids = useSelector(field.store, (state) => state.value);
  const problem: { message?: string } | undefined = useSelector(field.store, (state) => state.meta.errors[0]);
  const [search, setSearch] = useState('');

  const selected = products.filter((product) => ids.includes(product.id));
  const results = products
    .filter((product) => !ids.includes(product.id) && `${product.name} ${product.sku}`.toLowerCase().includes(search.toLowerCase()))
    .slice(0, MAX_RESULTS);

  const add = (product: Product) => {
    field.handleChange([...ids, product.id]);
    setSearch('');
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') setSearch('');
    if (event.key !== 'Enter') return;
    // Enter would otherwise save the whole form.
    event.preventDefault();
    if (search && results[0]) add(results[0]);
  };

  return (
    <article className="rounded-xl border p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{label}</h3>
        <span className="rounded-full bg-[var(--portal-canvas)] px-2.5 py-1 text-xs text-[var(--portal-muted)]">{selected.length} selected</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {selected.map((product) => (
          <span key={product.id} className="inline-flex items-center gap-2 rounded-full bg-[var(--portal-green-soft)] px-3 py-1.5 text-xs font-medium">
            {product.name}
            <button type="button" aria-label={`Remove ${product.name} from ${label}`} onClick={() => field.handleChange(ids.filter((id) => id !== product.id))} className="font-bold">×</button>
          </span>
        ))}
        {!selected.length && <p className="text-xs text-[var(--portal-muted)]">No products selected. Search below to add some.</p>}
      </div>
      <div className="relative mt-4 max-w-xl">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={onKeyDown}
          aria-label={`Search published products for ${label.toLowerCase()}`}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? errorId : undefined}
          placeholder={`Search published products for ${label.toLowerCase()}`}
          className="w-full rounded-xl border px-3 py-2.5 text-sm aria-invalid:border-destructive"
        />
        {problem && <p id={errorId} className="mt-1.5 text-sm text-destructive">{problem.message}</p>}
        {search && (
          <div className="absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border bg-card p-1 shadow-lg">
            {results.map((product) => (
              <button key={product.id} type="button" onClick={() => add(product)} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--portal-canvas)]">
                <span className="font-medium">{product.name}</span>
                <span className="ml-2 text-xs text-[var(--portal-muted)]">{product.sku}</span>
              </button>
            ))}
            {!results.length && <Empty>No matching products.</Empty>}
          </div>
        )}
      </div>
    </article>
  );
}
