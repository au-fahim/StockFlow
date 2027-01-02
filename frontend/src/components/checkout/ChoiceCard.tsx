'use client';

import { useSelector } from '@tanstack/react-form';
import { Check, type LucideIcon } from 'lucide-react';
import { useFieldContext } from '@/libs/form-context';

interface ChoiceCardProps {
  value: string;
  icon: LucideIcon;
  title: string;
  note: string;
  /** Logos of the cards that are accepted. */
  logos?: React.ReactNode;
}

/** One choice of the field around it. It is a real radio button, so the arrow keys work. */
export default function ChoiceCard({ value, icon: Icon, title, note, logos }: ChoiceCardProps) {
  const field = useFieldContext<string>();
  const chosen = useSelector(field.store, (state) => state.value);
  return (
    <label className="group relative flex cursor-pointer items-center gap-3.5 rounded-xl border border-line p-3.5 transition-[border-color,background-color,box-shadow,scale] duration-150 ease-out-soft not-has-checked:hover:border-ink/40 active:scale-[0.98] has-checked:border-accent has-checked:bg-accent/5 has-checked:shadow-[inset_0_0_0_1px_var(--brand)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring has-disabled:pointer-events-none has-disabled:opacity-60 sm:p-4">
      <input type="radio" name={field.name} checked={chosen === value} onChange={() => field.handleChange(value)} className="sr-only" />
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-well text-ink transition-colors duration-150 group-has-checked:bg-primary group-has-checked:text-primary-foreground">
        <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm leading-5 text-muted">{note}</span>
      </span>
      {logos && <span aria-hidden="true" className="hidden shrink-0 items-center gap-1.5 text-[26px] text-muted sm:flex">{logos}</span>}
      <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-full border border-ink/30 transition-colors duration-150 group-has-checked:border-accent group-has-checked:bg-accent">
        <Check size={12} strokeWidth={3.5} className="scale-50 text-primary-foreground opacity-0 transition-[opacity,scale] duration-150 ease-out-soft group-has-checked:scale-100 group-has-checked:opacity-100" />
      </span>
    </label>
  );
}
