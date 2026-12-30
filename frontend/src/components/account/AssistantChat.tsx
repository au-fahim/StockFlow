'use client';

import { useState } from 'react';
import { History, MessageCircle, Plus, Trash2, X } from 'lucide-react';
import { api, ApiError, errorMessage } from '@/libs/api';
import { field, panel } from './ui';

interface Conversation {
  id: string;
  createdAt: string;
}
interface Line {
  mine: boolean;
  text: string;
}

export default function AssistantChat() {
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<Line[]>([]);
  const [history, setHistory] = useState<Conversation[] | null>(null);
  const [notice, setNotice] = useState('');

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setNotice('');
    try {
      await action();
    } catch (problem) {
      setNotice(problem instanceof ApiError && problem.status === 401 ? 'Sign in to keep and reopen your chats.' : errorMessage(problem));
    } finally {
      setBusy(false);
    }
  };
  const startNew = () => {
    setConversationId(null);
    setLog([]);
    setHistory(null);
    setNotice('');
  };
  const showHistory = () => void run(async () => setHistory(await api<Conversation[]>('/ai/conversations')));
  const resume = (id: string) => void run(async () => {
    const conversation = await api<{ messages: { role: string; content: string }[] }>(`/ai/conversations/${id}`);
    setLog(conversation.messages.filter((message) => message.role === 'user' || message.role === 'assistant').map((message) => ({ mine: message.role === 'user', text: message.content })));
    setConversationId(id);
    setHistory(null);
  });
  const remove = (id: string) => void run(async () => {
    await api(`/ai/conversations/${id}`, 'DELETE');
    if (id === conversationId) {
      setConversationId(null);
      setLog([]);
    }
    setHistory((items) => items?.filter((item) => item.id !== id) ?? null);
  });
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const message = text.trim();
    if (!message || busy) return;
    setText('');
    setBusy(true);
    setLog((lines) => [...lines, { mine: true, text: message }]);
    try {
      const path = conversationId ? `/ai/conversations/${conversationId}/messages` : '/ai/customer-assistant';
      const result = await api<{ conversationId: string | null; reply: string }>(path, 'POST', { message });
      setConversationId(result.conversationId);
      setLog((lines) => [...lines, { mine: false, text: result.reply }]);
    } catch (problem) {
      setLog((lines) => [...lines, { mine: false, text: errorMessage(problem) }]);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label="Open shopping assistant" className="fixed bottom-5 left-5 z-40 h-13 w-13 rounded-full bg-ink p-3.5 text-white shadow-lg print:hidden">
        <MessageCircle size={24} />
      </button>
    );
  }
  return (
    <section aria-label="Shopping assistant" className={`${panel} fixed bottom-4 left-4 z-50 flex h-[26rem] max-h-[80vh] w-[calc(100vw-2rem)] max-w-sm flex-col gap-3 !p-4 shadow-2xl`}>
      <div className="flex items-center gap-3">
        <h2 className="flex-1 font-display text-xl">Shopping assistant</h2>
        <button type="button" onClick={startNew} disabled={busy} aria-label="New chat" title="New chat"><Plus size={20} /></button>
        <button type="button" onClick={history ? () => setHistory(null) : showHistory} disabled={busy} aria-label="Previous chats" aria-pressed={Boolean(history)} title="Previous chats"><History size={20} /></button>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close chat"><X size={20} /></button>
      </div>
      {notice && <p role="alert" className="text-sm text-muted">{notice}</p>}
      {history ? (
        <ul className="flex-1 overflow-auto text-sm">
          {history.length === 0 && <li className="text-muted">No previous chats.</li>}
          {history.map((item) => (
            <li key={item.id} className="flex items-center gap-2 border-b border-line py-2">
              <button type="button" disabled={busy} onClick={() => resume(item.id)} className="flex-1 text-left hover:underline">Chat from {new Date(item.createdAt).toLocaleString()}</button>
              <button type="button" disabled={busy} onClick={() => remove(item.id)} aria-label="Close this chat"><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <div className="flex-1 space-y-2 overflow-auto text-sm" aria-live="polite">
            {log.length === 0 && <p className="text-muted">Ask about a product price, stock, returns or your order.</p>}
            {log.map((line, index) => (
              // The log only grows, so the position is a stable key.
              <p key={index} className={`whitespace-pre-line rounded-2xl px-3 py-2 ${line.mine ? 'ml-8 bg-ink text-white' : 'mr-8 bg-well'}`}>{line.text}</p>
            ))}
            {busy && <p className="text-muted">Typing…</p>}
          </div>
          <form onSubmit={(event) => void submit(event)} className="flex gap-2">
            <input className={field} value={text} onChange={(event) => setText(event.target.value)} maxLength={500} aria-label="Message" placeholder="Type a question" />
            <button type="submit" className="btn btn-primary" disabled={busy}>Send</button>
          </form>
        </>
      )}
    </section>
  );
}
