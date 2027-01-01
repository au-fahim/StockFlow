'use client';

import ReasonForm from '@/components/forms/ReasonForm';
import { Modal } from '@/components/portal/ui';

interface ReasonDialogProps extends Omit<React.ComponentProps<typeof Modal>, 'children'> {
  /** Says what happens, such as "Reject transfer". */
  action?: string;
  busy: boolean;
  onSubmit: (reason: string) => void;
}

/** Asks for a reason, which several decisions require. */
export default function ReasonDialog({ action, busy, onSubmit, ...modal }: ReasonDialogProps) {
  return (
    <Modal {...modal}>
      <ReasonForm action={action} busy={busy} onCancel={modal.onClose} onSubmit={onSubmit} />
    </Modal>
  );
}
