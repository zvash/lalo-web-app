/**
 * Unsent text per conversation (TRD 7.1, F7 Q9). Memory only: a reload forgets it, sign-out and access loss clear it.
 * The one exception is TRD 7.2.5: a forced re-sign-in keeps the draft of the open conversation for 10 minutes. Plain
 * TypeScript outside React, like notifications.ts. Never log a draft.
 */
export interface DraftStore {
  /** The Markdown of the draft, or '' when there is none. */
  get(workspaceId: string, conversationId: string): string;
  /** Blank text removes the draft. */
  set(workspaceId: string, conversationId: string, text: string): void;
  /** Access to the conversation, or to the whole organization, is gone (TRD 7.9). */
  forget(workspaceId: string, conversationId?: string): void;
  clear(): void;
}

export function createDraftStore(): DraftStore {
  const orgs = new Map<string, Map<string, string>>();
  return {
    get: (workspaceId, conversationId) => orgs.get(workspaceId)?.get(conversationId) ?? '',
    set(workspaceId, conversationId, text) {
      const drafts = orgs.get(workspaceId) ?? new Map<string, string>();
      if (text.trim() === '') drafts.delete(conversationId);
      else drafts.set(conversationId, text);
      orgs.set(workspaceId, drafts);
    },
    forget(workspaceId, conversationId) {
      if (conversationId === undefined) orgs.delete(workspaceId);
      else orgs.get(workspaceId)?.delete(conversationId);
    },
    clear() {
      orgs.clear();
    },
  };
}

/** The app's store. Tests create their own with createDraftStore(). */
export const drafts = createDraftStore();
