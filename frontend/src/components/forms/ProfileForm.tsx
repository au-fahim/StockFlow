'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { panel } from '@/components/account/ui';
import { useUpdateProfile } from '@/hook/customer.hook';
import { useAppForm } from '@/hook/form.hook';
import { profileSchema } from '@/schemas/customer.schema';
import type { Profile } from '@/types/customer.type';

export default function ProfileForm({ profile }: { profile: Profile }) {
  const update = useUpdateProfile();
  const form = useAppForm({
    defaultValues: { name: profile.name, phone: profile.phone ?? '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: profileSchema },
    onSubmit: ({ value }) => update.mutate(profileSchema.parse(value)),
  });

  return (
    <form.AppForm>
      <form.Form className={`${panel} space-y-3`}>
        <h2 className="text-xl font-bold">Your details</h2>
        <p className="break-all text-sm text-muted">{profile.email}</p>
        <form.AppField name="name">{(field) => <field.FormField theme="compact" label="Name" autoComplete="name" />}</form.AppField>
        <form.AppField name="phone">{(field) => <field.FormField theme="compact" label="Phone (optional)" type="tel" autoComplete="tel" />}</form.AppField>
        <button type="submit" className="btn btn-primary" disabled={update.isPending}>{update.isPending ? 'Saving…' : 'Save changes'}</button>
      </form.Form>
    </form.AppForm>
  );
}
