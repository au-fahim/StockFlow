'use client';

import { useRef } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import AddressForm from '@/components/forms/AddressForm';
import type { CustomerAddress } from '@/types/customer.type';

interface AddressDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: (address: CustomerAddress) => void;
  /** Gets the focus back after the dialog closes. */
  opener: React.RefObject<HTMLButtonElement | null>;
}

/** Render this outside the checkout form, because a submit inside it would also reach a form around it. */
export default function AddressDialog({ open, onClose, onSaved, opener }: AddressDialogProps) {
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }} disablePointerDismissal>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[60] bg-black/50 transition-opacity duration-200 ease-out-soft data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:opacity-0" />
        <Dialog.Popup
          ref={popup}
          initialFocus={(openType) => (openType === 'touch' ? popup.current : popup.current?.querySelector('input') ?? popup.current)}
          finalFocus={opener}
          className="fixed left-1/2 top-1/2 z-[60] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-line bg-popover p-5 text-popover-foreground shadow-xl outline-none transition-[opacity,scale] duration-200 ease-out-soft data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-[0.97] data-starting-style:opacity-0 sm:p-7"
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-xl font-semibold">Add new address</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted">We save it to your account and use it for this order.</Dialog.Description>
            </div>
            <Dialog.Close aria-label="Close" className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-well hover:text-ink"><X size={18} aria-hidden="true" /></Dialog.Close>
          </div>
          <AddressForm address={null} onDone={onSaved} onCancel={onClose} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
