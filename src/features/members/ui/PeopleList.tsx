import { Fragment, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useSentenceName } from './sentence-name';

/** Show every name up to 4; from 5 on, three names and "N other people" (Q2). */
export const MAX_LISTED_NAMES = 3;
const LIST = new Intl.ListFormat('en', { type: 'conjunction', style: 'long' });

/**
 * "احمد, @ines, and you": every name in its OWN <bdi>, so two right-to-left names never swap places (G3). The
 * separators come from Intl.ListFormat (English, TRD 7.11), never from string concatenation (TRD 8.4).
 * <Trans> passes this element for a `<people></people>` tag; it ignores `children` on purpose.
 */
export function PeopleList({
  workspaceId,
  meId,
  ids,
}: {
  readonly workspaceId: string;
  readonly meId: string;
  readonly ids: readonly string[];
}) {
  const { t } = useTranslation();
  const shown = ids.length <= MAX_LISTED_NAMES + 1 ? ids : ids.slice(0, MAX_LISTED_NAMES);
  const rest = ids.length - shown.length;
  const items: ReactElement[] = shown.map((id) => (
    <ListedName key={id} workspaceId={workspaceId} meId={meId} userId={id} />
  ));
  if (rest > 0) items.push(<Fragment key="rest">{t('people.others', { count: rest })}</Fragment>);
  // Placeholders "0", "1", … go through the formatter; each "element" part is replaced by its React element.
  const parts = LIST.formatToParts(items.map((_, index) => String(index)));
  return (
    <>
      {parts.map((part, index) =>
        part.type === 'element' ? (
          items[Number(part.value)]
        ) : (
          <Fragment key={`literal-${String(index)}`}>{part.value}</Fragment>
        ),
      )}
    </>
  );
}

function ListedName({
  workspaceId,
  meId,
  userId,
}: {
  readonly workspaceId: string;
  readonly meId: string;
  readonly userId: string;
}) {
  const name = useSentenceName(workspaceId, meId, userId, false);
  return <bdi dir={name.dir}>{name.text}</bdi>;
}
