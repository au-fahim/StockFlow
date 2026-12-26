'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, m } from 'framer-motion';
import { X } from 'lucide-react';
import { ease } from '@/lib/motion';

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <m.div
                className="fixed inset-0 z-[70] bg-ink/40 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.2, ease: ease.out } }}
                exit={{ opacity: 0, transition: { duration: 0.15, ease: ease.in } }}
              />
            </Dialog.Overlay>
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 overflow-y-auto">
              <Dialog.Content
                asChild
                forceMount
                {...(description ? {} : { 'aria-describedby': undefined })}
              >
                <m.div
                  className={`w-full ${maxWidth} rounded-2xl bg-surface border border-line shadow-2xl overflow-hidden focus:outline-none`}
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.2, ease: ease.out } }}
                  exit={{ opacity: 0, scale: 0.96, y: 8, transition: { duration: 0.15, ease: ease.in } }}
                >
                  <header className="px-6 py-4 border-b border-line flex items-start justify-between gap-4">
                    <div>
                      <Dialog.Title className="font-display text-xl text-ink">{title}</Dialog.Title>
                      {description ? (
                        <Dialog.Description className="text-sm text-muted mt-0.5">
                          {description}
                        </Dialog.Description>
                      ) : null}
                    </div>
                    <Dialog.Close
                      className="w-9 h-9 -mr-1 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-well transition-colors shrink-0"
                      aria-label="Close modal"
                    >
                      <X size={18} />
                    </Dialog.Close>
                  </header>
                  <div className="px-6 py-5 max-h-[70vh] overflow-y-auto">{children}</div>
                  {footer ? (
                    <footer className="px-6 py-4 border-t border-line bg-well/40 flex items-center justify-end gap-3">
                      {footer}
                    </footer>
                  ) : null}
                </m.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
