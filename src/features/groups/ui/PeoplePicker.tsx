import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type Ref,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useInfiniteQuery } from '@tanstack/react-query';
import { personOfMember, useApiClient, useSearchPause, type PersonName } from '@/shared/api';
import { Avatar, InlineError } from '@/shared/ui';
import {
  hasVisibleNickname,
  initialSource,
  memberLabel,
  membersQuery,
  MemberName,
  personOfHit,
  useLabelString,
  useMemberSearch,
  usePerson,
} from '@/features/members';
import { filterPeople } from '../model/people-filter';
import { toggleChoice } from '../model/group-rules';

export interface PeoplePickerProps {
  readonly workspaceId: string;
  readonly meId: string;
  readonly label: string;
  readonly hint?: string;
  readonly selected: readonly string[];
  readonly onChange: (ids: readonly string[]) => void;
  readonly max: number;
  /** People who cannot be chosen (already in the group): shown disabled with a note. */
  readonly excluded?: ReadonlySet<string>;
  /** Per-person problems from the server (backend TRD 9.4 indexed errors), shown on their chips. */
  readonly problems?: ReadonlyMap<string, string>;
  readonly error?: string | undefined;
  readonly disabled?: boolean;
  readonly inputRef?: Ref<HTMLInputElement>;
}

const NONE: ReadonlySet<string> = new Set();
const NO_PROBLEMS: ReadonlyMap<string, string> = new Map();
const ACTIVE_ONLY = { status: 'ACTIVE' } as const; // allowed for every role (backend TRD 9.2)

/**
 * A multi-select people picker: the ARIA combobox pattern with a listbox popup (G1, APG). Focus stays in the text
 * box; ↑/↓ move the active option (aria-activedescendant), Enter chooses or unchooses it, Esc closes the list (and
 * does not close the dialog around it), Backspace in an empty box removes the last chosen person. Chosen people show
 * as buttons ("Remove @ines") in a list above the box.
 *
 * F8 Q7: an empty box offers the active member pages ("Load more people" reads the next one). Typed text shows the
 * matches among the loaded people at once, then the answer of member search, which knows the whole organization.
 */
