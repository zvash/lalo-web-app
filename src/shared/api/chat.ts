// src/shared/api/chat.ts
import { toSeq, type Seq } from '@/shared/lib/seq';
import type { Conversation, Message, MessagePage, Person } from './models';
import type { PersonName } from './people';

/**
 * Chat responses at the boundary (FE-ADR-010, TRD 7.10). Every sequence number must be a safe integer, or toSeq()
 * throws UnsafeSequenceError: the request fails like a contract error and nothing reaches the cache.
 * The checks return the same object, so they cost nothing for the cache (E1).
 */
export function checkMessage<M extends { readonly seq: number }>(message: M): M {
  toSeq(message.seq);
  return message;
}

export function checkConversation(conversation: Conversation): Conversation {
  toSeq(conversation.lastSeq);
  toSeq(conversation.lastReadSeq);
  toSeq(conversation.unreadCount);
  if (conversation.lastMessage !== null) toSeq(conversation.lastMessage.seq);
  return conversation;
}

export function checkPage(page: MessagePage): MessagePage {
  for (const message of page.items) checkMessage(message);
  return page;
}

export function personName(person: Person): PersonName {
  return {
    userId: person.userId,
    username: person.username,
    nickname: person.nickname,
    status: person.status,
  };
}

/** The changes that F5 events and the edit and delete answers carry (contracts/realtime/schemas). */
export interface MessageEdit {
  readonly id: string;
  readonly seq: Seq;
  readonly version: number;
  readonly text: string;
  readonly editedAt: string;
}
export interface MessageDeletion {
  readonly id: string;
  readonly seq: Seq;
  readonly version: number;
  readonly deletedAt: string;
}
export type MessageChange = MessageEdit | MessageDeletion;

/** A full message (an edit or delete answer) as the change it carries. */
export function changeOf(message: Message): MessageChange {
  const { id, seq, version } = message;
  if (message.deletedAt !== null) return { id, seq, version, deletedAt: message.deletedAt };
  return {
    id,
    seq,
    version,
    text: message.text ?? '',
    editedAt: message.editedAt ?? message.createdAt,
  };
}
