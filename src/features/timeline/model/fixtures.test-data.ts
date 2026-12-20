import type { Message } from '@/shared/api';
export const message = (seq: number): Message => ({
  id: String(seq),
  senderId: 'u',
  kind: 'USER',
  text: 'test',
  version: 1,
  createdAt: '2026-01-01T00:00:00Z',
  editedAt: null,
  deletedAt: null,
  clientMessageId: null,
  system: null,
  seq,
});
export const page = (...ids: number[]) => ({ items: ids.map(message), people: [], hasMore: false });
