import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { BackIcon } from './icons';

/**
 * The header of a main-pane page. `h1` is the focus target after a navigation (C12): tabIndex -1 lets a
 * script focus it, Tab skips it. Back shows only below 768 px (the list pane is hidden there).
 */
export function PaneHeader(props: {
  readonly title: ReactNode;
  readonly back?: { readonly to: string; readonly label: string };
  readonly children?: ReactNode;
}) {
  return (
    <header className="flex items-center gap-2 border-b border-line bg-surface px-4 py-3">
      {props.back && (
        <Link
          to={props.back.to}
          data-testid="pane-back"
          className="-ms-2 rounded-md p-2 hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none md:hidden"
        >
          <BackIcon />
          <span className="sr-only">{props.back.label}</span>
        </Link>
      )}
      <h1
        tabIndex={-1}
        data-route-focus
        className="min-w-0 flex-1 truncate text-lg font-semibold outline-none"
      >
        {props.title}
      </h1>
      {props.children}
    </header>
  );
}
