'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertDialog } from '@base-ui/react/alert-dialog';
import { onConfirmRequest, type ConfirmRequest } from '@/libs/confirm';

const button = 'inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold transition-[background-color,scale] duration-150 ease-out-soft active:scale-[0.97]';

export default function ConfirmDialog() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const [open, setOpen] = useState(false);
  const pending = useRef<ConfirmRequest | null>(null);

  const settle = (confirmed: boolean) => {
    pending.current?.answer(confirmed);
    pending.current = null;
    setOpen(false);
  };

  useEffect(() => {
    onConfirmRequest((next) => {
      pending.current?.answer(false);
      pending.current = next;
      setRequest(next);
      setOpen(true);
    });
    return () => {
      onConfirmRequest(null);
      pending.current?.answer(false);
      pending.current = null;
    };
  }, []);

  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => { if (!next) settle(false); }}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-[70] bg-black/50 transition-opacity duration-200 ease-out-soft data-ending-style:duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <AlertDialog.Popup className="fixed left-1/2 top-1/2 z-[70] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-popover p-6 text-popover-foreground shadow-xl transition-[opacity,scale] duration-200 ease-out-soft data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
          <AlertDialog.Title className="text-lg font-semibold">Please confirm</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 break-words text-sm leading-6 text-muted-foreground">{request?.question}</AlertDialog.Description>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <AlertDialog.Close className={`${button} border hover:bg-secondary`}>Go back</AlertDialog.Close>
            <button type="button" onClick={() => settle(true)} className={`${button} ${request?.danger ? 'bg-destructive text-destructive-foreground' : 'bg-foreground text-background'}`}>{request?.action}</button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
