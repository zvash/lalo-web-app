// src/features/timeline/model/seq-param.ts
import { isSeq, type Seq } from '@/shared/lib/seq';

/** ?seq=<n> (TRD 8.1, Q13): a positive safe integer in plain digits; anything else is ignored. */
export function parseSeqParam(raw: string | null): Seq | null {
  if (raw === null || !/^[1-9]\d{0,15}$/.test(raw)) return null;
  const value = Number(raw);
  return isSeq(value) ? value : null;
}
