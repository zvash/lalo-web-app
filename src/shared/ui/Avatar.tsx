import { memo } from 'react';

/**
 * Initials avatar (Phase 1 has no profile pictures, PRD USR-08). The color comes from the
 * user ID, so a person keeps the same color everywhere. All colors meet WCAG AA with white.
 */
const COLORS = [
  'bg-indigo-700',
  'bg-teal-700',
  'bg-rose-700',
  'bg-amber-800',
  'bg-emerald-700',
  'bg-sky-700',
  'bg-violet-700',
  'bg-slate-700',
] as const;

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

function initial(name: string): string {
  const first = segmenter.segment(name.trim())[Symbol.iterator]().next();
  return first.done ? '?' : first.value.segment.toLocaleUpperCase();
}

function colorFor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return COLORS[hash % COLORS.length] ?? 'bg-slate-700';
}

export const Avatar = memo(function Avatar({ name, id }: { name: string; id: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex size-9 items-center justify-center rounded-lg text-sm font-semibold text-white ${colorFor(id)}`}
    >
      {initial(name)}
    </span>
  );
});
