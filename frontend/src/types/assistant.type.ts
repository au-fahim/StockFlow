export interface Conversation {
  id: string;
  createdAt: string;
}

export interface SavedConversation extends Conversation {
  messages: { id: string; role: string; content: string }[];
}

export interface AssistantReply {
  /** Null for a guest, whose chat is not saved. */
  conversationId: string | null;
  reply: string;
}

/** A message on the screen. */
export interface ChatLine {
  mine: boolean;
  text: string;
}
