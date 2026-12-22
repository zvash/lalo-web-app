// Public API of the composer feature. Other code imports only from here (TRD 6.2).
export {
  COUNTER_THRESHOLD,
  MAX_MESSAGE_CODE_POINTS,
  prepareMessageText,
  type PreparedText,
} from '@/shared/lib/message-text';
export { Composer, type ComposerProps } from './ui/Composer';
export {
  MessageComposer,
  type EditedMessage,
  type MessageComposerProps,
} from './ui/MessageComposer';

export * from './api/send';
export * from './ui/ComposerNote';
