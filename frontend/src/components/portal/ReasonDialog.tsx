'use client';

import ReasonForm, { type ReasonFormProps } from '@/components/forms/ReasonForm';
import { Modal } from '@/components/portal/ui';

type ReasonDialogProps = Omit<React.ComponentProps<typeof Modal>, 'children'> & Omit<ReasonFormProps, 'onCancel'>;

/** Asks for a reason, which several decisions require. */
export default function ReasonDialog({ title, description, size, keepOpen, onClose, ...form }: ReasonDialogProps) {
  return (
    <Modal title={title} description={description} size={size} keepOpen={keepOpen} onClose={onClose}>
      <ReasonForm {...form} onCancel={onClose} />
    </Modal>
  );
}
