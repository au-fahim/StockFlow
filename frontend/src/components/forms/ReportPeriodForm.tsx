'use client';

import { useSelector } from '@tanstack/react-form';
import { useAppForm } from '@/hook/form.hook';
import { reportPeriodSchema } from '@/schemas/report.schema';
import type { ReportPeriod } from '@/types/report.type';

interface ReportPeriodFormProps {
  initial: Required<ReportPeriod>;
  /** Called with each new period that makes sense. There is no button to press. */
  onChange: (period: ReportPeriod) => void;
}

export default function ReportPeriodForm({ initial, onChange }: ReportPeriodFormProps) {
  const form = useAppForm({
    defaultValues: initial,
    validators: { onChange: reportPeriodSchema },
    listeners: {
      onChange: ({ formApi }) => { if (formApi.state.isValid) void formApi.handleSubmit(); },
      // Typing a year changes the date at every digit.
      onChangeDebounceMs: 400,
    },
    onSubmit: ({ value }) => onChange(reportPeriodSchema.parse(value)),
  });
  const { from, to } = useSelector(form.store, (state) => state.values);

  return (
    <form.AppForm>
      <form.Form className="flex flex-wrap gap-2">
        <form.AppField name="from">{(field) => <field.FormField theme="period" label="From" type="date" max={to} />}</form.AppField>
        <form.AppField name="to">{(field) => <field.FormField theme="period" label="To" type="date" min={from} />}</form.AppField>
      </form.Form>
    </form.AppForm>
  );
}
