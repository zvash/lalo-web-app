import type { ProfilerOnRenderCallback } from 'react';
const rendered: string[] = [];
export const record: ProfilerOnRenderCallback = (id) => {
  rendered.push(id);
};

/** For tests: the ids that rendered since the last call (and clears them). */
export const renderProbe = {
  take: (): string[] => rendered.splice(0),
};
