'use client';

import { useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import ChatPanel from '@/components/account/ChatPanel';
import { useSession } from '@/hook/auth.hook';

export default function AssistantChat() {
  const { me } = useSession();
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  // A guest can go on after signing in, but nobody sees the chat of the person before them.
  const person = me?.userId ?? null;
  const [chat, setChat] = useState({ person, number: 0 });
  if (chat.person !== person) setChat({ person, number: chat.person ? chat.number + 1 : chat.number });

  useEffect(() => {
    if (opened && !open) opener.current?.focus();
  }, [opened, open]);

  return (
    <>
      <button ref={opener} type="button" onClick={() => { setOpened(true); setOpen(true); }} aria-label="Open shopping assistant" className={`${open ? 'hidden' : ''} fixed bottom-5 left-5 z-40 h-13 w-13 rounded-full bg-ink p-3.5 text-surface shadow-lg ring-1 ring-surface/25 print:hidden`}>
        <MessageCircle size={24} />
      </button>
      {opened && <ChatPanel key={chat.number} open={open} onClose={() => setOpen(false)} />}
    </>
  );
}
