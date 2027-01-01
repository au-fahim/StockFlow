'use client';

import ReasonForm from '@/components/forms/ReasonForm';
import { Modal } from '@/components/portal/ui';

interface ReasonDialogProps {
  title: string;
  description?: string;
  busy: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
}

/** Asks for a reason, which several decisions require. */
export default function ReasonDialog({ title, description, busy, onClose, onSubmit }: ReasonDialogProps) {
  return (
    <Modal title={title} description={description} onClose={onClose}>
      <ReasonForm busy={busy} onCancel={onClose} onSubmit={onSubmit} />
    </Modal>
  );
}
