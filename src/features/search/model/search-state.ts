import { isCalendarDate, startOfDay } from '@/shared/lib/calendar-date';
import { isUuid } from '@/shared/lib/ids';
import { codePoints } from '@/shared/lib/text';

export type SearchSort = 'relevance' | 'date';

/** The longest `q` that the server accepts, in code points (backend TRD 9.2). */
const MAX_TEXT = 200;

/** Where to search. One value, so "this conversation" and "messages with Ines" can never contradict each other. */
export type SearchPlace =
  | { readonly kind: 'anywhere' }
  | { readonly kind: 'direct'; readonly userId: string }
  | { readonly kind: 'conversation'; readonly conversationId: string };

/** A message search as the address bar holds it (TRD 7.1, 8.1). Dates are calendar days, not instants. */
export interface SearchState {
  readonly text: string;
  readonly from: string | null; // user ID
  readonly place: SearchPlace;
  readonly after: string | null; // this day and later
  readonly before: string | null; // earlier than this day
  readonly sort: SearchSort;
}

export const ANYWHERE: SearchPlace = { kind: 'anywhere' };
export const EMPTY_SEARCH: SearchState = {
  text: '',
  from: null,
  place: ANYWHERE,
  after: null,
  before: null,
  sort: 'relevance',
};

const idOf = (value: string | null) =>
  value !== null && isUuid(value) ? value.toLowerCase() : null;
const dayOf = (value: string | null) => (value !== null && isCalendarDate(value) ? value : null);

/** Anybody can type into the address bar: values that are not valid are ignored, as with ?seq= (F4 Q13). */
export function parseSearch(params: URLSearchParams): SearchState {
  const conversationId = idOf(params.get('conversationId'));
  const partner = idOf(params.get('with'));
  return {
    text: (params.get('q') ?? '').trim(),
    from: idOf(params.get('from')),
    place:
      conversationId !== null
        ? { kind: 'conversation', conversationId }
        : partner !== null
          ? { kind: 'direct', userId: partner }
          : ANYWHERE,
    after: dayOf(params.get('after')),
    before: dayOf(params.get('before')),
    sort: params.get('sort') === 'date' ? 'date' : 'relevance',
  };
}

const placeParams = (place: SearchPlace): Record<string, string> =>
  place.kind === 'direct'
    ? { with: place.userId }
    : place.kind === 'conversation'
      ? { conversationId: place.conversationId }
      : {};

/** The address of a search: only what differs from the empty search, always in the same order. */
export function toUrlParams(state: SearchState): URLSearchParams {
  return new URLSearchParams({
    ...(state.text === '' ? {} : { q: state.text }),
    ...(state.from === null ? {} : { from: state.from }),
    ...placeParams(state.place),
    ...(state.after === null ? {} : { after: state.after }),
    ...(state.before === null ? {} : { before: state.before }),
    ...(state.sort === 'relevance' ? {} : { sort: state.sort }),
  });
}

/** What the API gets (backend TRD 9.2; F8 Q3 for the days). Also the cache key of the search. */
export type SearchQuery = Readonly<{
  q?: string;
  from?: string;
  with?: string;
  conversationId?: string;
  after?: string;
  before?: string;
  sort: SearchSort;
}>;

export function toApiQuery(state: SearchState, timeZone: string): SearchQuery {
  return {
    ...(state.text === '' ? {} : { q: state.text }),
    ...(state.from === null ? {} : { from: state.from }),
    ...placeParams(state.place),
    ...(state.after === null ? {} : { after: startOfDay(state.after, timeZone) }),
    ...(state.before === null ? {} : { before: startOfDay(state.before, timeZone) }),
    sort: state.text === '' ? 'date' : state.sort, // without words there is no best match; the server does the same
  };
}

/** How many filters are set (sender, place, two days): the button on a phone says it while they are hidden. */
export function countFilters(state: SearchState): number {
  const set = [state.from, state.after, state.before].filter((value) => value !== null).length;
  return set + (state.place.kind === 'anywhere' ? 0 : 1);
}

/** Words, a filter, or both: something that the server accepts as a search (backend TRD 9.2). */
export function isSearch(state: SearchState): boolean {
  return state.text !== '' || countFilters(state) > 0;
}

/** Problems to show before a request goes out, in the form of `useFieldErrors()`. */
export function checkSearch(state: SearchState): { field: string; reason: string }[] {
  if (!isSearch(state)) return [{ field: 'q', reason: 'NOT_BLANK' }];
  if (codePoints(state.text) > MAX_TEXT) return [{ field: 'q', reason: 'SIZE' }];
  // A date field accepts the year 26 as "0026-11-01"; the address bar would drop it without a word.
  const badDays = (['after', 'before'] as const).filter(
    (field) => state[field] !== null && !isCalendarDate(state[field]),
  );
  if (badDays.length > 0) return badDays.map((field) => ({ field, reason: 'INVALID_FORMAT' }));
  if (state.after !== null && state.before !== null && state.before <= state.after)
    return [{ field: 'before', reason: 'ORDER' }];
  return [];
}
