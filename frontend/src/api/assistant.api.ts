import { api, apiPage, type Paging } from '@/libs/api';
import type { AssistantReply, Conversation, SavedConversation } from '@/types/assistant.type';
import { toQuery } from '@/utils/query';

const conversations = '/ai/conversations';

/** Without a conversation a new one starts. */
export const sendMessage = (conversationId: string | null, message: string) =>
  api<AssistantReply>(conversationId ? `${conversations}/${conversationId}/messages` : '/ai/customer-assistant', 'POST', { message });

export const getConversations = (paging: Paging) => apiPage<Conversation[]>(`${conversations}?${toQuery(paging)}`);

export const getConversation = (conversationId: string) => api<SavedConversation>(`${conversations}/${conversationId}`);

export const deleteConversation = (conversationId: string) => api(`${conversations}/${conversationId}`, 'DELETE');
