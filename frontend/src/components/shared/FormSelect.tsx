'use client';

import SearchSelect, { type SelectOption } from '@/components/ui/SearchSelect';
import { lookOf } from './field-look';
import { FieldFrame, useTextField, type FieldLabel } from './FieldFrame';

interface FormSelectProps extends FieldLabel {
  options: readonly SelectOption[];
  placeholder?: string;
  /** Uses the select of the browser, for two or three choices that need no search box. */
  native?: boolean;
  className?: string;
}

/** The same as `FormField` for one choice from a list. */
export default function FormSelect({ label, theme = 'store', hideLabel, options, placeholder, native = false, className = '' }: FormSelectProps) {
  const { id, value, problem, change, control } = useTextField();
  const classes = `${lookOf(theme).input} aria-invalid:border-destructive ${className}`;
  return (
    <FieldFrame id={id} label={label} theme={theme} hideLabel={hideLabel} problem={problem}>
      {native ? (
        <select {...control} value={value} onChange={(event) => change(event.target.value)} className={classes}>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      ) : (
        <SearchSelect {...control} value={value} onChange={change} options={options} placeholder={placeholder} className={classes} />
      )}
    </FieldFrame>
  );
}
