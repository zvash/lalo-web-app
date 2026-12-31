import { useRef, useState, useCallback, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { InlineError } from '@/shared/ui';
import { useApiClient, isApiError, ErrorCodes, personName, queryKeys } from '@/shared/api';
import { isUuid } from '@/shared/lib/ids';
import { NotFoundPage } from './NotFoundPage';
import { ConversationHeader, conversationQuery, useMarkRead } from '@/features/conversations';
import { useTranslation } from 'react-i18next';
import { meQuery } from '@/features/profile';
import { usePerson, useLabelString } from '@/features/members';
import {
  ConversationTimeline,
  findMessage,
  lastOwnMessage,
  parseSeqParam,
  timelineQuery,
  useMessageChange,
  type TimelineWindow,
} from '@/features/timeline';
import type { Seq } from '@/shared/lib/seq';
import {
  ComposerNote,
  MessageComposer,
  useSendMessage,
  type EditedMessage,
} from '@/features/composer';
import { useAuthSession } from '@/features/auth';
import { drafts } from '@/shared/lib/drafts';
import { GroupDetails } from '@/features/groups';
import { useGroupExit } from '../conversation-exit';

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

  // Observe readiness only. ConversationTimeline owns the history request.
  const ready = useQuery({
    ...timelineQuery(api, orgId, conversationId),
    enabled: false,
    select: hasWindow,
  }).data;
  const isDirect = detail.data?.kind === 'DIRECT';
  const isGroup = detail.data?.kind === 'GROUP';
  const groupName = detail.data?.name ?? '';
  const exitGroup = useGroupExit();
  const peerLeft = isDirect && peer !== undefined && peer.status !== 'ACTIVE'; // Q10
  const { send, retry, discard } = useSendMessage(
    orgId,
    conversationId,
    me?.userId ?? '',
    detail.data?.otherUserId ?? null,
  );
  const onSend = useCallback(
    (text: string) => {
      if (jumpSeq !== null) onLatest();
      setUnreadAfterSeq(null); // Q12: my reply ends the "New messages" marker
      send(text);
    },
    [jumpSeq, onLatest, send],
  );
  const onSendAction = useCallback(
    (action: 'retry' | 'discard', key: string) => {
      if (action === 'retry') retry(key);
      else discard(key);
    },
    [retry, discard],
  );

  // F7 (Q2): the composer edits the message. `editing` holds the text of the moment the edit started.
  const queryClient = useQueryClient();
  const { mutate: change } = useMessageChange(orgId, conversationId);
  const [editing, setEditing] = useState<EditedMessage | null>(null);
  const editingId = editing?.messageId ?? null;
  const cachedWindow = useCallback(
    () => queryClient.getQueryData<TimelineWindow>(queryKeys.timeline(orgId, conversationId)),
    [queryClient, orgId, conversationId],
  );
  const onEdit = useCallback(
    (messageId: string) => {
      const text = findMessage(cachedWindow(), messageId)?.text;
      if (typeof text === 'string') setEditing({ messageId, text });
    },
    [cachedWindow],
  );
  const meId = me?.userId ?? '';
  const onEditLast = useCallback(() => {
    const message = lastOwnMessage(cachedWindow(), meId);
    if (message === null) return false;
    onEdit(message.id);
    return true;
  }, [cachedWindow, meId, onEdit]);
  const stopEditing = useCallback(() => {
    setEditing(null);
  }, []);
  const onSaveEdit = useCallback(
    (messageId: string, text: string) => {
      change({ kind: 'edit', messageId, text });
      setEditing(null);
    },
    [change],
  );
  // The message was deleted meanwhile (here or on another device): there is nothing left to edit.
  const editedIsGone = useQuery({
    ...timelineQuery(api, orgId, conversationId),
    enabled: false,
    select: (w) => editingId !== null && (findMessage(w, editingId)?.deletedAt ?? null) !== null,
  }).data;
  if (editing !== null && editedIsGone === true) setEditing(null);

  // TRD 7.2.5: a forced re-sign-in keeps the draft of the open conversation.
  const session = useAuthSession();
  useEffect(() => {
    session.setDraftSource(() => {
      const text = drafts.get(orgId, conversationId);
      return text === '' ? null : { orgId, conversationId, text };
    });
    return () => {
      session.setDraftSource(null);
    };
  }, [session, orgId, conversationId]);

  if (me === undefined) return null;
  return (
    <>
      <ConversationHeader
        workspaceId={orgId}
        conversation={detail.data}
        headingRef={heading}
        actions={
          isGroup && detail.data !== undefined ? (
            <GroupDetails
              workspaceId={orgId}
              meId={me.userId}
              conversation={detail.data}
              fallbackFocus={heading}
              onLeft={() => {
                void exitGroup(orgId, conversationId, 'left'); // rtl-check-ignore: a contract value
              }}
            />
          ) : undefined
        }
      />
      {detail.isError && !isConversationGone(detail.error) && (
        <InlineError
          error={detail.error}
          onRetry={() => {
            void detail.refetch();
          }}
        />
      )}
      <ConversationTimeline
        workspaceId={orgId}
        conversationId={conversationId}
        meId={me.userId}
        timeZone={me.timeZone}
        label={
          isGroup ? t('timeline.groupLabel', { name: groupName }) : t('timeline.label', { name })
        }
        jumpSeq={jumpSeq}
        unreadAfterSeq={unreadAfterSeq ?? null}
        onLatest={onLatest}
        onReadableChange={setReadable}
        onSendAction={onSendAction}
        onEdit={onEdit}
        editingId={editingId}
      />
      {ready && (isDirect || isGroup) && (
        <div className="border-t border-line bg-surface p-3">
          <ComposerNote peerLeft={peerLeft} />
          <MessageComposer
            workspaceId={orgId}
            conversationId={conversationId}
            label={t('composer.label', { name: isGroup ? groupName : name })}
            onSend={onSend}
            disabled={peerLeft}
            editing={editing}
            onSaveEdit={onSaveEdit}
            onCancelEdit={stopEditing}
            onEditLast={onEditLast}
          />
        </div>
      )}
    </>
  );
}

function isConversationGone(error: unknown) {
  return isApiError(error) && error.is(ErrorCodes.CONVERSATION_NOT_FOUND);
}

const hasWindow = () => true;
