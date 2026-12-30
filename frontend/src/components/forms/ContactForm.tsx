"use client";

import { site } from '@/libs/site';

const inputClass =
  'w-full px-4 py-3 bg-white border border-line rounded focus:outline-none focus:border-accent shadow-sm';

export default function ContactForm() {
  // There is no contact API, so the message opens in the visitor's own email app.
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = `${form.get('firstName')} ${form.get('lastName')}`;
    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(`Message from ${name}`)}&body=${encodeURIComponent(`${form.get('message')}\n\n${name}\n${form.get('email')}`)}`;
  };

  return (
    <form className="space-y-6" onSubmit={onSubmit}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label htmlFor="firstName" className="block font-medium mb-2">First Name</label>
          <input id="firstName" name="firstName" type="text" autoComplete="given-name" className={inputClass} required />
        </div>
        <div>
          <label htmlFor="lastName" className="block font-medium mb-2">Last Name</label>
          <input id="lastName" name="lastName" type="text" autoComplete="family-name" className={inputClass} required />
        </div>
      </div>
      <div>
        <label htmlFor="email" className="block font-medium mb-2">Email Address</label>
        <input id="email" name="email" type="email" autoComplete="email" className={inputClass} required />
      </div>
      <div>
        <label htmlFor="message" className="block font-medium mb-2">Message</label>
        <textarea id="message" name="message" rows={5} className={inputClass} required></textarea>
      </div>
      <button type="submit" className="btn btn-primary w-full h-14">
        Open in your email app
      </button>
    </form>
  );
}
