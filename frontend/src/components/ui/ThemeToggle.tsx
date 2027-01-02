'use client';

import { useSyncExternalStore } from 'react';
import { Menu } from '@base-ui/react/menu';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { readTheme, saveTheme, watchTheme, type Theme } from '@/libs/theme';

const options = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Device default', icon: Monitor },
] as const;

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const theme = useSyncExternalStore<Theme>(watchTheme, readTheme, () => 'system');
  const current = options.find((option) => option.value === theme) ?? options[2];
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger aria-label={`Theme: ${current.label}`} title={`Theme: ${current.label}`} className={`inline-flex size-11 items-center justify-center rounded-full transition-[background-color,scale] duration-150 ease-out-soft hover:bg-secondary active:scale-[0.94] ${className}`}>
        <current.icon size={19} strokeWidth={1.7} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={6} className="z-[60]">
          <Menu.Popup className="min-w-44 origin-(--transform-origin) rounded-xl border bg-popover p-1 text-sm text-popover-foreground shadow-lg outline-none transition-[opacity,scale] duration-150 ease-out-soft data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Menu.RadioGroup value={theme} onValueChange={(value: Theme) => saveTheme(value)}>
              {options.map(({ value, label, icon: Icon }) => (
                <Menu.RadioItem key={value} value={value} closeOnClick className="flex min-h-10 cursor-default items-center gap-2.5 rounded-lg px-2.5 outline-none data-highlighted:bg-secondary">
                  <Icon size={16} aria-hidden="true" />
                  <span className="flex-1">{label}</span>
                  <Menu.RadioItemIndicator><Check size={15} aria-hidden="true" /></Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
