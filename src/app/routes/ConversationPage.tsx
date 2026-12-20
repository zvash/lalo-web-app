// src/app/routes/ConversationPage.tsx (PR 06 version; PR 08 adds the timeline, PR 09 the composer, PR 11 the read)
export function ConversationPage() {
  const { orgId = '', conversationId = '' } = useParams();
  if (!isUuid(conversationId)) return <NotFoundPage />; // no request for /c/not-an-id
  const id = conversationId.toLowerCase(); // TRD 7.10: IDs compare as lowercase strings
  // key: another conversation starts with fresh UI state (marker, dialogs, scroll target)
  return <ConversationView key={id} orgId={orgId} conversationId={id} />;
}

function ConversationView({
  orgId,
  conversationId,
}: {
  readonly orgId: string;
  readonly conversationId: string;
}) {
  const api = useApiClient();
  const heading = useRef<HTMLHeadingElement>(null);
  const detail = useQuery(conversationQuery(api, orgId, conversationId));
  return (
    <>
      <ConversationHeader orgId={orgId} conversation={detail.data} headingRef={heading} />
      {detail.isError && !isConversationGone(detail.error) && (
        <InlineError
          error={detail.error}
          onRetry={() => {
            void detail.refetch();
          }}
        />
      )}
    </>
  );
}

import { useRef } from 'react';
import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { InlineError } from '@/shared/ui';
import { useApiClient, isApiError, ErrorCodes } from '@/shared/api';
import { isUuid } from '@/shared/lib/ids';
import { NotFoundPage } from './NotFoundPage';
import { ConversationHeader, conversationQuery } from '@/features/conversations';
function isConversationGone(error: unknown) {
  return isApiError(error) && error.is(ErrorCodes.CONVERSATION_NOT_FOUND);
}
