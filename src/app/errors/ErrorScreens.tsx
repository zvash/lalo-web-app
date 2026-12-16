import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { isApiError } from '@/shared/api';

/**
 * Error boundaries (TRD section 8.9). Three levels:
 * 1. RootErrorBoundary: the last safety net around the whole app.
 * 2. RouteErrorPage: `errorElement` of the router; the app shell stays usable.
 * 3. Feature boundaries (timeline, composer): added with the features.
 * Error reports never contain message text, names, email addresses or tokens.
 */
function ErrorPanel({ traceId }: { traceId?: string | null }) {
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold text-ink">{t('error.title')}</h1>
      <p className="text-ink-muted">{t('error.body')}</p>
      {traceId ? (
        <p className="font-mono text-sm text-ink-muted" dir="ltr">
          {t('error.reference', { traceId })}
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => {
          window.location.reload();
        }}
        className="self-start rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent hover:bg-accent-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      >
        {t('error.reload')}
      </button>
    </main>
  );
}

export function RouteErrorPage() {
  const error = useRouteError();
  const { t } = useTranslation();
  if (isRouteErrorResponse(error) && error.status === 404) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
        <h1 className="text-2xl font-semibold text-ink">{t('notFound.title')}</h1>
        <Link to="/" className="text-accent underline">
          {t('notFound.back')}
        </Link>
      </main>
    );
  }
  reportError(error);
  return <ErrorPanel traceId={isApiError(error) ? error.traceId : null} />;
}

export class RootErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    reportError(error, info.componentStack ?? undefined);
  }

  override render() {
    return this.state.failed ? <ErrorPanel /> : this.props.children;
  }
}

export function ConfigErrorScreen() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold text-ink">{t('error.configTitle')}</h1>
      <p className="text-ink-muted">{t('error.configBody')}</p>
    </main>
  );
}

/**
 * Placeholder for client error reporting (TRD 10.8, open question FQ-07).
 * Log only the error type and name, never its message: messages can contain user data.
 */
function reportError(error: unknown, componentStack?: string): void {
  const name = error instanceof Error ? error.name : typeof error;
  console.error('Unhandled UI error', { name, hasComponentStack: Boolean(componentStack) });
}
