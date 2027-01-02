'use client';

import { lookOf } from './field-look';
import { FieldFrame, useTextField, type FieldLabel } from './FieldFrame';

interface FormFieldProps extends FieldLabel, Omit<React.ComponentProps<'input'>, 'id' | 'name' | 'value' | 'onChange' | 'onBlur'> {
  /** Cleans what is typed, for example to keep digits only. */
  format?: (value: string) => string;
}

/** A labelled text input with its error beside it. Use it inside `form.AppField`. */
export default function FormField({ label, theme = 'store', hideLabel, format, className = '', ...input }: FormFieldProps) {
  const { id, value, problem, change, control } = useTextField();
  return (
    <FieldFrame id={id} label={label} theme={theme} hideLabel={hideLabel} problem={problem}>
      <input
        {...input}
        {...control}
        value={value}
        onChange={(event) => change(format ? format(event.target.value) : event.target.value)}
        className={`${lookOf(theme).input} aria-invalid:border-destructive ${className}`}
      />
    </FieldFrame>
  );
}
