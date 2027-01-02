'use client';

import { useSelector } from '@tanstack/react-form';
import { useId } from 'react';
import { useFieldContext } from '@/libs/form-context';
import { lookOf, type FieldTheme } from './field-look';

export interface FieldLabel {
  label: React.ReactNode;
  theme?: FieldTheme;
  /** For a single field with a clear placeholder. Screen readers still read the label. */
  hideLabel?: boolean;
}

/** The text of the field around it, with the attributes that connect the control to its label and error. */
export function useTextField() {
  const id = useId();
  const field = useFieldContext<string>();
  const value = useSelector(field.store, (state) => state.value);
  const problem: { message?: string } | undefined = useSelector(field.store, (state) => state.meta.errors[0]);
  return {
    id,
    value,
    problem,
    change: field.handleChange,
    control: {
      id,
      name: field.name,
      onBlur: field.handleBlur,
      'aria-invalid': problem ? true : undefined,
      'aria-describedby': problem ? `${id}-error` : undefined,
    },
  };
}

interface FieldFrameProps extends FieldLabel {
  id: string;
  problem?: { message?: string };
  children: React.ReactNode;
}

/** A control with its label above and its error below. */
export function FieldFrame({ id, label, theme = 'store', hideLabel = false, problem, children }: FieldFrameProps) {
  const look = lookOf(theme);
  return (
    <div className={look.box}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : look.label}>{label}</label>
      {children}
      {problem && <p id={`${id}-error`} className="mt-1.5 basis-full text-sm font-normal text-destructive">{problem.message}</p>}
    </div>
  );
}
