import { useState, type SubmitEvent, type RefObject } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { type OrgRole } from '@/shared/api';
import { errorKey } from '@/shared/i18n';
import { notify } from '@/shared/lib/notifications';
import { Dialog, RadioGroupField } from '@/shared/ui';
import { useChangeRoleMutation } from '../api/mutations';
import { useLabelString, usePerson } from './use-person';
export function ChangeRoleDialog(props: {
  readonly workspaceId: string;
  readonly userId: string;
  currentRole?: OrgRole; // never my own row (Q11)
  readonly open: boolean;
  readonly onClose: () => void;
  readonly fallbackFocus: RefObject<HTMLElement | null>;
}) {
  const change = useChangeRoleMutation(props.workspaceId);
  const name = useLabelString(usePerson(props.workspaceId, props.userId));
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      busy={change.isPending}
      fallbackFocus={props.fallbackFocus}
      title={<Trans i18nKey="members.roleTitle" values={{ name }} components={{ name: <bdi /> }} />}
    >
      <RoleForm {...props} change={change} name={name} />
    </Dialog>
  );
}

function RoleForm({
  userId,
  currentRole,
  onClose,
  change,
  name,
}: {
  userId: string;
  currentRole?: OrgRole;
  onClose: () => void;
  change: ReturnType<typeof useChangeRoleMutation>;
  name: string;
}) {
  const { t } = useTranslation();
  const [role, setRole] = useState<OrgRole>(currentRole ?? 'MEMBER');
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (change.isPending) return;
    if (role === currentRole) {
      onClose();
      return;
    }
    change.mutate(
      { userId, role },
      {
        onSuccess: () => {
          notify({
            kind: 'success',
            key: 'members.roleChanged',
            values: { name, role: t(`roles.${role}`) },
          });
          onClose();
        },
      },
    );
  }
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <RadioGroupField<OrgRole>
        disabled={change.isPending || !currentRole}
        legend={t('members.roleLegend')}
        name="role"
        value={role}
        options={(['MEMBER', 'ADMIN', 'OWNER'] as const).map((value) => ({
          value,
          label: t(`roles.${value}`),
          hint: t(`members.roleHint.${value}`),
        }))}
        onChange={(value) => {
          setRole(value);
        }}
      />
      {change.isError && (
        <p role="alert" className="text-danger">
          {t(errorKey(change.error))}
        </p>
      )}{' '}
      {/* LAST_OWNER, FORBIDDEN … */}
      <div className="flex justify-end gap-3">
        <button type="button" disabled={change.isPending} onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          className="rounded bg-accent px-4 py-2 text-on-accent"
          disabled={change.isPending || !currentRole}
        >
          {change.isPending ? t('members.roleSaving') : t('members.roleSave')}
        </button>
      </div>
    </form>
  );
}
