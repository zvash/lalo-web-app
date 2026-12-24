import type { components } from './generated/lalo-api';
import type {
  MemberHitResponse,
  MessageHitResponse,
  SearchPersonResponse,
  TextPartResponse,
} from './search-paths';

/**
 * Domain types for API responses (TRD section 7.3).
 *
 * The backend OpenAPI file does not list `required` properties yet, so the generated
 * types mark every response field as optional. The backend always sends these fields
 * (backend TRD 9.2), so this file makes them required. A field that the backend really
 * omits stays optional and is named in the second type argument.
 *
 * Remove this file when the backend marks required properties (open question FQ-03).
 */
type Schemas = components['schemas'];
type Strict<T, OptionalKeys extends keyof T = never> = Required<Omit<T, OptionalKeys>> &
  Partial<Pick<T, OptionalKeys>>;

export type Me = Strict<Schemas['MeResponse']>;
export type MyMembership = Strict<Schemas['MyMembershipResponse']>;
export type MyOrganization = Strict<Schemas['MyOrganizationResponse']>;
export type Organization = Strict<Schemas['OrganizationResponse']>;
/** `details` is omitted for callers without MEMBER_DETAILS_READ (backend TRD 9.2). */
export type Member = Strict<Omit<Schemas['MemberResponse'], 'details'>> & {
  readonly details?: MemberDetails;
};
export type MemberDetails = Strict<Schemas['MemberDetailsResponse']>;
// src/shared/api/models.ts — replace the chat types (the nested objects are strict too)
export type SystemEvent = Strict<Schemas['SystemEventResponse']>;
export type Person = Strict<Schemas['PersonResponse']>;
export type MessagePreview = Strict<Omit<Schemas['MessagePreviewResponse'], 'system'>> & {
  readonly system: SystemEvent | null;
};
export type Message = Strict<Omit<Schemas['MessageResponse'], 'system'>> & {
  readonly system: SystemEvent | null;
};
export type Conversation = Strict<
  Omit<Schemas['ConversationResponse'], 'otherUser' | 'lastMessage'>
> & {
  readonly otherUser: Person | null; // null in groups
  readonly lastMessage: MessagePreview | null; // null before the first message
};
/** History page (backend TRD 9.2): no cursor; `hasMore` means "another message in this direction". */
export interface MessagePage {
  readonly items: readonly Message[];
  readonly hasMore: boolean;
  readonly people: readonly Person[];
}
/** F6: one row of GET …/conversations/{id}/members (backend TRD 9.2). REMOVED = an organization exit not cleaned up yet. */
export type GroupMember = Strict<Schemas['GroupMemberResponse']>;
/** F6: POST …/conversations/{id}/members. `seq` is null when nobody was added (backend TRD 8.6). */
export type AddMembersResult = Strict<Schemas['AddMembersResponse']>;
export type Invitation = Strict<Schemas['InvitationResponse']>;
export type InvitationPreview = Strict<Schemas['InvitationPreviewResponse']>;
export type RealtimeTicket = Strict<Schemas['RealtimeTicket']>;
export type AuditEntry = Strict<Schemas['AuditEntryResponse']>;

export type OrgRole = Organization['role'];
export type ConversationKind = Conversation['kind'];

export interface CursorPage<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
}

export type MemberStatus = MemberDetails['status'];
export type MemberNames = Strict<Schemas['MemberNamesResponse']>;
export type InvitationStatus = Invitation['status'];
export type InviteRole = Schemas['InviteRequest']['role'];
export type InvitationResultItem = Strict<Schemas['InvitationResultItem']>;
export interface InviteResult {
  readonly role: InviteRole;
  readonly items: readonly InvitationResultItem[];
}

/**
 * F8: search (provisional, search-paths.ts). Built from that file on purpose: when it goes, these lines stop compiling
 * until they name the schemas of the real contract, and every field with another name then shows up.
 */
export type TextPart = Readonly<Strict<TextPartResponse>>;
/** `email` is omitted for callers without MEMBER_DETAILS_READ (backend TRD 9.2). `highlights` is not used (F8 Q14). */
export type MemberHit = Readonly<Strict<Omit<MemberHitResponse, 'highlights'>, 'email'>>;
export type MessageHit = Readonly<Strict<Omit<MessageHitResponse, 'snippet'>>> & {
  readonly snippet: readonly TextPart[];
};
export interface MessageSearchPage extends CursorPage<MessageHit> {
  readonly people: readonly Strict<SearchPersonResponse>[];
}
