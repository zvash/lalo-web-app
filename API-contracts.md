# API contracts (copied from the backend)

Do not edit these files by hand. They are copies of the backend contracts:

| File                      | Source in the backend         | Used for                                                           |
| ------------------------- | ----------------------------- | ------------------------------------------------------------------ |
| `openapi.json`            | `api/openapi.json`            | `npm run api:generate` → `src/shared/api/generated/api-types.d.ts` |
| `realtime/asyncapi.yaml`  | `api/realtime/asyncapi.yaml`  | Real-time protocol description                                     |
| `realtime/schemas/*.json` | `api/realtime/schemas/*.json` | Contract tests for the WebSocket event parsers (milestone F5)      |

To update them:

```bash
npm run contracts:sync          # copies from the detected sibling repository
npm run api:generate
npm run verify:fast             # fix the type errors that the new contract shows
```

Commit `contracts/` and `src/shared/api/generated/` in the same pull request.
`npm run verify` fails when the generated types do not match `openapi.json`.
