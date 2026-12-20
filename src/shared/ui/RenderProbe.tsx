import { Profiler, type ReactNode } from 'react';
import { record } from './render-counter'; /**
 * Test-only render counter (E8, Q18). Vitest runs with MODE 'test'; builds never do, so Vite removes the Profiler and
 * this is just `children`. Put it INSIDE a memo component: a skipped row never reaches its Profiler.
 */
export function RenderProbe({
  id,
  children,
}: {
  readonly id: string;
  readonly children: ReactNode;
}) {
  if (import.meta.env.MODE !== 'test') return children;
  return (
    <Profiler id={id} onRender={record}>
      {children}
    </Profiler>
  );
}
