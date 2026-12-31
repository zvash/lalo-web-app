import { memo } from 'react';
import type { ParseKeys } from 'i18next';
import { Trans } from 'react-i18next';
import type { SystemEvent } from '@/shared/api';
import { PeopleList, useSentenceName } from '@/features/members';
import { systemSentence } from '../model/system-message';

/**
 * One SYSTEM message as an English sentence (GRP-12, TRD 8.4, F6 Q2). <Trans> fills the catalog template: every
 * name sits in its own <bdi> (`<actor>`, `<person>`, `<name>`, and one per name in `<people>`), so a Persian
 * nickname keeps its own direction and never reorders the English words around it (G2, G3).
 */
export const SystemMessageText = memo(function SystemMessageText({
  workspaceId,
  meId,
  event,
}: {
  readonly workspaceId: string;
  readonly meId: string;
  readonly event: SystemEvent;
}) {
  const s = systemSentence(event, meId);
  // The actor always starts its sentence; the person starts it only when there is no actor.
  const actor = useSentenceName(workspaceId, meId, s.actorId, true);
  const person = useSentenceName(workspaceId, meId, s.personId, s.actorId === null);
  return (
    // The explicit key type keeps TypeScript from expanding every key's values (TS2590, F5 Step 10.1).
    <Trans<ParseKeys>
      i18nKey={`system.${s.key}`}
      values={{ actor: actor.text, person: person.text, name: s.name ?? '' }}
      components={{
        actor: <bdi dir={actor.dir} />,
        person: <bdi dir={person.dir} />,
        name: <bdi dir="auto" />,
        people: <PeopleList workspaceId={workspaceId} meId={meId} ids={s.peopleIds} />,
      }}
    />
  );
});

/** The row: a centred, muted line without an avatar (rows are memo, TRD 8.7). */
export const SystemMessageRow = memo(function SystemMessageRow({
  workspaceId,
  meId,
  event,
}: {
  readonly workspaceId: string;
  readonly meId: string;
  readonly event: SystemEvent;
}) {
  return (
    <p className="px-4 py-1 text-center text-sm text-ink-muted" data-system={event.type}>
      <SystemMessageText workspaceId={workspaceId} meId={meId} event={event} />
    </p>
  );
});
