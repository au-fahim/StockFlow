'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import * as assistantApi from '@/api/assistant.api';
import { notify } from '@/libs/notify';
import { assistantKeys } from '@/libs/query-keys';
import type { ChatLine } from '@/types/assistant.type';

interface Chat {
  conversationId: string | null;
  lines: ChatLine[];
}

const newChat: Chat = { conversationId: null, lines: [] };

export function useConversations() {
  return useQuery({ queryKey: assistantKeys.conversations(), queryFn: assistantApi.getConversations, staleTime: 0 });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: assistantApi.deleteConversation,
    onSuccess: () => notify.success('Chat deleted.'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: assistantKeys.conversations() }),
  });
}

/** The chat on the screen. The server keeps a copy for people who are signed in. */
export function useChat() {
  const [chat, setChat] = useState(newChat);
  const send = useMutation({
    mutationFn: (message: string) => assistantApi.sendMessage(chat.conversationId, message),
    meta: { showsError: true },
    onSuccess: ({ conversationId, reply }) => setChat(({ lines }) => ({ conversationId, lines: [...lines, { mine: false, text: reply }] })),
  });
  const load = useMutation({
    mutationFn: assistantApi.getConversation,
    onSuccess: ({ id, messages }) => {
      send.reset();
      setChat({
        conversationId: id,
        lines: messages.filter(({ role }) => role === 'user' || role === 'assistant').map(({ role, content }) => ({ mine: role === 'user', text: content })),
      });
    },
  });
  const start = () => {
    send.reset();
    setChat(newChat);
  };

  return {
    ...chat,
    waiting: send.isPending,
    loading: load.isPending,
    /** Why the last question has no answer. */
    problem: send.error,
    ask: (message: string) => {
      setChat(({ conversationId, lines }) => ({ conversationId, lines: [...lines, { mine: true, text: message }] }));
      send.mutate(message);
    },
    askAgain: () => { if (send.variables) send.mutate(send.variables); },
    open: load.mutate,
    start,
  };
}
