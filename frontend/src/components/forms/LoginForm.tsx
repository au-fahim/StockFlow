'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { useAppForm } from '@/hook/form.hook';
import { loginSchema, type LoginValues } from '@/schemas/auth.schema';

const look = {
  store: { form: 'space-y-6', email: 'Email Address', submit: 'Sign In', button: 'btn btn-primary w-full' },
  portal: {
    form: 'mt-7 space-y-5',
    email: 'Email address',
    submit: 'Sign in',
    button: 'w-full rounded-xl bg-[var(--portal-solid)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--portal-solid-hover)] disabled:cursor-wait disabled:opacity-60',
  },
};

interface LoginFormProps {
  theme?: keyof typeof look;
  pending: boolean;
  onSubmit: (values: LoginValues) => void;
  /** Shown between the password and the button. */
  children?: React.ReactNode;
}

export default function LoginForm({ theme = 'store', pending, onSubmit, children }: LoginFormProps) {
  const styles = look[theme];
  const form = useAppForm({
    defaultValues: { email: '', password: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: loginSchema },
    onSubmit: ({ value }) => onSubmit(value),
  });

  return (
    <form.AppForm>
      <form.Form className={styles.form}>
        <form.AppField name="email">{(field) => <field.FormField theme={theme} label={styles.email} type="email" autoComplete="username" />}</form.AppField>
        <form.AppField name="password">{(field) => <field.FormField theme={theme} label="Password" type="password" autoComplete="current-password" />}</form.AppField>
        {children}
        <button type="submit" disabled={pending} className={styles.button}>{pending ? 'Signing in…' : styles.submit}</button>
      </form.Form>
    </form.AppForm>
  );
}
