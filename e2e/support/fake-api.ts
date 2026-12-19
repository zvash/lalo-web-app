import type { BrowserContext } from '@playwright/test';
interface Problem {
  status: number;
  code: string;
}
export class FakeApi {
  readonly meRequests: { status: number; token: string }[] = [];
  rejectAll = false;
  rejectFirstToken = false;
  problem: Problem | null = null;
  lastTokens(n: number) {
    return this.meRequests.slice(-n).map((r) => r.token);
  }
  async install(context: BrowserContext) {
    await context.route('**/v1/me', async (route) => {
      const token =
        route
          .request()
          .headers()
          .authorization?.replace(/^Bearer /, '') ?? '';
      const first = !this.meRequests.length || this.meRequests[0]?.token === token;
      const problem =
        !token || this.rejectAll || (this.rejectFirstToken && first)
          ? { status: 401, code: 'UNAUTHENTICATED' }
          : first
            ? this.problem
            : null;
      this.meRequests.push({ status: problem?.status ?? 200, token });
      if (problem) {
        await route.fulfill({
          status: problem.status,
          contentType: 'application/problem+json',
          json: { ...problem, type: 'about:blank', title: 'Problem', traceId: 'a'.repeat(32) },
        });
        return;
      }
      await route.fulfill({
        json: {
          userId: '00000000-0000-4000-8000-100000000004',
          email: 'mehmet@acme.test',
          fullName: 'Mehmet Test',
          displayName: 'Mehmet',
          locale: 'en',
          timeZone: 'UTC',
          memberships: [],
        },
      });
    });
  }
}
