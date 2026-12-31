import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { CreateGroupDialog } from './CreateGroupDialog';

/** The "+" in the sidebar's Groups heading (F6 Q20). After a create, the new group opens. */
export function NewGroupButton({
  workspaceId,
  meId,
}: {
  readonly workspaceId: string;
  readonly meId: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
        className="rounded-md px-2 text-lg leading-none text-sidebar-ink-muted hover:bg-sidebar-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      >
        <span aria-hidden="true">+</span>
        <span className="sr-only">{t('groups.new')}</span>
      </button>
      <CreateGroupDialog
        workspaceId={workspaceId}
        meId={meId}
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        onCreated={(group) => {
          setOpen(false);
          void navigate(`/w/${workspaceId}/c/${group.id}`);
        }}
      />
    </>
  );
}
