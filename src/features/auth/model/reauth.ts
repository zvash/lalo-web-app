import * as z from 'zod/mini';
import { StorageKeys, type KeyValueStore } from '@/shared/lib/storage';
import { safeReturnTo } from './return-to';

export const REAUTH_TTL_MS = 10 * 60_000;

const draftSchema = z.object({
  workspaceId: z.string(),
  conversationId: z.string(),
  text: z.string(),
});
const recordSchema = z.object({
  v: z.literal(1),
  savedAt: z.number(),
  userId: z.string(),
  returnTo: z.string(),
  draft: z.nullable(draftSchema),
});

/** The unsent composer text of the open conversation (F4/F7 provide it; F1 has none). */
export type ReauthDraft = z.infer<typeof draftSchema>;
export interface ReauthRestore {
  readonly returnTo: string;
  readonly draft: ReauthDraft | null;
}

export function saveReauth(
  store: KeyValueStore,
  input: { now: number; userId: string; returnTo: string; draft: ReauthDraft | null },
): void {
  const record = {
    v: 1,
    savedAt: input.now,
    userId: input.userId,
    returnTo: safeReturnTo(input.returnTo),
    draft: input.draft,
  };
  store.set(StorageKeys.reauth, JSON.stringify(record));
}

/** Read AND delete. Returns the record only for the same user and within 10 minutes. */
export function takeReauth(
  store: KeyValueStore,
  now: number,
  userId: string,
): ReauthRestore | null {
  const raw = store.get(StorageKeys.reauth);
  store.remove(StorageKeys.reauth);
  if (raw === null) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = recordSchema.safeParse(json);
  if (!parsed.success) return null;
  const { savedAt, userId: savedFor, returnTo, draft } = parsed.data;
  const fresh = now >= savedAt && now - savedAt < REAUTH_TTL_MS;
  if (!fresh || savedFor !== userId) return null;
  return { returnTo: safeReturnTo(returnTo), draft };
}

export function clearReauth(store: KeyValueStore): void {
  store.remove(StorageKeys.reauth);
}
