'use client';

import { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { api } from '@/libs/api';
import { field, panel } from './ui';

export default function AssistantChat() {
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<{ mine: boolean; text: string }[]>([]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const message = text.trim();
    if (!message || busy) return;
    setText('');
    setBusy(true);
    setLog((l) => [...l, { mine: true, text: message }]);
    try {
      const path = conversationId
        ? `/ai/conversations/${conversationId}/messages`
        : '/ai/customer-assistant';
      const result = await api<{ conversationId: string | null; reply: string }>(path, 'POST', { message });
      setConversationId(result.conversationId);
      setLog((l) => [...l, { mine: false, text: result.reply }]);
    } catch (error) {
      setLog((l) => [...l, { mine: false, text: (error as Error).message }]);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label="Open shopping assistant" className="fixed bottom-5 left-5 z-40 w-13 h-13 p-3.5 rounded-full bg-ink text-white shadow-lg">
        <MessageCircle size={24} />
      </button>
    );
  }
  return (
    <section aria-label="Shopping assistant" className={`${panel} !p-4 fixed bottom-4 left-4 z-50 flex flex-col gap-3 h-[26rem] max-h-[80vh] w-[calc(100vw-2rem)] max-w-sm shadow-2xl`}>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl">Shopping assistant</h2>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close chat">
          <X size={20} />
        </button>
      </div>
      <div className="flex-1 overflow-auto space-y-2 text-sm" aria-live="polite">
        {log.length === 0 && <p className="text-muted">Ask about a product price, stock, returns or your order.</p>}
        {log.map((m, i) => (
          // The log only grows, so the position is a stable key.
          <p key={i} className={`whitespace-pre-line rounded-2xl px-3 py-2 ${m.mine ? 'ml-8 bg-ink text-white' : 'mr-8 bg-well'}`}>
            {m.text}
          </p>
        ))}
        {busy && <p className="text-muted">Typing…</p>}
      </div>
      <form onSubmit={submit} className="flex gap-2">
        <input className={field} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label="Message" placeholder="Type a question" />
        <button type="submit" className="btn btn-primary" disabled={busy}>
          Send
        </button>
      </form>
    </section>
  );
}
