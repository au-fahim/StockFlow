'use client';

import { useRef, type FormEvent } from 'react';
import { useFormContext } from '@/libs/form-context';

/** The schema does the checking, so the browser's own messages are off. Focuses the first wrong field. */
export default function Form({ className, children }: { className?: string; children: React.ReactNode }) {
  const form = useFormContext();
  const element = useRef<HTMLFormElement>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (form.state.isSubmitting) return;
    await form.handleSubmit();
    element.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  };

  return <form ref={element} noValidate className={className} onSubmit={(event) => void submit(event)}>{children}</form>;
}
