'use client';

import BranchSuspensionForm from '@/components/forms/BranchSuspensionForm';
import { Modal } from '@/components/portal/ui';
import { useSuspendAtBranch } from '@/hook/member.hook';

interface BranchSuspensionDialogProps {
  member: { id: string; name: string };
  branches: { id: string; name: string }[];
  requireEnd: boolean;
  onClose: () => void;
}

/** Suspends a member at one branch. */
export default function BranchSuspensionDialog({ member, branches, requireEnd, onClose }: BranchSuspensionDialogProps) {
  const suspend = useSuspendAtBranch();
  return (
    <Modal title={`Suspend ${member.name} at a branch`} description="Their work at other branches is not affected." onClose={onClose}>
      <BranchSuspensionForm
        branches={branches}
        requireEnd={requireEnd}
        busy={suspend.isPending}
        onCancel={onClose}
        onSubmit={(values) => suspend.mutate({ member, values }, { onSuccess: onClose })}
      />
    </Modal>
  );
}
