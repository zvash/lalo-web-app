import { describe, expect, it } from 'vitest';
import {
  EMPTY_SEARCH,
  checkSearch,
  countFilters,
  isSearch,
  parseSearch,
  toApiQuery,
  toUrlParams,
  type SearchState,
} from './search-state';

const INES = '00000000-0000-4000-8000-100000000005';
const GROUP = '0193a2c4-0000-7000-8000-00000000c004';
const full: SearchState = {
  text: '"release plan" سلام',
  from: INES,
  place: { kind: 'conversation', conversationId: GROUP },
  after: '2026-11-01',
  before: '2026-12-01',
  sort: 'date',
};

describe('SRC-03: the address bar holds the whole search', () => {
  it.each<[string, SearchState]>([
    ['every filter', full],
    ['a DM partner', { ...full, place: { kind: 'direct', userId: INES }, sort: 'relevance' }],
    ['text only', { ...EMPTY_SEARCH, text: 'a&b=c #1 +2' }],
    ['nothing', EMPTY_SEARCH],
  ])('%s survives the way into the URL and back', (_name, state) => {
    expect(parseSearch(new URLSearchParams(toUrlParams(state).toString()))).toEqual(state);
  });

  it('leaves defaults out and ignores values that are not valid', () => {
    expect(toUrlParams({ ...EMPTY_SEARCH, text: 'plan' }).toString()).toBe('q=plan');
    expect(
      parseSearch(
        new URLSearchParams('q=plan&from=ines&with=1&after=2026-02-30&before=soon&sort=best'),
      ),
    ).toEqual({ ...EMPTY_SEARCH, text: 'plan' });
  });

  it('a conversation wins over a DM partner when a hand-made address has both', () => {
    const state = parseSearch(new URLSearchParams({ with: INES, conversationId: GROUP }));
    expect(state.place).toEqual({ kind: 'conversation', conversationId: GROUP });
  });
});

describe('SRC-03, SRC-05: filters and sort become query parameters', () => {
  it('sends IDs, the days as instants in the profile time zone, and the sort', () => {
    expect(toApiQuery(full, 'Asia/Tehran')).toEqual({
      q: '"release plan" سلام',
      from: INES,
      conversationId: GROUP,
      after: '2026-10-31T20:30:00Z',
      before: '2026-11-30T20:30:00Z',
      sort: 'date',
    });
  });
  it('sends no parameter for a filter that is not set', () => {
    expect(toApiQuery({ ...EMPTY_SEARCH, text: 'plan' }, 'UTC')).toEqual({
      q: 'plan',
      sort: 'relevance',
    });
  });
  it('sends no text and the date order for a search by filters alone', () => {
    const query = toApiQuery({ ...EMPTY_SEARCH, from: INES, sort: 'relevance' }, 'UTC');
    expect(query).toEqual({ from: INES, sort: 'date' });
  });
});

it('SRC-03: counts the filters that are set', () => {
  expect(countFilters(full)).toBe(4);
  expect(countFilters({ ...EMPTY_SEARCH, text: 'plan', sort: 'date' })).toBe(0);
});

it('SRC-03: words or one filter make a search', () => {
  expect(isSearch({ ...EMPTY_SEARCH, sort: 'date' })).toBe(false);
  expect(isSearch({ ...EMPTY_SEARCH, text: 'plan' })).toBe(true);
  expect(isSearch({ ...EMPTY_SEARCH, before: '2026-12-01' })).toBe(true);
});

it('SRC-03: an empty search, a long text and dates in the wrong order are refused before a request', () => {
  expect(checkSearch(EMPTY_SEARCH)).toEqual([{ field: 'q', reason: 'NOT_BLANK' }]);
  expect(checkSearch({ ...full, text: '' })).toEqual([]);
  expect(checkSearch({ ...full, text: '👍'.repeat(200) })).toEqual([]);
  expect(checkSearch({ ...full, text: '👍'.repeat(201) })).toEqual([
    { field: 'q', reason: 'SIZE' },
  ]);
  expect(checkSearch({ ...full, before: '2026-11-01' })).toEqual([
    { field: 'before', reason: 'ORDER' },
  ]);
  expect(checkSearch(full)).toEqual([]);
});

it('SRC-03: a year with two or five digits is refused, not ignored', () => {
  expect(checkSearch({ ...full, after: '0026-11-01', before: '20266-12-01' })).toEqual([
    { field: 'after', reason: 'INVALID_FORMAT' },
    { field: 'before', reason: 'INVALID_FORMAT' },
  ]);
});
