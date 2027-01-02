'use client';

import type { BusinessMember } from '@/types/member.type';
import type { StorefrontFormApi } from './StorefrontForm';

const note = 'mt-5 rounded-xl border p-4 text-sm text-[var(--portal-muted)]';

/** Which Managers may edit the storefront. Pass null for `managers` when the person may not change it. */
export default function ManagerAccess({ form, managers }: { form: StorefrontFormApi; managers: BusinessMember[] | null }) {
  return (
    <section className="max-w-2xl">
      <h2 className="text-lg font-semibold">Storefront access</h2>
      <p className="mt-1 text-sm text-[var(--portal-muted)]">Admin access is always enabled. Selected active managers can edit store identity, banners, promotions, and product groups.</p>
      {managers === null && <p className={note}>Only an Admin can change manager access.</p>}
      {managers?.length === 0 && <p className={note}>Create an active manager account before granting storefront access.</p>}
      {managers && managers.length > 0 && (
        <form.Field name="managerMemberIds">
          {(field) => (
            <div className="mt-5 divide-y rounded-xl border">
              {managers.map(({ id, user }) => {
                const allowed = field.state.value.includes(id);
                return (
                  <label key={id} className="flex items-center gap-3 p-4 text-sm">
                    <input type="checkbox" checked={allowed} onChange={() => field.handleChange(allowed ? field.state.value.filter((item) => item !== id) : [...field.state.value, id])} className="size-4 accent-[var(--portal-green)]" />
                    <span><span className="block font-semibold">{user.name}</span><span className="text-xs text-[var(--portal-muted)]">{user.email}</span></span>
                    <span className="ml-auto text-xs text-[var(--portal-muted)]">{allowed ? 'Can manage storefront' : 'No access'}</span>
                  </label>
                );
              })}
            </div>
          )}
        </form.Field>
      )}
    </section>
  );
}
