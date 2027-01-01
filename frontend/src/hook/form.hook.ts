'use client';

import { createFormHook } from '@tanstack/react-form';
import Form from '@/components/shared/Form';
import FormField from '@/components/shared/FormField';
import { fieldContext, formContext } from '@/libs/form-context';

/** TanStack Form with our shared form and field. Inside `form.AppForm` and `form.AppField`. */
export const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { FormField },
  formComponents: { Form },
});
