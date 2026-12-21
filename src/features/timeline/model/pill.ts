// src/features/timeline/model/pill.ts
export type PillKind = 'jump' | 'new' | null;

/** TRD 8.6: "Jump to latest" while the window is away from the live end; "New messages" for rows I have not seen. */
export function pillKind(input: {
  readonly hasNewer: boolean;
  readonly atEnd: boolean;
  readonly unseen: boolean;
}): PillKind {
  if (input.hasNewer) return 'jump';
  return input.unseen && !input.atEnd ? 'new' : null;
}

/** A new last row is "unseen" when the reader is not at the end and it is not my own (own sends scroll, TRD 8.6). */
export function nextUnseen(
  previous: boolean,
  change: {
    readonly lastKeyChanged: boolean;
    readonly atEnd: boolean;
    readonly lastIsOwn: boolean;
  },
): boolean {
  if (change.atEnd) return false;
  return previous || (change.lastKeyChanged && !change.lastIsOwn);
}
