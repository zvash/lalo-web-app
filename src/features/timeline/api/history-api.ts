// src/features/timeline/api/history-api.ts
export interface Bounds {
  readonly beforeSeq?: Seq;
  readonly afterSeq?: Seq;
  readonly limit?: number;
}

/** GET …/messages (backend TRD 9.2). Every page carries the names of its senders (D3). */
export async function fetchHistory(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  bounds: Bounds,
  signal?: AbortSignal,
): Promise<MessagePage> {
  const page = checkPage(
    await unwrapModel<MessagePage>(
      api.GET('/v1/orgs/{orgId}/conversations/{id}/messages', {
        params: {
          path: { orgId, id: conversationId },
          query: {
            limit: bounds.limit ?? PAGE_SIZE,
            ...(bounds.beforeSeq === undefined ? {} : { beforeSeq: bounds.beforeSeq }),
            ...(bounds.afterSeq === undefined ? {} : { afterSeq: bounds.afterSeq }),
          },
        },
        signal,
      }),
    ),
  );
  if (!signal?.aborted) writePeople(client, orgId, page.people.map(personName));
  return page;
}

import type { Seq } from '@/shared/lib/seq';
import type { QueryClient } from '@tanstack/react-query';
import {
  type LaloApiClient,
  type MessagePage,
  checkPage,
  unwrapModel,
  personName,
  writePeople,
} from '@/shared/api';
import { PAGE_SIZE } from '../model/timeline-window';
