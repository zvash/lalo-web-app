import { useEffect, useRef, type RefObject } from 'react';

/**
 * TRD 8.8: after a navigation inside the shell, focus the heading of the visible pane — the main pane's h1,
 * or the switcher on the phone list pane. Not on the first render: on page load the browser starts at the
 * top. Comparing with the last path (not a "first render" flag) also keeps StrictMode's double effect quiet.
 */
export function useRouteFocus(root: RefObject<HTMLElement | null>, pathname: string): void {
  const last = useRef(pathname);
  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    const targets = [
      ...(root.current?.querySelectorAll<HTMLElement>('[data-route-focus]') ?? []),
    ].filter(
      (element) => element.getClientRects().length > 0, // visible: display:none has no boxes
    );
    (targets.find((element) => element.closest('main') !== null) ?? targets[0])?.focus();
  }, [pathname, root]);
}
