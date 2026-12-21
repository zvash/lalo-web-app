import type { TimelineMessageRow, TimelineRow } from '@/features/timeline';

/**
 * Deterministic sample data for the design preview (/dev/preview) and the end-to-end
 * tests. It mixes English, Persian, code blocks, links and long text on purpose: the
 * timeline must handle all of them (TRD 8.4, 8.6). Never use real personal data here.
 */
export const SAMPLE_ME = { id: 'u-mehmet', name: 'Mehmet' } as const;

const PEOPLE = [
  SAMPLE_ME,
  { id: 'u-ines', name: 'Ines' },
  { id: 'u-sara', name: 'Sara' },
  { id: 'u-olivia', name: 'Olivia' },
  { id: 'u-nasrin', name: 'نسرین' },
] as const;

export const SAMPLE_TEXTS = [
  'Welcome to the team!',
  'Kick-off at 10:00. Please bring the release checklist.',
  'سلام! جلسه‌ی فردا ساعت ۱۰ صبح است.',
  'لطفاً فایل `release-plan.md` را بررسی کن و نظرت را بگو.',
  'The Persian word for team is «تیم».',
  'من با API نسخه‌ی v1 کار می‌کنم و همه چیز درست است.',
  'Can you check the logs? The steps are at https://lalo.example/docs/runbook',
  '**Deploy done.** _No_ errors in the last hour. ~~Rollback plan~~ not needed.',
  'Here is the query:\n```\nSELECT id, seq\nFROM chat.message\nWHERE conversation_id = $1; -- پیام‌ها\n```',
  'خط اول به فارسی\nSecond line in English\nخط سوم',
  'This is a long message to test row heights. The virtual list must measure the real height of every row, so that messages never overlap. When older messages are added at the top, the message that the reader looks at must not move. We repeat this sentence so that the text wraps over several lines on a phone and on a wide screen.',
  'این یک پیام بلند برای آزمایش ارتفاع ردیف‌ها است. فهرست مجازی باید ارتفاع واقعی هر پیام را اندازه بگیرد تا پیام‌ها روی هم نیفتند. وقتی پیام‌های قدیمی‌تر بالای فهرست اضافه می‌شوند، جای خواندن کاربر نباید جابه‌جا شود.',
  'Thanks! 🙏 👍',
  'OK',
  'This HTML must show as text: <b>Sara</b> <script>alert(1)</script>',
] as const;

/** Small, fast, seeded random generator (mulberry32), so the data is the same every run. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function sampleTimelineRows(
  count: number,
  formatDay: (iso: string) => string,
  seed = 42,
): TimelineRow[] {
  const random = seededRandom(seed);
  const rows: TimelineRow[] = [];
  let time = Date.parse('2026-12-01T08:00:00Z');
  let previous: TimelineMessageRow | null = null;
  let previousDay = '';

  for (let i = 1; i <= count; i++) {
    time += Math.floor(random() * 40 + 1) * 60_000;
    const createdAt = new Date(time).toISOString();
    const day = createdAt.slice(0, 10);
    if (day !== previousDay) {
      rows.push({ kind: 'day', key: `day-${day}`, label: formatDay(createdAt) });
      previousDay = day;
      previous = null;
    }
    const person = PEOPLE[Math.floor(random() * PEOPLE.length)] ?? SAMPLE_ME;
    const text = SAMPLE_TEXTS[Math.floor(random() * SAMPLE_TEXTS.length)] ?? 'OK';
    const deleted = i % 97 === 0;
    const row: TimelineMessageRow = {
      kind: 'message',
      key: `m-${String(i).padStart(5, '0')}`,
      senderId: person.id,
      messageId: null,
      seq: null,
      system: false,
      systemEvent: null,
      errorCode: null,
      text: deleted ? null : text,
      createdAt,
      edited: !deleted && i % 41 === 0,
      deleted,
      isOwn: person.id === SAMPLE_ME.id,
      status: 'sent',
      continuesGroup:
        previous?.senderId === person.id && time - Date.parse(previous.createdAt) < 5 * 60_000,
    };
    rows.push(row);
    previous = row;
  }
  return rows;
}

export interface SampleConversation {
  readonly id: string;
  readonly kind: 'DIRECT' | 'GROUP';
  readonly name: string;
  readonly unreadCount: number;
}

export const SAMPLE_CONVERSATIONS: readonly SampleConversation[] = [
  { id: 'c-release', kind: 'GROUP', name: 'Release team', unreadCount: 3 },
  { id: 'c-design', kind: 'GROUP', name: 'تیم طراحی', unreadCount: 0 },
  { id: 'c-support', kind: 'GROUP', name: 'Support queue 🚑', unreadCount: 12 },
  { id: 'c-ines', kind: 'DIRECT', name: 'Ines', unreadCount: 1 },
  { id: 'c-sara', kind: 'DIRECT', name: 'Sara', unreadCount: 0 },
  { id: 'c-nasrin', kind: 'DIRECT', name: 'نسرین', unreadCount: 0 },
];

export const SAMPLE_PEOPLE = PEOPLE.map((p) => ({
  userId: p.id,
  username: p.id.slice(2),
  nickname: p === SAMPLE_ME ? null : p.name,
  status: 'ACTIVE',
}));
