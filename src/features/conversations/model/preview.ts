// src/features/conversations/model/preview.ts
import type { MessagePreview } from '@/shared/api';

/** F6 (Q16): the sidebar names no people for a SYSTEM preview (a list response carries no names). */
export type SystemPreviewKey =
  | 'groupCreated'
  | 'membersAdded'
  | 'memberRemoved'
  | 'memberLeft'
  | 'creatorChanged'
  | 'groupRenamed'
  | 'unknown';

const SYSTEM_PREVIEWS: Readonly<Record<string, SystemPreviewKey>> = {
  groupCreated: 'groupCreated',
  membersAdded: 'membersAdded',
  memberRemoved: 'memberRemoved',
  memberLeft: 'memberLeft',
  memberLeftOrganization: 'memberLeft',
  creatorChanged: 'creatorChanged',
  groupRenamed: 'groupRenamed',
};

/** What the second line of a sidebar item says (backend TRD 9.2; Q22 for "You:"). */
export type PreviewLine =
  | { readonly kind: 'none' } // no message yet
  | { readonly kind: 'system'; readonly key: SystemPreviewKey } // groups (F6)
  | { readonly kind: 'deleted'; readonly own: boolean }
  | {
      readonly kind: 'text';
      readonly text: string;
      readonly own: boolean;
      readonly edited: boolean;
    };

export function previewLine(preview: MessagePreview | null, meId: string): PreviewLine {
  if (preview === null) return { kind: 'none' };
  if (preview.kind !== 'USER') {
    const type = preview.system?.type ?? '';
    return {
      kind: 'system',
      key: Object.hasOwn(SYSTEM_PREVIEWS, type) ? (SYSTEM_PREVIEWS[type] ?? 'unknown') : 'unknown',
    };
  }
  const own = preview.senderId === meId;
  if (preview.deletedAt !== null || preview.text === null) return { kind: 'deleted', own };
  return { kind: 'text', text: preview.text, own, edited: preview.editedAt !== null };
}
