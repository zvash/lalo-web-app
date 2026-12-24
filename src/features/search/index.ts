// Public API of the search feature (F8): message search. It may import conversations, members and organizations; only
// app/ imports it (TRD 6.2). Member search lives in features/members, because groups needs it too.
export { MessageSearch } from './ui/MessageSearch';
