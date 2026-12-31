import { useCallback, useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { Conversation } from '@/shared/api';
import { Dialog } from '@/shared/ui';
import { GroupMembers } from './GroupMembers';
import { AddPeopleDialog } from './AddPeopleDialog';
import { RenameGroupDialog } from './RenameGroupDialog';
import { RemoveFromGroupDialog } from './RemoveFromGroupDialog';
import { LeaveGroupDialog } from './LeaveGroupDialog';

type Open =
  | { readonly kind: 'details' }
  | { readonly kind: 'add' }
  | { readonly kind: 'rename' }
  | { readonly kind: 'leave' }
  | { readonly kind: 'remove'; readonly userId: string };

/**
 * The group header's button and the group details (GRP-15, Q13: a modal dialog at every width, like Slack's channel
 * details). The details list the members with the creator badge and offer: Add people (everyone), Change name and
 * Remove (creator), Leave group (everyone). Each action opens its own dialog as a SIBLING of the details dialog, never
 * inside it, so the two dialogs' Tab handling never mix (G9).
 */
export function GroupDetails({
  workspaceId,
  meId,
  conversation,
  onLeft,
  fallbackFocus,
}: {
  readonly workspaceId: string;
  readonly meId: string;
  readonly conversation: Conversation;
  /** The page's conversation exit with "You left <group>." (TRD 7.9). */
  readonly onLeft: () => void;
  readonly fallbackFocus: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<Open | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const id = conversation.id;
  const name = conversation.name ?? '';
  const isCreator = conversation.creatorId?.toLowerCase() === meId.toLowerCase();
  const count = conversation.memberCount;
  const close = () => {
    setOpen(null);
  };
  const back = () => {
    setOpen({ kind: 'details' }); // a sub-dialog returns to the details
  };
  const onRemove = useCallback((userId: string) => {
    setOpen({ kind: 'remove', userId });
  }, []);
  return (
    <>
      <button
        ref={opener}
        type="button"
        aria-haspopup="dialog"
        aria-label={t('groups.details', { count })}
        onClick={() => {
          setOpen({ kind: 'details' });
        }}
        className="shrink-0 rounded-md border border-line px-3 py-1 text-sm hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      >
        {t('groups.memberCount', { count })}
      </button>
      <Dialog
        open={open?.kind === 'details'}
        onClose={close}
        title={<bdi dir="auto">{name}</bdi>}
        fallbackFocus={fallbackFocus}
      >
        <GroupMembers
          workspaceId={workspaceId}
          conversationId={id}
          meId={meId}
          canRemove={isCreator}
          onRemove={onRemove}
        />
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => {
              setOpen({ kind: 'add' });
            }}
            className="rounded-md bg-accent px-3 py-1.5 text-on-accent"
          >
            {t('groups.add')}
          </button>
          {isCreator && (
            <button
              type="button"
              onClick={() => {
                setOpen({ kind: 'rename' });
              }}
              className="rounded-md border border-line px-3 py-1.5"
            >
              {t('groups.rename')}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setOpen({ kind: 'leave' });
            }}
            className="rounded-md border border-danger px-3 py-1.5 text-danger"
          >
            {t('groups.leave')}
          </button>
          <button type="button" onClick={close} className="rounded-md px-3 py-1.5">
            {t('groups.close')}
          </button>
        </div>
      </Dialog>
      <AddPeopleDialog
        workspaceId={workspaceId}
        conversationId={id}
        groupName={name}
        meId={meId}
        open={open?.kind === 'add'}
        onClose={back}
      />
      <RenameGroupDialog
        workspaceId={workspaceId}
        conversationId={id}
        currentName={name}
        open={open?.kind === 'rename'}
        onClose={back}
      />
      {open?.kind === 'remove' && (
        <RemoveFromGroupDialog
          workspaceId={workspaceId}
          conversationId={id}
          userId={open.userId}
          open
          onClose={back}
          fallbackFocus={opener}
        />
      )}
      <LeaveGroupDialog
        workspaceId={workspaceId}
        conversationId={id}
        groupName={name}
        isCreator={isCreator}
        memberCount={count}
        open={open?.kind === 'leave'}
        onClose={back}
        onLeft={() => {
          setOpen(null);
          onLeft();
        }}
        fallbackFocus={opener}
      />
    </>
  );
}
