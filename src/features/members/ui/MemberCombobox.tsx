import {
  memo,
  useCallback,
  useId,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type Ref,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchPause, type MemberHit } from '@/shared/api';
import { Avatar, InlineError } from '@/shared/ui';
import { initialSource, memberLabel } from '../model/member-label';
import { personOfHit } from '../model/member-search';
import { MemberName } from './MemberName';
import { useMemberSearch } from './use-member-search';
import { usePerson } from './use-person';

export interface MemberComboboxProps {
  readonly workspaceId: string;
  readonly label: string;
  readonly hint?: string;
  /** Leave this person out, for example me when the choice opens a direct message. */
  readonly excludeId?: string;
  readonly onChoose: (userId: string) => void;
  readonly inputRef?: Ref<HTMLInputElement>;
  /** Colors only: the sidebar is dark. */
  readonly tone?: 'surface' | 'sidebar';
}

const NOBODY: readonly MemberHit[] = [];

/**
 * Find one person (SRC-01): the ARIA combobox pattern of F6 (H1) with member search behind it. Focus stays in the
 * text box; ↑/↓ move the active option, Enter chooses it, Esc closes the list and then clears the text. A separate
 * status region says how many people were found: a listbox may hold only options.
 */
export function MemberCombobox({
  workspaceId,
  label,
  hint,
  excludeId,
  onChoose,
  inputRef,
  tone = 'surface',
}: MemberComboboxProps) {
  const { t } = useTranslation();
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (userId: string) => `${id}-option-${userId}`;
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const search = useMemberSearch(workspaceId, text);
  const paused = useSearchPause() > 0 && search.pending; // only then a search waits and runs by itself

  const me = excludeId?.toLowerCase();
  const people = (search.members ?? NOBODY).filter((m) => m.userId.toLowerCase() !== me);
  const shown = open && search.active;
  const expanded = shown && people.length > 0;
  const activeId = expanded && people.some((m) => m.userId === active) ? active : null;

  const choose = useCallback(
    (userId: string) => {
      setText('');
      setOpen(false);
      setActive(null);
      onChoose(userId);
    },
    [onChoose],
  );
  function move(step: 1 | -1) {
    setOpen(true);
    if (people.length === 0) return;
    const index = people.findIndex((m) => m.userId === activeId);
    const next = index === -1 ? (step === 1 ? 0 : people.length - 1) : index + step;
    setActive(people[Math.min(people.length - 1, Math.max(0, next))]?.userId ?? null);
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return; // the keys belong to the IME (F7 J10)
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        if (event.altKey) return; // Alt+↑/↓ move between conversations (F4 Q21)
        event.preventDefault();
        move(event.key === 'ArrowDown' ? 1 : -1);
        return;
      case 'Enter':
        // Never let Enter in this box submit the form around it.
        event.preventDefault();
        if (activeId !== null) choose(activeId);
        return;
      case 'Escape':
        if (!shown && text === '') return;
        event.preventDefault();
        event.stopPropagation();
        if (shown) setOpen(false);
        else setText('');
        return;
      default:
    }
  }
  // mousedown, not click: preventDefault keeps the focus in the text box, so onBlur does not close the list first.
  const onOptionMouseDown = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      event.preventDefault();
      const { userId } = event.currentTarget.dataset;
      if (userId !== undefined) choose(userId);
    },
    [choose],
  );

  const message = !shown
    ? ''
    : paused
      ? t('search.paused')
      : search.error !== null
        ? '' // InlineError below is an alert
        : search.pending && people.length === 0
          ? t('members.find.searching')
          : people.length === 0
            ? t('members.find.none')
            : t('members.find.found', { count: people.length });
  const sidebar = tone === 'sidebar';
  return (
    <div className="relative flex flex-col gap-1">
      <label
        htmlFor={`${id}-input`}
        className={
          sidebar ? 'text-xs font-semibold text-sidebar-ink-muted' : 'font-medium text-ink'
        }
      >
        {label}
      </label>
      <input
        id={`${id}-input`}
        ref={inputRef}
        type="text"
        role="combobox"
        dir="auto"
        autoComplete="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={activeId === null ? undefined : optionId(activeId)}
        aria-describedby={hint === undefined ? undefined : `${id}-hint`}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setActive(null);
          setOpen(true);
        }}
        onFocus={() => {
          setOpen(true);
        }}
        onBlur={(event) => {
          // "Try again" in the popup takes the focus: keep the popup then.
          if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) setOpen(false);
        }}
        onKeyDown={onKeyDown}
        className="w-full rounded-md border border-line bg-surface px-3 py-2 text-ink focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      />
      {hint !== undefined && (
        <p id={`${id}-hint`} className={sidebar ? 'sr-only' : 'text-sm text-ink-muted'}>
          {hint}
        </p>
      )}
      <p role="status" className="sr-only">
        {message}
      </p>
      <div
        hidden={!shown}
        aria-busy={search.pending}
        className="absolute inset-x-0 top-full z-10 mt-1 max-h-80 overflow-y-auto rounded-md border border-line bg-surface py-1 text-ink shadow-lg"
      >
        {people.length === 0 && message !== '' && (
          <p aria-hidden="true" className="px-3 py-2 text-sm text-ink-muted">
            {message}
          </p>
        )}
        {search.error !== null && !paused && (
          <div className="px-3 py-2 text-sm">
            <InlineError error={search.error} onRetry={search.retry} />
          </div>
        )}
        {/* Always in the page, so aria-controls never points at nothing. */}
        <div id={listId} role="listbox" aria-label={t('members.find.results')} hidden={!expanded}>
          {people.map((member) => (
            <MemberOption
              key={member.userId}
              id={optionId(member.userId)}
              workspaceId={workspaceId}
              member={member}
              active={member.userId === activeId}
              onMouseDown={onOptionMouseDown}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Label (TRD 8.11), then the username when the label is a nickname, then the email when the API sent it (ORG-07). */
const MemberOption = memo(function MemberOption(props: {
  readonly id: string;
  readonly workspaceId: string;
  readonly member: MemberHit;
  readonly active: boolean;
  readonly onMouseDown: (event: MouseEvent<HTMLDivElement>) => void;
}) {
  const { member } = props;
  const own = personOfHit(member);
  const person = usePerson(props.workspaceId, member.userId, own) ?? own;
  const label = memberLabel(person);
  return (
    <div
      id={props.id}
      role="option"
      tabIndex={-1}
      aria-selected={props.active}
      data-user-id={member.userId}
      onMouseDown={props.onMouseDown}
      className="flex cursor-pointer items-center gap-2 px-3 py-1.5 hover:bg-surface-muted aria-selected:bg-accent-soft"
    >
      <Avatar id={member.userId} name={initialSource(label)} />
      <span className="min-w-0 flex-1">
        <span className="block truncate">
          <MemberName person={person} />
        </span>
        <span className="block text-sm wrap-anywhere text-ink-muted">
          {label.kind === 'nickname' && <span dir="ltr">@{person.username}</span>}
          {member.email !== undefined && (
            <>
              {label.kind === 'nickname' && ' · '}
              <span dir="ltr">{member.email}</span>
            </>
          )}
        </span>
      </span>
    </div>
  );
});
