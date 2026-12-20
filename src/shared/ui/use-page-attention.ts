// src/shared/ui/use-page-attention.ts
let store: AttentionStore | null = null;
const shared = (): AttentionStore => (store ??= createAttentionStore(browserAttentionSource()));

/** TRD 7.7: the page is visible and has the focus (E6). */
export function usePageAttention(): boolean {
  const s = shared();
  return useSyncExternalStore(s.subscribe, s.getSnapshot);
}

import {
  type AttentionStore,
  createAttentionStore,
  browserAttentionSource,
} from '@/shared/lib/page-attention';
import { useSyncExternalStore } from 'react';
