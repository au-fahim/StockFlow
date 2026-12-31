'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { ArrowLeft, X } from 'lucide-react';
import type { PageMeta } from '@/libs/api';
import { Empty, Loading } from '@/components/ui/States';

export const inputClass = 'mt-1.5 w-full rounded-xl border bg-card px-3 py-2.5 text-sm font-normal text-[var(--portal-text)] outline-none focus:ring-2 focus:ring-[var(--portal-green)]/30 disabled:bg-[var(--portal-canvas)]';
export const actionClass = 'inline-flex items-center gap-1 rounded-lg border bg-card px-2.5 py-2 text-xs font-semibold text-[var(--portal-ink)] hover:bg-[var(--portal-green-soft)] disabled:opacity-50';
export const primaryClass = 'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--portal-solid)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--portal-solid-hover)] disabled:cursor-not-allowed disabled:opacity-50';
export const secondaryClass = 'inline-flex items-center justify-center gap-2 rounded-xl border bg-card px-4 py-2.5 text-sm font-semibold text-[var(--portal-muted)] hover:text-[var(--portal-ink)] disabled:opacity-50';

export const money = (value: string | number) => {
  const number = Number(value);
  return Number.isFinite(number) ? `৳${number.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : String(value);
};
export const dateTime = (value: string | null | undefined) => (value ? new Date(value).toLocaleString() : '—');
export const label = (value: string) => value.replaceAll('_', ' ').toLowerCase().replace(/^./, (first) => first.toUpperCase());
/** datetime-local has no zone; the API needs one. */
export const toIso = (value: FormDataEntryValue | null) => (value ? new Date(String(value)).toISOString() : null);
export const toLocalInput = (value: string | null | undefined) => {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
export const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

export function PageHeader({ eyebrow, title, description, back, children }: { eyebrow: string; title: string; description?: string; back?: { href: string; label: string }; children?: React.ReactNode }) {
  return (
    <header className="mb-7">
      {back && (
        <Link href={back.href} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--portal-muted)] hover:text-[var(--portal-ink)]">
          <ArrowLeft size={16} aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--portal-green)]">{eyebrow}</p>
          <h1 className="break-words text-3xl font-semibold tracking-tight text-[var(--portal-ink)] sm:text-4xl">{title}</h1>
          {description && <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--portal-muted)]">{description}</p>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </header>
  );
}

export function Notice({ error, notice }: { error?: string; notice?: string }) {
  if (!error && !notice) return null;
  return (
    <p role={error ? 'alert' : 'status'} className={`mb-4 rounded-xl border bg-card px-4 py-3 text-sm ${error ? 'border-red-200 text-red-700' : 'text-[var(--portal-ink)]'}`}>
      {error || notice}
    </p>
  );
}

export function Card({ title, description, actions, children, className = '' }: { title: string; description?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`mb-5 min-w-0 rounded-2xl border bg-card shadow-[0_8px_30px_-24px_rgba(2,51,55,0.35)] ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div>
          <h2 className="font-semibold text-[var(--portal-ink)]">{title}</h2>
          {description && <p className="mt-1 text-xs text-[var(--portal-muted)]">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-end gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function Field({ label: name, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block text-xs font-semibold text-[var(--portal-ink)] ${className}`}>
      {name}
      {children}
    </label>
  );
}

const good = ['ACTIVE', 'APPROVED', 'PAID', 'COMPLETED', 'PUBLISHED', 'RECEIVED'];
const bad = ['REJECTED', 'CANCELLED', 'SUSPENDED', 'FAILED', 'DISCREPANCY', 'DELIVERY_FAILED', 'REMOVED', 'EXPIRED'];
export function Badge({ value }: { value: string }) {
  const tone = good.includes(value) ? 'bg-emerald-50 text-emerald-800' : bad.includes(value) ? 'bg-red-50 text-red-800' : 'bg-[var(--portal-canvas)] text-[var(--portal-text)]';
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{label(value)}</span>;
}

export function Message({ children }: { children: React.ReactNode }) {
  return <p role="status" className="p-5 text-sm text-[var(--portal-muted)]">{children}</p>;
}

export function DataTable({ columns, rows, empty, loading, error }: { columns: string[]; rows: { key: string; cells: React.ReactNode[] }[]; empty: string; loading?: boolean; error?: string }) {
  if (loading) return <Loading />;
  if (error) return <p role="alert" className="p-5 text-sm text-red-700">{error}</p>;
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] text-left text-sm">
        <thead className="bg-[var(--portal-canvas)] text-xs uppercase tracking-wide text-[var(--portal-muted)]">
          <tr>{columns.map((column) => <th key={column} className="px-5 py-3 font-semibold">{column}</th>)}</tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => (
            <tr key={row.key}>{row.cells.map((cell, index) => <td key={columns[index]} data-label={columns[index]} className="px-5 py-3.5 align-top">{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ meta, onPage }: { meta: PageMeta | null; onPage: (page: number) => void }) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t px-5 py-3 text-xs text-[var(--portal-muted)]">
      <span>Page {meta.page} of {meta.totalPages} · {meta.dataCount} records</span>
      <span className="flex gap-2">
        <button type="button" className={actionClass} disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Previous</button>
        <button type="button" className={actionClass} disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>Next</button>
      </span>
    </div>
  );
}

export function Details({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2">
      {items.map(([term, value]) => (
        <div key={term} className="min-w-0">
          <dt className="text-xs font-semibold text-[var(--portal-muted)]">{term}</dt>
          <dd className="mt-1 break-words text-sm text-[var(--portal-text)]">{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Timeline({ items, empty = 'Nothing recorded yet.' }: { items: { id: string; title: string; note?: string | null; at: string }[]; empty?: string }) {
  if (!items.length) return <Message>{empty}</Message>;
  return (
    <ol className="space-y-4 p-5">
      {items.map((item) => (
        <li key={item.id} className="border-l-2 border-[var(--portal-green)]! pl-4">
          <p className="text-sm font-semibold text-[var(--portal-ink)]">{item.title}</p>
          {item.note && <p className="mt-0.5 text-sm text-[var(--portal-text)]">{item.note}</p>}
          <p className="mt-0.5 text-xs text-[var(--portal-muted)]">{dateTime(item.at)}</p>
        </li>
      ))}
    </ol>
  );
}

/** Set `keepOpen` for forms with several entries, so a stray click outside does not lose them. */
export function Modal({ title, description, onClose, children, size = 'max-w-xl', keepOpen = false }: { title: React.ReactNode; description?: React.ReactNode; onClose: () => void; children: React.ReactNode; size?: string; keepOpen?: boolean }) {
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Dialog.Root
      open
      onOpenChange={(open, details) => {
        if (open) return;
        const target = details.event.target;
        const outside = details.reason === 'outside-press';
        // Messages, confirmations and lists sit above the dialog and must not close it.
        if ((outside && (keepOpen || !(target instanceof Element && target.closest('[data-modal-backdrop]')))) || document.querySelector('[role=alertdialog], [data-select-popup]')) {
          details.cancel();
          return;
        }
        onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop data-modal-backdrop="" className="fixed inset-0 z-50 bg-black/50 transition-opacity duration-200 ease-out-soft starting:opacity-0" />
        <Dialog.Popup
          ref={popup}
          initialFocus={(openType) => (openType === 'touch' ? popup.current : popup.current?.querySelector<HTMLElement>('input:not([type=hidden]), textarea, select, form [role=combobox]') ?? popup.current)}
          className={`portal-theme fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] min-h-0! w-[calc(100vw-2rem)] ${size} -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border bg-card! p-5 shadow-xl outline-none transition-[opacity,scale] duration-200 ease-out-soft starting:scale-[0.97] starting:opacity-0 sm:p-6`}
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Dialog.Title className="break-words text-lg font-semibold text-[var(--portal-ink)]">{title}</Dialog.Title>
              {description && <Dialog.Description className="mt-1 break-words text-sm text-[var(--portal-muted)]">{description}</Dialog.Description>}
            </div>
            <Dialog.Close aria-label="Close" className="-mr-2 -mt-2 inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-[var(--portal-muted)] hover:bg-[var(--portal-canvas)]"><X size={18} aria-hidden="true" /></Dialog.Close>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Asks for a reason, which several decisions require. */
export function ReasonDialog({ title, description, busy, onClose, onSubmit, minLength = 1, maxLength = 1000 }: { title: string; description?: string; busy: boolean; onClose: () => void; onSubmit: (reason: string) => void; minLength?: number; maxLength?: number }) {
  return (
    <Modal title={title} description={description} onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); onSubmit(text(new FormData(event.currentTarget), 'reason')); }}>
        <Field label="Reason"><textarea name="reason" required minLength={minLength} maxLength={maxLength} rows={3} className={inputClass} /></Field>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={secondaryClass} onClick={onClose}>Cancel</button>
          <button type="submit" className={primaryClass} disabled={busy}>{busy ? 'Saving…' : 'Confirm'}</button>
        </div>
      </form>
    </Modal>
  );
}
