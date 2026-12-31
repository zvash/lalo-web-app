export { invalidateGroupMembers } from './invalidate-group-members';
export { createApiClient, unwrap } from './client';
export type { AccessTokenSource, ApiClientOptions, ApiClient } from './client';
import type { components } from './generated/api-types';
type Schemas = components['schemas'];
export type MyWorkspace = Schemas['MyWorkspaceResponse'];
export type Me = Schemas['MeResponse'];
export type MyMembership = Schemas['MyMembershipResponse'];
export type MyOrganization = Schemas['MyOrganizationResponse'];
export type Organization = Schemas['OrganizationResponse'];
export type Member = Schemas['MemberResponse'];
export type MemberDetails = Schemas['MemberDetailsResponse'];
export type SystemEvent = Schemas['SystemEventResponse'];
export type Person = Schemas['PersonResponse'];
export type MessagePreview = Schemas['MessagePreviewResponse'];
export type Message = Schemas['MessageResponse'];
export type Conversation = Schemas['ConversationResponse'];
export type GroupMember = Schemas['GroupMemberResponse'];
export type Invitation = Schemas['InvitationResponse'];
export type InvitationPreview = Schemas['InvitationPreviewResponse'];
export type AuditEntry = Schemas['AuditEntryResponse'];
export type MemberNames = Schemas['MemberNamesResponse'];
export type TextPart = Schemas['TextPartResponse'];
export type MessageHit = Schemas['MessageHitResponse'];
export type MessagePage = Schemas['MessagePageResponse'];
export type MessageSearchPage = Schemas['MessageSearchResponse'];
export type AddMembersResult = Schemas['AddMembersResponse'];
export type RealtimeTicket = Schemas['RealtimeTicket'];
export type InvitationResultItem = Schemas['InvitationResultItem'];
export type InviteResult = Schemas['InviteResponse'];

export type MemberHit = Omit<Schemas['MemberHitResponse'], 'highlights'>;
export type OrgRole = Organization['role'];
export type ConversationKind = Conversation['kind'];
export type MemberStatus = MemberDetails['status'];
export type InvitationStatus = Invitation['status'];
export type InviteRole = Schemas['InviteRequest']['role'];
export interface CursorPage<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
}

export { ApiError, ErrorCodes, isApiError } from './problem';
export type { FieldViolation, KnownErrorCode } from './problem';
export {
  MAX_SEND_ATTEMPTS,
  isTransientSendError,
  sendRetryDelay,
  shouldRetrySend,
  queryRetryDelay,
  shouldRetryQuery,
  writeRetryDelay,
  shouldRetryIdempotentWrite,
  shouldRetryIdempotentPost,
} from './retry-policy';
export { ApiClientProvider, useApiClient } from './ApiClientContext';
export { unwrapPage } from './client';
export { searchGate, throughSearchGate } from './search-gate'; // F8
export { useSearchPause } from './use-search-pause';
export {
  queryKeys,
  mutationKeys,
  orgIdOfKey,
  workspaceIdOfKey,
  conversationOfKey,
  isTimelineKey,
  isConversationListKey,
} from './query-keys';

export * from './people';
export { replaceInPages } from './pages';

export * from './chat';

export { forgetConversationHits, recheckMessageSearches, type SearchPages } from './message-hits'; // F8 (SRC-07)
export { useWorkspaceMutation, type WorkspaceVariables } from './use-workspace-mutation';
