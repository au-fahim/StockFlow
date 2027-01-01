'use client';

import { useEffect, useRef, useState } from 'react';
import { Combobox } from '@base-ui/react/combobox';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface SearchSelectProps {
  options: readonly SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  onBlur?: () => void;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

/** A select with a search box, for lists that can grow past five options. */
export default function SearchSelect({ options, value, defaultValue = '', onChange, name, id, required, disabled, placeholder = 'Select an option', className = '', onBlur, 'aria-label': ariaLabel, 'aria-invalid': invalid, 'aria-describedby': describedBy }: SearchSelectProps) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const selected = options.find((option) => option.value === current) ?? null;

  useEffect(() => {
    const form = trigger.current?.form;
    if (!form) return;
    const reset = () => setInner(defaultValue);
    form.addEventListener('reset', reset);
    return () => form.removeEventListener('reset', reset);
  }, [defaultValue]);

  return (
    <Combobox.Root
      items={options}
      value={selected}
      onValueChange={(option: SelectOption | null) => {
        if (!option) return;
        setInner(option.value);
        onChange?.(option.value);
      }}
      isItemEqualToValue={(a: SelectOption, b: SelectOption) => a.value === b.value}
      name={name}
      required={required}
      disabled={disabled}
      autoHighlight
    >
      <Combobox.Trigger ref={trigger} id={id} aria-label={ariaLabel} aria-invalid={invalid} aria-describedby={describedBy} onBlur={onBlur} className={`flex items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60 ${className}`}>
        <span className={`min-w-0 truncate ${selected ? '' : 'text-muted-foreground'}`}>{selected?.label ?? placeholder}</span>
        <ChevronDown size={15} className="shrink-0 opacity-60" aria-hidden="true" />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner align="start" sideOffset={6} className="z-[60]">
          <Combobox.Popup data-select-popup="" aria-label={ariaLabel ?? placeholder} className="flex max-h-[min(22rem,var(--available-height))] w-(--anchor-width) min-w-60 max-w-(--available-width) origin-(--transform-origin) flex-col overflow-hidden rounded-xl border bg-popover text-sm font-normal text-popover-foreground shadow-lg transition-[opacity,scale] duration-150 ease-out-soft data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
            <div className="flex shrink-0 items-center gap-2 border-b px-3">
              <Search size={15} className="shrink-0 text-muted-foreground" aria-hidden="true" />
              <Combobox.Input placeholder="Search" aria-label="Search options" className="h-11 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm" />
            </div>
            <Combobox.Empty className="px-3 py-3 text-muted-foreground empty:hidden">No matches.</Combobox.Empty>
            <Combobox.List className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1 empty:hidden">
              {(option: SelectOption) => (
                <Combobox.Item key={option.value} value={option} className="flex min-h-10 cursor-default items-center gap-2 rounded-lg px-2.5 py-2 outline-none data-highlighted:bg-secondary">
                  <span className="min-w-0 flex-1 break-words">{option.label}</span>
                  <Combobox.ItemIndicator className="shrink-0"><Check size={15} aria-hidden="true" /></Combobox.ItemIndicator>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
