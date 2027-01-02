'use client';

import { lookOf } from './field-look';
import { FieldFrame, useTextField, type FieldLabel } from './FieldFrame';

type FormTextareaProps = FieldLabel & Pick<React.ComponentProps<'textarea'>, 'maxLength' | 'placeholder' | 'rows'>;

/** The same as `FormField` for longer text. */
export default function FormTextarea({ label, theme = 'store', hideLabel, rows = 3, ...textarea }: FormTextareaProps) {
  const { id, value, problem, change, control } = useTextField();
  return (
    <FieldFrame id={id} label={label} theme={theme} hideLabel={hideLabel} problem={problem}>
      <textarea
        {...textarea}
        {...control}
        rows={rows}
        value={value}
        onChange={(event) => change(event.target.value)}
        className={`${lookOf(theme).input} aria-invalid:border-destructive`}
      />
    </FieldFrame>
  );
}
