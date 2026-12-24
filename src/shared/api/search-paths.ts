/**
 * PROVISIONAL CONTRACT. The two search endpoints are not in contracts/openapi.json yet: backend milestone 17 builds
 * them. This file copies their shape from backend TRD 9.2 and 11.3 (0.3.31) and docs/m17_prs.md (Steps 2.2 and 3.4), with
 * the same schema names, in the form that openapi-typescript generates. So the typed client checks every call today.
 *
 * When `npm run contracts:sync && npm run api:generate` brings the real paths, search-paths.test.ts stops compiling.
 * Then follow Step 5.2 of docs/plans/f8_prs.md: delete this file, and the compiler shows every parameter and field
 * that differs. It cannot see a different meaning (is `before` exclusive?): the integration test does.
 */
export interface SearchPaths {
  '/v1/orgs/{orgId}/search/members': {
    parameters: Record<'query' | 'header' | 'path' | 'cookie', never>;
    get: {
      parameters: {
        path: { orgId: string };
        query: {
          q: string; // 1 to 100 code points
          cursor?: string;
          limit?: number;
        };
      };
      responses: {
        200: {
          headers: Record<string, unknown>;
          content: { 'application/json': MemberSearchResponse };
        };
      };
    };
  };
  '/v1/orgs/{orgId}/search/messages': {
    parameters: Record<'query' | 'header' | 'path' | 'cookie', never>;
    get: {
      parameters: {
        path: { orgId: string };
        query: {
          q?: string; // up to 200 code points; may be absent when another filter is set
          from?: string; // user ID of the sender
          with?: string; // user ID of the DM partner
          conversationId?: string;
          after?: string; // RFC 3339 instant, inclusive
          before?: string; // RFC 3339 instant, exclusive
          sort?: 'relevance' | 'date'; // default relevance; without q always date
          cursor?: string;
          limit?: number;
        };
      };
      responses: {
        200: {
          headers: Record<string, unknown>;
          content: { 'application/json': MessageSearchResponse };
        };
      };
    };
  };
}

/** One run of text; `match` = it holds a search word. Plain text, never HTML (BC-05). */
export interface TextPartResponse {
  text?: string;
  match?: boolean;
}
export interface MemberSearchResponse {
  items?: MemberHitResponse[];
  nextCursor?: string | null;
}
export interface MemberHitResponse {
  userId?: string;
  username?: string;
  nickname?: string | null;
  email?: string; // only for callers with MEMBER_DETAILS_READ (ORG-07)
  highlights?: {
    username?: TextPartResponse[];
    nickname?: TextPartResponse[];
    email?: TextPartResponse[];
  };
}
export interface MessageSearchResponse {
  /** Can hold fewer items than `limit`, even none, while `nextCursor` is not null. */
  items?: MessageHitResponse[];
  nextCursor?: string | null;
  people?: SearchPersonResponse[]; // the senders of this page
}
/** As in a history page: REMOVED with null names for a person who left (ORG-19). */
export interface SearchPersonResponse {
  userId?: string;
  username?: string | null;
  nickname?: string | null;
  status?: string;
}
export interface MessageHitResponse {
  messageId?: string;
  conversationId?: string;
  seq?: number;
  senderId?: string;
  createdAt?: string;
  editedAt?: string | null;
  snippet?: TextPartResponse[]; // about 120 characters of the stored text (Markdown source)
}
