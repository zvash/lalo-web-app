// Public API of the timeline feature. Other code imports only from here (TRD 6.2).
export {
  estimateRowHeight,
  type TimelineDayRow,
  type TimelineMessageRow,
  type TimelineRow,
  type TimelineRowStatus,
} from './model/timeline-row';
export { Timeline, type TimelineProps } from './ui/Timeline';

export * from './api/lru';
export * from './model/seq-param';
export * from './ui/ConversationTimeline';

export * from './model/pending';
export { findMessage, lastOwnMessage, type TimelineWindow } from './model/timeline-window';
export * from './api/history';
export * from './api/sent';
export { useMessageChange } from './api/message-changes'; // F7: the composer edits

export { timelineQuery } from './api/queries';

// F5: real-time writers and the visible range (TRD 7.6, 7.8.5)
export { applyLiveMessage, applyLivePatch, reconcileTimeline } from './api/live';
// F6: group changes and names in pushed messages; system sentences
export { catchUpTimeline, repairNames } from './api/live';
export { changesMembers } from './model/system-message';
export { reportVisibleRange, seqRangeOf, type SeqRange } from './model/visible-range';
