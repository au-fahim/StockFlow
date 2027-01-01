'use client';

import { revalidateLogic } from '@tanstack/react-form';
import { useAppForm } from '@/hook/form.hook';
import { chatMessageSchema, MAX_MESSAGE } from '@/schemas/assistant.schema';

export default function ChatMessageForm({ disabled, onSend }: { disabled: boolean; onSend: (message: string) => void }) {
  const form = useAppForm({
    defaultValues: { message: '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: chatMessageSchema },
    onSubmit: ({ value, formApi }) => {
      if (disabled) return;
      onSend(chatMessageSchema.parse(value).message);
      formApi.reset();
    },
  });

  return (
    <form.AppForm>
      <form.Form className="flex items-start gap-2">
        <form.AppField name="message">{(field) => <field.FormField theme="chat" label="Message" maxLength={MAX_MESSAGE} placeholder="Type a question" autoComplete="off" />}</form.AppField>
        <button type="submit" className="btn btn-primary" disabled={disabled}>Send</button>
      </form.Form>
    </form.AppForm>
  );
}
