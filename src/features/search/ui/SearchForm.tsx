import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type SyntheticEvent } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useConversationChoices, useConversationPlace } from '@/features/conversations';
import { MemberCombobox, MemberName, useLabelString, usePerson } from '@/features/members';
import { queryKeys, type People } from '@/shared/api';
import { ChevronIcon, SelectField, TextField, useFieldErrors } from '@/shared/ui';
import { takeQueryWords } from '../model/query-words';
import {
  ANYWHERE,
  EMPTY_SEARCH,
  checkSearch,
  countFilters,
  toUrlParams,
  type SearchPlace,
  type SearchState,
} from '../model/search-state';

export interface SearchFormProps {
  readonly workspaceId: string;
  readonly meId: string;
  /** The search in the address bar. */
  readonly state: SearchState;
  readonly onSearch: (next: SearchState) => void;
}

const DAYS = ['after', 'before'] as const;

/**
 * Text and filters (SRC-03, SRC-09). The form keeps a draft; nothing is sent until Enter or "Search" (F8 Q8), then
 * the page puts the search into the address bar. Query words such as from:@ines move into the filters at that moment.
 */
export function SearchForm({ workspaceId, meId, state, onSearch }: SearchFormProps) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const { formRef, errors, show } = useFieldErrors();
  const filtersId = useId();
  const [filtersOpen, setFiltersOpen] = useState(false); // phones only: from 640 px the filters always show
  const [draft, setDraft] = useState(state);
  // Back, Forward and links change the address: show that search (K8, adjust state while rendering). A `key`
  // would do the same, but it would throw the text box away together with its focus.
  const address = toUrlParams(state).toString();
  const [shownAddress, setShownAddress] = useState(address);
  if (shownAddress !== address) {
    setShownAddress(address);
    setDraft(state);
  }
  const change = (part: Partial<SearchState>) => {
    setDraft((current) => ({ ...current, ...part }));
  };

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const { elements } = event.currentTarget;
    // A half-typed date has the value '' and says so only in `validity`.
    const badDays = DAYS.filter((name) => {
      const field = elements.namedItem(name);
      return field instanceof HTMLInputElement && field.validity.badInput;
    }).map((field) => ({ field, reason: 'INVALID_FORMAT' }));
    const people = client.getQueryData<People>(queryKeys.people(workspaceId)) ?? {};
    const words = takeQueryWords(
      draft.text,
      (username) =>
        Object.values(people).find((p) => p.status === 'ACTIVE' && p.username === username)
          ?.userId ?? null,
    );
    const next = { ...draft, ...words, sort: state.sort };
    const problems = [...badDays, ...checkSearch(next)];
    // show() moves the focus to the first wrong field: a hidden field cannot take it, so open the filters first.
    if (problems.some((p) => p.field !== 'q'))
      flushSync(() => {
        setFiltersOpen(true);
      });
    show(problems);
    if (problems.length > 0) return;
    setDraft(next); // also when the address stays the same
    onSearch(next);
  }

  return (
    <form
      ref={formRef}
      role="search"
      aria-label={t('search.title')}
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4"
    >
      <TextField
        name="q"
        type="search"
        dir="auto"
        autoComplete="off"
        enterKeyHint="search"
        label={t('search.text')}
        hint={t('search.textHint')}
        error={errors.q && t(errors.q)}
        value={draft.text}
        onChange={(event) => {
          change({ text: event.target.value });
        }}
        // An empty search page starts in this box, not at its heading (TRD 8.8, F8 Q14).
        {...(address === '' ? { 'data-route-focus': 'field' } : {})}
      />
      <button
        type="button"
        aria-expanded={filtersOpen}
        aria-controls={filtersId}
        onClick={() => {
          setFiltersOpen(!filtersOpen);
        }}
        className="flex items-center gap-1 self-start rounded-md font-medium text-accent focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none sm:hidden"
      >
        {t('search.filters', { count: countFilters(draft) })}
        <ChevronIcon open={filtersOpen} />
      </button>
      <div
        id={filtersId}
        className={`${filtersOpen ? 'grid' : 'hidden'} grid-cols-1 gap-4 sm:grid sm:grid-cols-2`}
      >
        <FromFilter
          workspaceId={workspaceId}
          meId={meId}
          userId={draft.from}
          onChange={(from) => {
            change({ from });
          }}
        />
        <PlaceFilter
          workspaceId={workspaceId}
          place={draft.place}
          onChange={(place) => {
            change({ place });
          }}
        />
        {DAYS.map((name) => (
          <TextField
            key={name}
            name={name}
            type="date"
            label={t(`search.${name}`)}
            error={errors[name] && t(errors[name])}
            value={draft[name] ?? ''}
            onChange={(event) => {
              change({ [name]: event.target.value === '' ? null : event.target.value });
            }}
          />
        ))}
      </div>
      <div className="flex gap-3">
        <button
          type="submit"
          className="rounded-md bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          {t('search.submit')}
        </button>
        <button
          type="button"
          onClick={() => {
            show([]);
            setDraft(EMPTY_SEARCH);
            onSearch(EMPTY_SEARCH);
          }}
          className="rounded-md border border-line px-4 py-2 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
        >
          {t('search.clear')}
        </button>
      </div>
    </form>
  );
}

