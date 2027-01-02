'use client';

import { useEffect, useRef, useState } from 'react';
import { History, Plus, X } from 'lucide-react';
import ChatHistory from '@/components/account/ChatHistory';
import ChatMessages from '@/components/account/ChatMessages';
import ChatMessageForm from '@/components/forms/ChatMessageForm';
import { useChat } from '@/hook/assistant.hook';
import { useSession } from '@/hook/auth.hook';
import { notify } from '@/libs/notify';
import { panel } from './ui';

/** Stays on the page while it is closed, so the chat and a half-typed question are still there afterwards. */
export default function ChatPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { status } = useSession();
  const chat = useChat();
  const [showHistory, setShowHistory] = useState(false);
  const section = useRef<HTMLElement>(null);
  const busy = chat.waiting || chat.loading;

  useEffect(() => {
    if (open) section.current?.focus();
  }, [open]);

  const startNew = () => {
    chat.start();
    setShowHistory(false);
  };
  const toggleHistory = () => {
    if (status === 'out' || status === 'left') notify.info('Sign in to keep and reopen your chats.');
    else setShowHistory((shown) => !shown);
  };

  return (
    <section ref={section} tabIndex={-1} aria-label="Shopping assistant" className={`${panel} fixed bottom-4 left-4 z-50 h-[26rem] max-h-[80vh] w-[calc(100vw-2rem)] max-w-sm flex-col gap-3 !p-4 shadow-2xl outline-none print:hidden ${open ? 'flex' : 'hidden'}`}>
      <div className="flex items-center gap-3">
        <h2 className="flex-1 font-display text-xl">Shopping assistant</h2>
        <button type="button" onClick={startNew} disabled={busy} aria-label="New chat" title="New chat"><Plus size={20} /></button>
        <button type="button" onClick={toggleHistory} disabled={busy} aria-label="Previous chats" aria-pressed={showHistory} title="Previous chats"><History size={20} /></button>
        <button type="button" onClick={onClose} aria-label="Close chat"><X size={20} /></button>
      </div>
      {showHistory && (
        <ChatHistory
          disabled={busy}
          onOpen={(id) => chat.open(id, { onSuccess: () => setShowHistory(false) })}
          onDeleted={(id) => { if (id === chat.conversationId) chat.start(); }}
        />
      )}
      <div className={showHistory ? 'hidden' : 'contents'}>
        <ChatMessages lines={chat.lines} waiting={chat.waiting} problem={chat.problem} onRetry={chat.askAgain} />
        <ChatMessageForm disabled={busy} onSend={chat.ask} />
      </div>
    </section>
  );
}
