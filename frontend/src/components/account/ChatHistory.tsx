'use client';

import { Trash2 } from 'lucide-react';
import ErrorState from '@/components/shared/ErrorState';
import PageButtons from '@/components/shared/PageButtons';
import { Loading } from '@/components/ui/States';
import { useConversations, useDeleteConversation } from '@/hook/assistant.hook';
import { useExistingPage, usePaging } from '@/hook/paging.hook';
import { confirmAction } from '@/libs/confirm';

interface ChatHistoryProps {
  disabled: boolean;
  onOpen: (conversationId: string) => void;
  onDeleted: (conversationId: string) => void;
}

/** The saved chats of a person who is signed in, newest first. */
export default function ChatHistory({ disabled, onOpen, onDeleted }: ChatHistoryProps) {
  const paging = usePaging();
  const conversations = useConversations(paging.page);
  useExistingPage(conversations, paging);
  const remove = useDeleteConversation();
  const busy = disabled || remove.isPending;

  const confirmDelete = async (id: string, name: string) => {
    if (await confirmAction(`Delete the ${name}? You cannot open it again.`, 'Delete chat', true)) remove.mutate(id, { onSuccess: () => onDeleted(id) });
  };

  if (conversations.isPending) return <Loading label="Loading your chats…" className="flex-1 overflow-auto" />;
  if (!conversations.data) return <ErrorState error={conversations.error} onRetry={() => void conversations.refetch()} className="flex-1 content-start" />;
  if (!conversations.data.data.length) return <p className="flex-1 text-sm text-muted">No previous chats. Ask a question to start one.</p>;
  return (
    <div className="min-h-0 flex-1 overflow-auto text-sm">
      <ul>
        {conversations.data.data.map(({ id, createdAt }) => {
          const time = new Date(createdAt).toLocaleString();
          return (
            <li key={id} className="flex items-center gap-2 border-b border-line py-2">
              <button type="button" disabled={busy} onClick={() => onOpen(id)} className="flex-1 text-left hover:underline">Chat from {time}</button>
              <button type="button" disabled={busy} onClick={() => void confirmDelete(id, `chat from ${time}`)} aria-label={`Delete chat from ${time}`}><Trash2 size={16} /></button>
            </li>
          );
        })}
      </ul>
      <PageButtons label="Pages of your chats" meta={conversations.data.meta} onPage={paging.goTo} />
    </div>
  );
}
