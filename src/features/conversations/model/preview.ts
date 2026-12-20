// src/features/conversations/model/preview.ts
import type { MessagePreview } from '@/shared/api';

/** What the second line of a sidebar item says (backend TRD 9.2; Q22 for "You:"). */
export type PreviewLine =
  | { readonly kind: 'none' } // no message yet
  | { readonly kind: 'system' } // groups (F6)
  | { readonly kind: 'deleted'; readonly own: boolean }
  | {
      readonly kind: 'text';
      readonly text: string;
      readonly own: boolean;
      readonly edited: boolean;
    };

export function previewLine(preview: MessagePreview | null, meId: string): PreviewLine {
  if (preview === null) return { kind: 'none' };
  if (preview.kind !== 'USER') return { kind: 'system' };
  const own = preview.senderId === meId;
  if (preview.deletedAt !== null || preview.text === null) return { kind: 'deleted', own };
  return { kind: 'text', text: preview.text, own, edited: preview.editedAt !== null };
}
