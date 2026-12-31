'use client';

import type { FormEvent } from 'react';
import { Field, inputClass, Modal, primaryClass, secondaryClass, text, toIso, toLocalInput } from '@/components/portal/ui';
import SearchSelect from '@/components/ui/SearchSelect';

export interface BranchSuspension {
  branchId: string;
  reason: string;
  endsAt?: string;
}

/** Suspends a member at one branch. Managers must set an end time; it is optional for Admins. */
export default function BranchSuspensionDialog({ name, branches, requireEnd, busy, onClose, onSubmit }: { name: string; branches: { id: string; name: string }[]; requireEnd: boolean; busy: boolean; onClose: () => void; onSubmit: (value: BranchSuspension) => void }) {
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const endsAt = toIso(form.get('endsAt'));
    onSubmit({ branchId: text(form, 'branchId'), reason: text(form, 'reason'), ...(endsAt ? { endsAt } : {}) });
  };
  return (
    <Modal title={`Suspend ${name} at a branch`} description="Their work at other branches is not affected." onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Branch"><SearchSelect name="branchId" required defaultValue={branches[0]?.id} className={inputClass} options={branches.map((branch) => ({ value: branch.id, label: branch.name }))} /></Field>
        <Field label={requireEnd ? 'Ends at' : 'Ends at (optional)'}><input name="endsAt" type="datetime-local" required={requireEnd} min={toLocalInput(new Date().toISOString())} className={inputClass} /></Field>
        <Field label="Reason"><textarea name="reason" required maxLength={1000} rows={3} className={inputClass} /></Field>
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={secondaryClass}>Cancel</button><button type="submit" disabled={busy || !branches.length} className={primaryClass}>{busy ? 'Saving…' : 'Suspend at branch'}</button></div>
      </form>
    </Modal>
  );
}