export function PeoplePicker({
  workspaceId,
  meId,
  label,
  hint,
  selected,
  onChange,
  max,
  excluded = NONE,
  problems = NO_PROBLEMS,
  error,
  disabled = false,
  inputRef,
}: PeoplePickerProps) {
  const { t } = useTranslation();
  const api = useApiClient();
  const members = useInfiniteQuery(membersQuery(api, workspaceId, ACTIVE_ONLY));
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (userId: string) => `${id}-option-${userId}`;

  const people = useMemo(
    () => members.data?.pages.flatMap((page) => page.items.map(personOfMember)) ?? [],
    [members.data],
  );
  const search = useMemberSearch(workspaceId, query);
  const paused = useSearchPause() > 0 && search.pending;
  const found = search.members;
  const options = useMemo(() => {
    if (found === undefined)
      return filterPeople(people, query, { meId: meId, visibleNickname: hasVisibleNickname });
    // The server's order is its ranking: keep it.
    const me = meId.toLowerCase();
    return found.map(personOfHit).filter((p) => p.userId.toLowerCase() !== me);
  }, [people, found, query, meId]);
  const full = selected.length >= max;
  const choosable = useCallback(
    (userId: string) => !disabled && !excluded.has(userId) && (!full || selected.includes(userId)),
    [disabled, excluded, full, selected],
  );
  const enabled = options.filter((o) => choosable(o.userId)).map((o) => o.userId);
  const activeId = active !== null && enabled.includes(active) ? active : null;

  // Keep the list in place between pointer down and click on a form button. Hiding
  // it on blur moves the button out from under the pointer in a centred dialog.
  useEffect(() => {
    if (!open) return;
    function closeAfterButtonClick(event: globalThis.MouseEvent) {
      if (event.target instanceof Element && event.target.closest('button')) setOpen(false);
    }
    document.addEventListener('click', closeAfterButtonClick);
    return () => {
      document.removeEventListener('click', closeAfterButtonClick);
    };
  }, [open]);

  const activeOption = open && activeId !== null ? optionId(activeId) : undefined;
  useEffect(() => {
    if (activeOption) document.getElementById(activeOption)?.scrollIntoView({ block: 'nearest' });
  }, [activeOption]);

  const choose = useCallback(
    (userId: string) => {
      if (!choosable(userId)) return;
      onChange(toggleChoice(selected, userId, max));
      setQuery(''); // ready for the next name
      setActive(userId);
    },
    [choosable, selected, max, onChange],
  );
  function move(step: 1 | -1) {
    if (!open) setOpen(true);
    if (enabled.length === 0) return;
    const index = activeId === null ? -1 : enabled.indexOf(activeId);
    const next = index === -1 ? (step === 1 ? 0 : enabled.length - 1) : index + step;
    setActive(enabled[Math.min(enabled.length - 1, Math.max(0, next))] ?? null);
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (disabled) return;
    switch (event.key) {
      case 'Tab':
        setOpen(false);
        return;
      case 'ArrowDown':
        event.preventDefault();
        move(1);
        return;
      case 'ArrowUp':
        event.preventDefault();
        move(-1);
        return;
      case 'Enter':
        if (open && activeId !== null) {
          event.preventDefault(); // choose; do not submit the form
          choose(activeId);
        }
        return;
      case 'Escape':
        if (open || query !== '') {
          // APG: Esc closes the list, then clears the box. The dialog closes only on the next Esc (Dialog, Step 4.1).
          event.preventDefault();
          event.stopPropagation();
          if (open) setOpen(false);
          else setQuery('');
        }
        return;
      case 'Backspace': {
        const last = selected.at(-1);
        if (query === '' && last !== undefined) onChange(selected.slice(0, -1));
        return;
      }
      default:
    }
  }
  // One handler for every option: it reads the person from data-user-id. mousedown, not click: focus stays in the box.
  const onOptionMouseDown = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      event.preventDefault();
      const userId = event.currentTarget.dataset.userId;
      if (userId !== undefined) choose(userId);
    },
    [choose],
  );

  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const statusId = `${id}-status`;
  const describedBy = [
    hint === undefined ? null : hintId,
    error === undefined ? null : errorId,
    statusId,
  ]
    .filter((part) => part !== null)
    .join(' ');
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${id}-input`} className="font-medium text-ink">
        {label}
      </label>
      {selected.length > 0 && (
        <ul aria-label={t('groups.picker.selected')} className="flex flex-wrap gap-2 py-1">
          {selected.map((userId) => (
            <Chip
              key={userId}
              workspaceId={workspaceId}
              userId={userId}
              problem={problems.get(userId) ?? null}
              disabled={disabled}
              onRemove={(removed) => {
                onChange(selected.filter((x) => x !== removed));
              }}
            />
          ))}
        </ul>
      )}
      <input
        id={`${id}-input`}
        ref={inputRef}
        type="text"
        role="combobox"
        dir="auto"
        autoComplete="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={activeOption}
        aria-describedby={describedBy}
        aria-invalid={error === undefined ? undefined : true}
        readOnly={disabled}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onClick={() => {
          if (!disabled) setOpen(true);
        }}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          if (!(event.relatedTarget instanceof HTMLButtonElement)) setOpen(false);
        }}
        className="rounded-md border border-line bg-surface px-3 py-2 text-ink focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none aria-[invalid=true]:border-danger"
      />
      {/* Always in the page (hidden when closed), so aria-controls never points at nothing. */}
      <div
        id={listId}
        role="listbox"
        aria-label={t('groups.picker.options')}
        aria-multiselectable="true"
        hidden={!open}
        className="max-h-60 overflow-y-auto rounded-md border border-line bg-surface py-1"
      >
        {members.isPending ? (
          <p className="px-3 py-2 text-sm text-ink-muted">{t('groups.picker.loading')}</p>
        ) : (members.isError && !members.data && found === undefined) ||
          (options.length === 0 && search.error !== null) ? null : options.length === 0 ? (
          <p className="px-3 py-2 text-sm text-ink-muted">
            {t(
              paused
                ? 'search.paused'
                : search.pending
                  ? 'members.find.searching'
                  : 'groups.picker.noMatches',
            )}
          </p>
        ) : (
          options.map((person) => (
            <PickerOption
              key={person.userId}
              id={optionId(person.userId)}
              workspaceId={workspaceId}
              person={person}
              selected={selected.includes(person.userId)}
              disabled={!choosable(person.userId)}
              inGroup={excluded.has(person.userId)}
              active={person.userId === activeId}
              onMouseDown={onOptionMouseDown}
            />
          ))
        )}
      </div>
      {members.isError && (
        <InlineError
          error={members.error}
          onRetry={() => {
            if (members.isFetchNextPageError) void members.fetchNextPage();
            else void members.refetch();
          }}
        />
      )}
      {search.error !== null && <InlineError error={search.error} onRetry={search.retry} />}
      {members.hasNextPage && !members.isError && !search.active && (
        <button
          type="button"
          disabled={disabled || members.isFetchingNextPage}
          onClick={() => {
            void members.fetchNextPage();
          }}
          className="self-start text-sm text-accent underline"
        >
          {t('groups.picker.loadMore')}
        </button>
      )}
      {hint !== undefined && (
        <p id={hintId} className="text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {error !== undefined && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
      <p id={statusId} aria-live="polite" className="text-sm text-ink-muted">
        {t('groups.picker.selectedCount', { count: selected.length })}
        {full && <> {t('groups.picker.max', { max: max })}</>}
      </p>
    </div>
  );
}

/** One option (memo, TRD 8.7). `tabIndex={-1}`: never in the Tab order; focus stays in the text box (G1). */
const PickerOption = memo(function PickerOption(props: {
  readonly id: string;
  readonly workspaceId: string;
  readonly person: PersonName;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly inGroup: boolean;
  readonly active: boolean;
  readonly onMouseDown: (event: MouseEvent<HTMLDivElement>) => void;
}) {
  const { t } = useTranslation();
  const person = usePerson(props.workspaceId, props.person.userId, props.person) ?? props.person;
  return (
    <div
      id={props.id}
      role="option"
      tabIndex={-1}
      aria-selected={props.selected}
      aria-disabled={props.disabled}
      data-user-id={props.person.userId}
      data-active={props.active ? '' : undefined}
      onMouseDown={props.onMouseDown}
      className="flex cursor-pointer items-center gap-2 px-3 py-1.5 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-selected:font-semibold data-[active]:bg-accent-soft"
    >
      <Avatar id={props.person.userId} name={initialSource(memberLabel(person))} />
      <span className="min-w-0 flex-1 truncate">
        <MemberName person={person} />
      </span>
      {props.inGroup && <span className="text-xs text-ink-muted">{t('groups.inGroup')}</span>}
      {props.selected && (
        <span aria-hidden="true" className="text-accent">
          ✓
        </span>
      )}
    </div>
  );
});

function Chip(props: {
  readonly workspaceId: string;
  readonly userId: string;
  readonly problem: string | null;
  readonly disabled: boolean;
  readonly onRemove: (userId: string) => void;
}) {
  const { t } = useTranslation();
  const person = usePerson(props.workspaceId, props.userId);
  const name = useLabelString(person);
  return (
    <li
      data-problem={props.problem ?? undefined}
      className="flex items-center gap-1 rounded-full border border-line bg-surface-muted ps-3 pe-1 text-sm data-[problem]:border-danger"
    >
      {person === undefined ? name : <MemberName person={person} />}
      {props.problem !== null && (
        <span className="text-xs text-danger">
          {props.problem === 'REMOVED_BY_CREATOR'
            ? t('groups.personRemovedByCreator')
            : t('groups.personNotActive')}
        </span>
      )}
      <button
        type="button"
        disabled={props.disabled}
        aria-label={t('groups.picker.removeChip', { name })}
        onClick={() => {
          props.onRemove(props.userId);
        }}
        className="rounded-full px-2 hover:bg-surface focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      >
        <span aria-hidden="true">×</span>
      </button>
    </li>
  );
}
