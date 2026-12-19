import { Component, type ReactNode } from 'react';
import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { reportError } from '@/shared/lib/report-error';

interface Props {
  /** Shown in the report only, for example 'sidebar' or 'main'. */
  readonly area: 'sidebar' | 'main';
  /** A new value (the route) gives the area a fresh try. */
  readonly resetKey?: unknown;
  readonly children: ReactNode;
}
interface State {
  readonly failed: boolean;
  readonly resetKey: unknown;
}

/** TRD 8.9 level 3: an error inside one area shows a small fallback; the rest of the app keeps working. */
export class FeatureErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return Object.is(props.resetKey, state.resetKey)
      ? null
      : { failed: false, resetKey: props.resetKey };
  }

  override componentDidCatch(error: unknown): void {
    reportError(error, this.props.area);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <FeatureErrorFallback
        onRetry={() => {
          this.setState({ failed: false });
        }}
      />
    );
  }
}

function FeatureErrorFallback({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  const { reset } = useQueryErrorResetBoundary(); // queries that threw into this boundary may run again
  return (
    <div
      role="alert"
      className="m-4 flex flex-col items-start gap-3 rounded-lg border border-line bg-surface p-4"
    >
      <p className="text-ink">{t('errorBoundary.feature')}</p>
      <button
        type="button"
        onClick={() => {
          reset();
          onRetry();
        }}
        className="rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent hover:bg-accent-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      >
        {t('common.retry')}
      </button>
    </div>
  );
}