/** "From": member search until a person is chosen, then that person with a button to remove them. */
function FromFilter(props: {
  readonly workspaceId: string;
  readonly meId: string;
  readonly userId: string | null;
  readonly onChange: (userId: string | null) => void;
}) {
  const { t } = useTranslation();
  const { workspaceId, userId, onChange } = props;
  const person = usePerson(workspaceId, userId ?? '');
  const label = useLabelString(person);
  const mine = userId?.toLowerCase() === props.meId.toLowerCase();
  // After a reload the name can be unknown until the first answer brings it.
  const name = mine ? t('people.you') : person === undefined ? t('people.someone') : label;
  // Choosing and removing replace the element that has the focus: move the focus to the new one.
  const input = useRef<HTMLInputElement>(null);
  const remove = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (userId === null ? input : remove).current?.focus();
  }, [userId]);
  const set = (next: string | null) => {
    moveFocus.current = true;
    onChange(next);
  };
  if (userId === null)
    return (
      <MemberCombobox
        workspaceId={workspaceId}
        label={t('search.from')}
        onChoose={set}
        inputRef={input}
      />
    );
  return (
    <div role="group" aria-label={t('search.from')} className="flex flex-col gap-1">
      <span aria-hidden="true" className="font-medium text-ink">
        {t('search.from')}
      </span>
      <span className="flex items-center justify-between gap-2 rounded-md border border-line bg-surface-muted py-1 ps-3 pe-1">
        <span className="min-w-0 truncate py-1">
          {mine || person === undefined ? name : <MemberName person={person} />}
        </span>
        <button
          ref={remove}
          type="button"
          aria-label={t('search.removeFrom', { name })}
          onClick={() => {
            set(null);
          }}
          className="rounded-full px-2 py-1 hover:bg-surface focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
        >
          <span aria-hidden="true">×</span>
        </button>
      </span>
    </div>
  );
}

const valueOf = (place: SearchPlace) =>
  place.kind === 'direct'
    ? `with:${place.userId}`
    : place.kind === 'conversation'
      ? `in:${place.conversationId}`
      : '';

/** "In": one select for both API filters, `with` (a DM partner) and `conversationId` (a group). */
function PlaceFilter(props: {
  readonly workspaceId: string;
  readonly place: SearchPlace;
  readonly onChange: (place: SearchPlace) => void;
}) {
  const { t } = useTranslation();
  const { workspaceId, place } = props;
  const partner = useLabelString(
    usePerson(workspaceId, place.kind === 'direct' ? place.userId : ''),
  );
  const named = useConversationPlace(
    workspaceId,
    place.kind === 'conversation' ? place.conversationId : '',
  );
  const places: { place: SearchPlace; label: string }[] = [
    { place: ANYWHERE, label: t('search.anywhere') },
  ];
  for (const c of useConversationChoices(workspaceId)) {
    if (c.kind === 'GROUP')
      places.push({
        place: { kind: 'conversation', conversationId: c.id },
        label: t('search.groupPlace', { name: c.name }),
      });
    else if (c.otherUserId !== null)
      places.push({
        place: { kind: 'direct', userId: c.otherUserId },
        label: t('search.directPlace', { name: c.name }),
      });
  }
  // The address can name a conversation that the sidebar has not loaded: keep the choice visible.
  if (!places.some((p) => valueOf(p.place) === valueOf(place)))
    places.push({
      place,
      label:
        place.kind === 'direct'
          ? t('search.directPlace', { name: partner })
          : t(named?.kind === 'DIRECT' ? 'search.directPlace' : 'search.groupPlace', {
              name: named?.name ?? '…',
            }),
    });
  return (
    <SelectField
      name="place"
      label={t('search.place')}
      value={valueOf(place)}
      options={places.map((p) => ({ value: valueOf(p.place), label: p.label }))}
      onChange={(event) => {
        const chosen = places.find((p) => valueOf(p.place) === event.target.value);
        if (chosen !== undefined) props.onChange(chosen.place);
      }}
    />
  );
}
