import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useOpenDirectMutation } from '@/features/conversations';
import { MemberCombobox } from '@/features/members';

/**
 * The people search in the sidebar (SRC-01, F8 Q6): choosing a person opens the direct message with them (CHT-01).
 * It lives in app/, because members must not import conversations (TRD 6.2).
 */
export function FindPeople({
  workspaceId,
  meId,
}: {
  readonly workspaceId: string;
  readonly meId: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { mutate } = useOpenDirectMutation(workspaceId); // a failure shows a notice (F4)
  const onChoose = useCallback(
    (userId: string) => {
      mutate(userId, { onSuccess: (c) => void navigate(`/w/${workspaceId}/c/${c.id}`) });
    },
    [mutate, navigate, workspaceId],
  );
  return (
    <div className="px-3 pt-3">
      <MemberCombobox
        workspaceId={workspaceId}
        excludeId={meId}
        label={t('members.find.label')}
        hint={t('members.find.hint')}
        onChoose={onChoose}
        tone="sidebar"
      />
    </div>
  );
}
