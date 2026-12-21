import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { bannerOf, type ConnectionSnapshot } from '../model/connection-state';

/** A store of "the current second": the countdown re-renders this banner, and nothing else, once per second. */
function subscribeSeconds(onChange: () => void): () => void {
  const id = setInterval(onChange, 1_000);
  return () => {
    clearInterval(id);
  };
}
const currentSecond = () => Math.floor(Date.now() / 1_000);

/**
 * The connection banner (TRD 7.8, 8.2; Q8). The parent keeps the `role="status"` region in the page; this component is
 * mounted only while the connection is down. The status text changes only when the state changes, so a screen reader
 * hears each state once; the seconds are for the eyes only (`aria-hidden`).
 */
export function ConnectionBanner({
  snapshot,
  onRetry,
}: {
  readonly snapshot: ConnectionSnapshot;
  readonly onRetry: () => void;
}) {
  const { t } = useTranslation();
  const second = useSyncExternalStore(subscribeSeconds, currentSecond);
  const banner = bannerOf(snapshot, second * 1_000);
  if (banner.kind === 'none') return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-surface-muted px-4 py-1.5 text-sm text-ink">
      <span>{t(`realtime.${banner.kind}`)}</span>
      {banner.seconds !== null && banner.seconds > 0 && (
        <span aria-hidden="true" className="text-ink-muted">
          {t('realtime.retryIn', { seconds: banner.seconds })}
        </span>
      )}
      {snapshot.phase === 'waiting' && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded underline focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
        >
          {t('realtime.tryNow')}
        </button>
      )}
    </p>
  );
}
