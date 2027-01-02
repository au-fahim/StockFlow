'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { useAppForm } from '@/hook/form.hook';
import { registerSchema, type RegisterValues } from '@/schemas/auth.schema';

export default function RegisterForm({ pending, onSubmit }: { pending: boolean; onSubmit: (values: RegisterValues) => void }) {
  const form = useAppForm({
    defaultValues: { name: '', email: '', phone: '', password: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: registerSchema },
    onSubmit: ({ value }) => onSubmit(value),
  });

  return (
    <form.AppForm>
      <form.Form className="space-y-6">
        <form.AppField name="name">{(field) => <field.FormField label="Full Name" autoComplete="name" />}</form.AppField>
        <form.AppField name="email">{(field) => <field.FormField label="Email Address" type="email" autoComplete="email" />}</form.AppField>
        <form.AppField name="phone">{(field) => <field.FormField label="Phone (optional)" type="tel" autoComplete="tel" />}</form.AppField>
        <form.AppField name="password">{(field) => <field.FormField label="Password" type="password" autoComplete="new-password" />}</form.AppField>
        <button type="submit" className="btn btn-primary w-full" disabled={pending}>{pending ? 'Sending code…' : 'Continue'}</button>
      </form.Form>
    </form.AppForm>
  );
}
