'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { Toaster } from 'sonner';
import { clearProblems } from '@/libs/notify';

const card = 'flex w-full items-start gap-3 rounded-2xl border bg-popover p-4 text-sm text-popover-foreground shadow-[0_16px_40px_-12px_rgb(0_0_0/0.35)] sm:w-[380px]';

export default function Notifications() {
  const pathname = usePathname();
  // A message raised by the step that changed the page is still worth reading.
  useEffect(() => clearProblems(1500), [pathname]);
  return (
    <Toaster
      position="bottom-right"
      offset={20}
      mobileOffset={16}
      gap={10}
      visibleToasts={3}
      closeButton
      containerAriaLabel="Messages"
      icons={{
        success: <CircleCheck size={18} className="text-success" aria-hidden="true" />,
        info: <Info size={18} className="text-primary" aria-hidden="true" />,
        warning: <TriangleAlert size={18} className="text-amber-700" aria-hidden="true" />,
        error: <CircleAlert size={18} className="text-destructive" aria-hidden="true" />,
        close: <X size={15} aria-hidden="true" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          // Not `default`, which would also wrap the custom bag toast.
          success: card,
          info: card,
          warning: card,
          error: card,
          icon: 'mt-px shrink-0',
          content: 'min-w-0 flex-1',
          title: 'break-words font-medium leading-5',
          closeButton: 'order-last -m-3 shrink-0 rounded-lg p-3.5 text-muted-foreground transition-colors hover:text-foreground',
        },
      }}
    />
  );
}
