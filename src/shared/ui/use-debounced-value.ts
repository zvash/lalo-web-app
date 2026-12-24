import { useEffect, useState } from 'react';

/**
 * `value`, but only after it stayed the same for `delayMs` (K1). Each change starts the wait again, because React runs
 * the cleanup of the old effect before the new one.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(value);
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delayMs]);
  return settled;
}
