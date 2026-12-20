// src/features/conversations/api/use-mark-read.ts
const selectLastReadSeq = (c: Conversation) => c.lastReadSeq;

/** CHT-11 / TRD 7.7: mark read when the person can see the newest message; one request per burst (E10). */
export function useMarkRead(orgId: string, conversationId: string, readableSeq: Seq | null): void {
  const api = useApiClient();
  const attentive = usePageAttention();
  const selectRead = useCallback(
    (s: ConversationListState) => s.items.find((c) => c.id === conversationId)?.lastReadSeq ?? 0,
    [conversationId],
  );
  const fromList = useQuery({ ...conversationsQuery(api, orgId), select: selectRead }).data ?? 0;
  const fromDetail =
    useQuery({ ...conversationQuery(api, orgId, conversationId), select: selectLastReadSeq })
      .data ?? 0;
  const target = seqToMark({ attentive, readableSeq, knownReadSeq: maxSeq(fromList, fromDetail) });
  const { mutate } = useMarkReadMutation(orgId, conversationId);
  useEffect(() => {
    if (target === null) return;
    const timer = setTimeout(() => {
      mutate(target);
    }, READ_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer); // any change within the second starts it again (E10)
    };
  }, [target, mutate]);
}

import { useQuery } from '@tanstack/react-query';
import { useEffect, useCallback } from 'react';
import { type Conversation, useApiClient } from '@/shared/api';
import { usePageAttention } from '@/shared/ui';
import { maxSeq, type Seq } from '@/shared/lib/seq';
import type { ConversationListState } from '../model/conversation-list';
import { seqToMark, READ_DEBOUNCE_MS } from '../model/read-gate';
import { conversationQuery, conversationsQuery } from './queries';
import { useMarkReadMutation } from './mutations';
