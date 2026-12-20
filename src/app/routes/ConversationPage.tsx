// src/app/routes/ConversationPage.tsx (PR 06 version; PR 08 adds the timeline, PR 09 the composer, PR 11 the read)
export function ConversationPage() {
  const { orgId = '', conversationId = '' } = useParams();
  if (!isUuid(conversationId)) return <NotFoundPage />; // no request for /c/not-an-id
  const id = conversationId.toLowerCase(); // TRD 7.10: IDs compare as lowercase strings
  // key: another conversation starts with fresh UI state (marker, dialogs, scroll target)
  return <ConversationView key={id} orgId={orgId} conversationId={id} />;
}

// src/app/routes/ConversationPage.tsx — ConversationView (PR 08 version)
function ConversationView({
  orgId,
  conversationId,
}: {
  readonly orgId: string;
  readonly conversationId: string;
}) {
  const { t } = useTranslation();
  const api = useApiClient();
  const me = useQuery(meQuery(api)).data; // loaded by SignedInGate
  const detail = useQuery(conversationQuery(api, orgId, conversationId));
  const heading = useRef<HTMLHeadingElement>(null);
  const [params, setParams] = useSearchParams();
  const jumpSeq = parseSeqParam(params.get('seq'));
  const onLatest = useCallback(() => {
    setParams({}, { replace: true }); // Q13: "Jump to latest" removes ?seq=
  }, [setParams]);

  // Q12: freeze my read position of the moment the conversation opened (adjust state while rendering).
  const [unreadAfterSeq, setUnreadAfterSeq] = useState<Seq | null | undefined>(undefined);
  if (unreadAfterSeq === undefined && detail.data !== undefined)
    setUnreadAfterSeq(detail.data.unreadCount > 0 ? detail.data.lastReadSeq : null);

  const peer = usePerson(
    orgId,
    detail.data?.otherUserId ?? '',
    detail.data?.otherUser ? personName(detail.data.otherUser) : undefined,
  );
  const name = useLabelString(peer);
  const [readable, setReadable] = useState<Seq | null>(null);
  useMarkRead(orgId, conversationId, readable);
  // src/app/routes/ConversationPage.tsx — ConversationView additions
  const queryClient = useQueryClient();
  const isDirect = detail.data?.kind === 'DIRECT';
  const peerLeft = isDirect && peer !== undefined && peer.status !== 'ACTIVE'; // Q10
  const { send, retry, discard } = useSendMessage(
    orgId,
    conversationId,
    me?.userId ?? '',
    detail.data?.otherUserId ?? null,
  );
  const { mutate: runHistory } = useHistory(orgId, conversationId);
  const onSend = useCallback(
    (text: string) => {
      // Q6: a send while the window is away from the live end first returns to the newest messages.
      if (
        queryClient.getQueryData<TimelineWindow>(queryKeys.timeline(orgId, conversationId))
          ?.hasNewer
      ) {
        runHistory({ kind: 'latest' });
        onLatest();
      }
      setUnreadAfterSeq(null); // Q12: my reply ends the "New messages" marker
      send(text);
    },
    [queryClient, orgId, conversationId, runHistory, onLatest, send],
  );
  const onSendAction = useCallback(
    (action: 'retry' | 'discard', key: string) => {
      if (action === 'retry') retry(key);
      else discard(key);
    },
    [retry, discard],
  );

  if (me === undefined) return null;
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
      <ConversationTimeline
        orgId={orgId}
        conversationId={conversationId}
        meId={me.userId}
        timeZone={me.timeZone}
        label={t('timeline.label', { name })}
        jumpSeq={jumpSeq}
        unreadAfterSeq={unreadAfterSeq ?? null}
        onLatest={onLatest}
        onReadableChange={setReadable}
        onSendAction={onSendAction}
      />
      {isDirect && (
        <div className="border-t border-line bg-surface p-3">
          <ComposerNote peerLeft={peerLeft} />
          <Composer label={t('composer.label', { name })} onSend={onSend} disabled={peerLeft} />
        </div>
      )}{' '}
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
import { useState, useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { meQuery } from '@/features/profile';
import { usePerson, useLabelString } from '@/features/members';
import { ConversationTimeline, parseSeqParam } from '@/features/timeline';
import { personName } from '@/shared/api';
import type { Seq } from '@/shared/lib/seq';

import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api';
import { type TimelineWindow, useHistory } from '@/features/timeline';
import { Composer, ComposerNote, useSendMessage } from '@/features/composer';

import { useMarkRead } from '@/features/conversations';
