'use client';

import { useSelector } from '@tanstack/react-form';
import { useId } from 'react';
import { useFieldContext } from '@/libs/form-context';

interface Look {
  box?: string;
  label: string;
  input: string;
}

const look = {
  store: {
    label: 'block font-medium mb-2',
    input: 'w-full px-4 py-3 bg-card border border-line rounded focus:outline-none focus:border-accent',
  },
  compact: {
    label: 'block text-sm font-medium',
    input: 'mt-1 w-full px-4 py-3 bg-card border border-line rounded focus:outline-none focus:border-accent',
  },
  /** The label on the left and a short number on the right. */
  row: {
    box: 'flex flex-wrap items-center gap-x-3',
    label: 'flex-1',
    input: 'w-24 px-4 py-3 bg-card border border-line rounded focus:outline-none focus:border-accent',
  },
  filter: {
    label: 'block text-xs text-muted',
    input: 'mt-1 h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink',
  },
  portal: {
    label: 'block text-sm font-medium text-[var(--portal-ink)]',
    input: 'mt-1.5 w-full rounded-xl border px-3.5 py-3 text-sm font-medium text-[var(--portal-ink)] outline-none focus:border-[var(--portal-green)]',
  },
} satisfies Record<string, Look>;

interface FormFieldProps extends Omit<React.ComponentProps<'input'>, 'id' | 'name' | 'value' | 'onChange' | 'onBlur'> {
  label: string;
  theme?: keyof typeof look;
  /** For a single field with a clear placeholder. Screen readers still read the label. */
  hideLabel?: boolean;
  /** Cleans what is typed, for example to keep digits only. */
  format?: (value: string) => string;
}

/** A labelled text input with its error beside it. Use it inside `form.AppField`. */
export default function FormField({ label, theme = 'store', hideLabel = false, format, className = '', ...input }: FormFieldProps) {
  const id = useId();
  const field = useFieldContext<string>();
  const value = useSelector(field.store, (state) => state.value);
  const problem: { message?: string } | undefined = useSelector(field.store, (state) => state.meta.errors[0]);
  const styles: Look = look[theme];

  return (
    <div className={styles.box}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : styles.label}>{label}</label>
      <input
        {...input}
        id={id}
        name={field.name}
        value={value}
        onChange={(event) => field.handleChange(format ? format(event.target.value) : event.target.value)}
        onBlur={field.handleBlur}
        aria-invalid={problem ? true : undefined}
        aria-describedby={problem ? `${id}-error` : undefined}
        className={`${styles.input} aria-invalid:border-destructive ${className}`}
      />
      {problem && <p id={`${id}-error`} className="mt-1.5 basis-full text-sm text-destructive">{problem.message}</p>}
    </div>
  );
}
