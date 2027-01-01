'use client';

import { createFormHook } from '@tanstack/react-form';
import Form from '@/components/shared/Form';
import FormField from '@/components/shared/FormField';
import FormSelect from '@/components/shared/FormSelect';
import FormTextarea from '@/components/shared/FormTextarea';
import { fieldContext, formContext } from '@/libs/form-context';

/** TanStack Form with our shared form and fields. Inside `form.AppForm` and `form.AppField`. */
export const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { FormField, FormSelect, FormTextarea },
  formComponents: { Form },
});
