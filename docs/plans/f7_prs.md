# Milestone F7 — Rich composer and message polish: PR plan

Status: **Done** on the branch `mf7/agent` (2026-12-22), not merged.

Sources read: `AGENTS.md`, `CLAUDE.md`; `docs/TRD.md` (0.7.1) sections 1.3, 3, 5, 6, 7.1, 7.2.5, 7.3–7.7, 7.9,
8.1–8.11, 9.4–9.8, 10.4, 10.6–10.9, 11, 12, 13 (FE-ADR-005, -006); `docs/TRD-changelog.md`;
`docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` (rules, plan file structure, F7, F8, F10, open questions);
`docs/plans/f4_prs.md` (Q10, Q14, Q15, Step 9.2, Step 10.2, Step 12.1), `docs/plans/f1_prs.md` (the draft hooks),
`docs/plans/f6_prs.md` (structure, Q23, Q24, section 9), `docs/plans/prompts/milestone_f6.md`; `contracts/openapi.json`
(send and edit). Backend: `../lalo-backend/docs/TRD-v3.md` §§8.3, 9.5, 12.7; `PRD-v3.md` CHT-03, CHT-04, CHT-12,
CHT-14, CHT-15. Code: `src/features/{composer,timeline,auth}/**`, `src/shared/{content,lib,ui,i18n}/**`, `src/app/**`,
`src/main.tsx`, `src/styles/app.css`, `src/mocks/sample-data.ts`, `src/test/**`, `e2e/**`, `e2e-integration/**`, the
root configs. Installed sources, version 0.54.0: `lexical` (events, keyboard shortcuts, updates) and
`@lexical/`{`markdown`, `rich-text`, `clipboard`, `link`, `code-core`, `extension`, `a11y`, `react`, `plain-text`,
`history`}`/src`; `markdown-it` 15.1.0 (inline, block and core rules).

**Two things differ from your request.** You wrote that F0 to F4 are done; `main` (`efc95ac`) also has F5 and F6. So
this plan builds on real-time events (an edit ends when the message is deleted elsewhere) and on groups (the same
composer). And the prompt that worked last time belongs to `f6_prs.md`; the prompt for this milestone follows its
structure: [`prompts/milestone_f7.md`](prompts/milestone_f7.md).

**The one decision to read first is
[Q1](#q1--how-the-message-becomes-markdown-suggestion-trd-85-says-something-else).** TRD 8.5 says: send with Lexical's
`$convertToMarkdownString`, load with `$convertFromMarkdownString`. I tried both against our own timeline renderer, and
they do not fit together: an address with `_` becomes a broken link, and bold on a quoted Persian word shows `&#1607;`
in the message. The deliverable "the text equals the original text" cannot pass that way. The plan therefore uses
Lexical's transformers only for typing, and a small reader and writer of our own (about 490 lines of plain TypeScript)
for loading and sending. Section 2.7 shows the evidence.

**How to read this plan.** Start with the [Concepts primer](#3-concepts-primer-for-the-owner) (J1–J16; the primers of
F2 (C), F3 (D), F4 (E), F5 (G) and F6 (H) still apply). Then [Design](#4-design), the list of [differences between the
documents](#26-where-the-documents-disagree-or-are-silent) and the [open questions](#8-open-questions): seventeen
points where the TRD or the guide is unclear, or where I suggest another design. **The code in [section 6](#6-steps)
implements option A, the recommended one, of every question.** When you choose another option, the question's
**Effect** line says what changes.

**How the code in this plan was checked.** In a scratch copy outside your repository (your files are unchanged, except
this plan and the prompt), with `npm ci` from your lock file, I built every file of section 6 and ran every step of
`npm run verify`. On the finished code: type check, ESLint, Prettier, the RTL, license and API-type checks pass;
**768** Vitest tests pass (`main` has 660); the build and the bundle check pass; all **171** Playwright tests of the
`chromium` project passed in one full run, in Google Chrome 158 (`main` has 151). In a second full run, on a copy built
only from the code blocks of this document, 170 passed and one older test failed (`ID-11`, see Q13). I also applied the
steps in order to a clean copy of `main`: every step type-checks, and at the end of each work package of section 5.1
all Vitest tests pass. The Playwright runs at the end of WP1 to WP3 each had one or two failures, all in older tests
that are unreliable on my machine; no F7 test failed. The code blocks below were cut out of the checked files by a
script, and extracting them again from this document gives the same files.

Some older tests are unreliable on my slow two-core machine, on today's `main` too: the group and organization exits
(mostly repaired by Step 0.4,
[Q13](#q13--a-race-when-a-conversation-or-organization-goes-away-scope-found-while-planning)) and two tests in
`e2e/timeline/history.spec.ts`. `ID-02: a sign-in that ends in another tab…` failed once and then passed 30 times.

The one part that was **not** run is the integration test (Step 6.1): it needs your local Keycloak and backend. It
type-checks and passes ESLint.

**Size.** F7 adds about 3,040 lines (about 1,160 of them tests) and removes about 250. The plan has seven PRs for a
person who implements step by step. PR 01 is pure TypeScript without Lexical or React, so you can start with code that
feels like backend work (a parser, a writer and a property test). An agent that implements the whole milestone works in
five work packages instead ([section 5.1](#51-work-packages-for-one-agent)).

---

## 1. Deliverable

From the F7 section of the development guide. Every point has a test that proves it. Test names start with the PRD, FQA
or TRD ID (TRD 6.4). [Section 7](#7-deliverable--test) maps each point to its file and command.

**Unit and component** (Vitest)

- **Markdown round trip** (CHT-04): for a corpus of 24 texts (Persian, mixed lines, code, addresses, text that only
  looks like Markdown), Markdown → editor → Markdown → rendered message shows the same text and the same formatting. →
  `features/composer/editor/message-nodes.test.ts` (with the real Lexical editor), `shared/content/message-doc.test.ts`
- **Property test** (CHT-04): 2,000 random documents; the text a reader sees is always the text in the editor. →
  `shared/content/message-doc.test.ts`
- **CHT-03** Send is off for blank text and above 10,000 code points; the counter counts code points. →
  `features/composer/ui/Composer.test.tsx`
- **CHT-14** ↑ picks my newest confirmed message; an edit never touches the draft. →
  `features/timeline/model/timeline-window.test.ts`, `features/composer/ui/MessageComposer.test.tsx`
- **Drafts** (TRD 7.1, 7.9): one per conversation, forgotten on access loss. → `shared/lib/drafts.test.ts`,
  `app/{conversation-exit,access-loss}.test.ts`

**End-to-end, mocked** (production build, project `chromium`)

- **CHT-04** shortcuts, toolbar, keyboard, code blocks and the link dialog. → `e2e/composer/formatting.spec.ts`
- **TRD 10.6** pasting HTML (`<b>`, `<img onerror>`, a styled table) inserts only text. → `e2e/composer/input.spec.ts`
- **CHT-03** Enter during an IME composition (Chrome DevTools Protocol, `Input.imeSetComposition`) does not send. →
  same
- **TRD 8.4** a Persian and an English line in one message keep their own direction, in the editor and in the message,
  inside the English UI. → same
- **CHT-03** the counter from 9,000, Send off above 10,000. **TRD 8.5** Enter adds a line on a touch device. → same
- **CHT-14** ↑ edits, Enter saves, Esc cancels; **TRD 7.1, 7.2.5** drafts per conversation and across a forced
  re-sign-in. → `e2e/composer/edit.spec.ts`, `e2e/timeline/edit-delete.spec.ts`
- **Polish**: code and links in a Persian sentence keep their character order; long words wrap. →
  `e2e/timeline/message-body.spec.ts`

**Bundle** — `npm run check:bundle`: the composer chunk stays within the budget (109.4 of 170 KiB).

**End-to-end, integration** — `CHT-04 (integration)`: the real backend stores the Markdown exactly as written, and an
edit changes it. → `e2e-integration/composer.spec.ts`

---

## 2. Baseline

### 2.1 What exists in the web app (F0–F6)

| Area | What exists | F7 uses it for |
| --- | --- | --- |
| Composer | `features/composer/ui/Composer.tsx`: `LexicalExtensionComposer` with `PlainTextExtension`; Enter sends, Shift+Enter, IME check, `disabled`. The extension object is a module constant | rewritten in Step 3.2; the props `label`, `onSend`, `disabled` stay |
| Send pipeline | `useSendMessage()` (F4): `clientMessageId` once, retries, pending rows | unchanged; it gets Markdown instead of plain text |
| Text rules | `prepareMessageText()` in `shared/lib/message-text.ts`: CRLF → LF, blank rule, code points, `COUNTER_THRESHOLD` 9,000 and `MAX_MESSAGE_CODE_POINTS` 10,000. **No counter in the UI yet** | the counter and the Send rule |
| Rendering | `shared/content/markdown.ts`: markdown-it (`html: false`, 9 rules) → DOMPurify → cache → `SafeHtml` | the same grammar becomes a shared module (Step 1.1) |
| Editing | `EditMessageDialog` with a plain text field (F4 Q14); `useMessageChange()` with an optimistic update and rollback; "More actions" in the row | the dialog goes, the composer edits (Q2); the mutation stays |
| Session end | `AuthSession.setDraftSource()` and `takeRestoredDraft()` exist since F1. **Nobody calls them** | connected in Steps 4.1 and 4.3 (Q9) |
| Exits | `app/conversation-exit.ts`, `app/access-loss.ts` remove cached data when access is lost | they also forget drafts |
| Shared UI | `Dialog`, `TextField`, the two-pane shell, `RenderProbe` | the link dialog |
| e2e | `/dev/preview` shows the real composer and timeline without a sign-in; `FakeApi`, `FakeConversations`, `FakeRealtime`, `openConversation()` | all new specs |
| Lexical | 0.54.0: `lexical`, `@lexical/{extension,history,plain-text,react}` in `package.json`. `@lexical/react` already installs `markdown`, `rich-text`, `link`, `code-core`, `clipboard` and `a11y` | six packages become direct dependencies; **nothing new is downloaded** (Step 0.2) |

### 2.2 What the backend offers today

No backend change is needed (guide: "No backend milestone").

| Operation | Request | Success | Errors that F7 meets |
| --- | --- | --- | --- |
| `POST /v1/orgs/{orgId}/conversations/{id}/messages` | `{ clientMessageId, text }`, `text` 1–10,000 | 201 or 200 `Message` | as in F4 |
| `PATCH /v1/orgs/{orgId}/conversations/{id}/messages/{messageId}` | `{ text }` | 200 `Message` with `version + 1` | 409 `MESSAGE_DELETED`, 403 `FORBIDDEN`, 429 |

### 2.3 Server rules the client mirrors

- Backend TRD 12.7: CR and CRLF become LF; `Cc` controls except LF and TAB are removed; NFC; blank text is refused; at
  most 10,000 code points **of the stored text**. The stored text is the Markdown, so `**` counts too (Q16).
- CHT-04: the backend stores the text as written and never renders it. What we send is what search indexes (F8), what
  the sidebar previews and what other apps read. So needless backslashes are a real cost (Q1).
- CHT-12: a new DM message to a removed member is refused; an edit of an old message is not (`PARTICIPANT_NOT_ACTIVE`
  is for "new DM send" only). So the composer still opens for an edit when it is disabled for new messages.

### 2.4 Data for local checks

`make seed` in `../lalo-backend` gives Mehmet, Ines, Sara and Ahmed in Acme Design with a DM between Mehmet and Ines
(password `Local-dev-pass-1`). Most checks in this plan need no backend: <http://127.0.0.1:3000/dev/preview> has the
real composer and timeline with sample data in English and Persian.

### 2.5 What is missing

Formatting in the editor, a toolbar, shortcuts, a link dialog; the counter; plain-text paste rules for a rich editor;
editing with the same editor; ↑ and Esc; Enter on touch devices; drafts; a reader and a writer that agree with the
timeline.

### 2.6 Where the documents disagree or are silent

"Q" points to section 8. "Doc fix" means only our documents need an edit (Q17).

| # | Topic | What the documents say | What I found | Plan |
| --- | --- | --- | --- | --- |
| 1 | Markdown on send and load | TRD 8.5: `$convertToMarkdownString(TRANSFORMERS)`, `$convertFromMarkdownString` | they do not agree with our renderer (2.7) | own reader and writer (Q1) |
| 2 | Where an edit happens | TRD 8.5: "F7 **may** move editing into the row"; guide: "editing uses the same editor"; the timeline may not import the composer (TRD 6.2) | a virtualized row can unmount while you edit | the composer edits (Q2) |
| 3 | "Text equals the original text" | guide, F7 deliverable | our renderer drops spaces at the start of a line, and two spaces before a line end add an empty line | change the reader (Q3) |
| 4 | "Links typed or pasted become Markdown links" | guide, F7 scope | our reader already links bare addresses | bare addresses stay text; two other cases make links (Q4) |
| 5 | Pasted Markdown | TRD 8.5: `text/plain` only | silent about `**bold**` in the pasted text | it stays text (Q4) |
| 6 | "No hardware keyboard" | TRD 8.5, guide | browsers have no API for it | `(pointer: coarse)` (Q5) |
| 7 | Enter in a code block | silent | — | a new line (Q6) |
| 8 | Copy and paste inside the composer | TRD 8.5: plain text only | Lexical would keep the formatting with its own clipboard type | plain text (Q7) |
| 9 | The transformer list | TRD 8.5 names formats, not spellings | `__x__` would turn `__init__` bold while you type | without `__` (Q8) |
| 10 | Draft persistence | TRD 7.1: memory; FQ-11 open (product) | F1 built the re-sign-in hooks, never connected | memory; connect the hooks (Q9) |
| 11 | "The last own message" | TRD 8.8, guide | silent about a send that is still waiting, and about old history on screen | newest **confirmed** message at the live end (Q10) |
| 12 | Toolbar | "small", "accessible toggle buttons" | silent about position, phones, more shortcuts | one row, always visible (Q11) |
| 13 | Persian font | guide scope: FQ-05 (Legal, open) | OFL-1.1 is not in the license policy | not in F7 (Q12) |
| 14 | Leaving a page whose data goes | TRD 7.9: leave first, then remove | the old page can still be mounted; it asks for the gone conversation again | wait for it (Q13) |
| 15 | Sidebar preview | TRD 7.5: "one-line plain-text preview" | it shows the Markdown source (`**done**`) | unchanged (Q14) |
| 16 | Total JavaScript | FQA-01: 450 KiB | 368.5 → 406.3 KiB; F8 and F9 come next | keep the limit (Q15) |
| 17 | `AGENTS.md` version table | Lexical: "`PlainTextExtension`" | F7 uses `RichTextExtension` | Doc fix |
| 18 | TRD 6.3 feature folders | `model/`, `api/`, `ui/` (and `transport/`) | Lexical code without React fits none of them | a folder `editor/` (Q16) |

### 2.7 Evidence for Q1: Lexical's Markdown against our timeline

Measured with the installed 0.54.0 code: a Lexical editor with the content of the first column, exported with
`$convertToMarkdownString(transformers, undefined, true)`, then rendered with today's `renderMessageMarkdown()`.

| In the editor | Lexical writes | Our timeline shows |
| --- | --- | --- |
| `see https://x.dev/a_b_c` | `see https://x.dev/a\_b\_c` | a **broken link** to `…/a%5C_b%5C_c` |
| این **«کتاب»**ها | `این **«کتاب»**&#1607;ا` | «کتاب»**&#1607;**ا — a character code inside the word |
| **x** then ***y*** then *z*, no spaces | `**x*y****z*` | the asterisks themselves |
| the text `[a](https://x.dev)`, not a link | `[a](https://x.dev)` | a link |
| `use snake_case_name` | `use snake\_case\_name` | right, but the **stored** text has backslashes: search for `snake_case_name` and previews see them |
| loaded: `**a⏎b**` (bold over two lines), saved again | `\*\*a⏎b\*\*` | the bold is lost and the asterisks show |

Lexical's other export mode has the same problems and escapes more. The causes: the exporter writes character
references (`&#1607;`) where CommonMark would not close a marker, and our reader does not decode them; it does not know
which part of a text is an address; and the importer reads each line alone.

---

## 3. Concepts primer (for the owner)

Read these before the steps that use them. Each one says what the idea is, gives a backend analogy where one fits,
names the steps, and links the official documentation.

### J1. `contenteditable`, and why editors do not use `<textarea>`

**What it is.** A `<textarea>` holds one plain string. It cannot show one word in bold, a link, or two lines with
different text directions. The attribute `contenteditable="true"` makes any HTML element editable: the browser puts a
caret in it and changes the HTML while the person types. That gives you every formatting feature of HTML, but the
browser decides how it changes the HTML, and browsers differ. An editor library therefore treats the browser's change
as a *request*: it listens to events such as `beforeinput`, changes its own data model, and then writes the HTML
itself. We keep what makes a native field accessible by naming it: `role="textbox"`, `aria-multiline`, `aria-label`
(Lexical's `ContentEditable` sets the role).

**Backend analogy.** A `<textarea>` is a `TEXT` column. `contenteditable` is direct write access to the production
tables for every client; an editor library is the service in front of it that validates each write and keeps one source
of truth.

**Where.** Steps 2.1–2.3, 3.2. **Docs.** [contenteditable
(MDN)](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/contenteditable) · [beforeinput
event (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Element/beforeinput_event)

### J2. Lexical's editor state

**What it is.** The *editor state* is an immutable snapshot of the document: a tree of nodes plus the selection (the
caret). It is the source of truth; the HTML on the page is only its picture. To change it you call
`editor.update(() => { … })`: inside, you work on a draft copy; when the function ends, Lexical freezes the draft,
compares it with the old state and changes only the HTML that differs ("reconcile"). To read it you call
`editorState.read(() => { … })`. Functions whose name starts with `$` (`$getRoot()`, `$getSelection()`, and our own
`$getMarkdown()`) work only inside one of these two calls. Updates are collected and applied in a microtask;
`{ discrete: true }` applies one at once (our unit tests use it).

**Backend analogy.** MVCC: every transaction sees a consistent snapshot; `editor.update()` is a transaction, `read()` a
read-only one, and `$` functions need an open transaction, like a repository method marked `MANDATORY`.

**Where.** Steps 2.1, 2.2, 3.2. **Docs.** [Editor state (Lexical)](https://lexical.dev/docs/concepts/editor-state)

### J3. Lexical's nodes

**What it is.** The tree is made of typed nodes: one `RootNode`, block nodes under it (`ParagraphNode`, `CodeNode`),
inline nodes inside (`TextNode`, `LinkNode`, `LineBreakNode`). Bold is not a node: a `TextNode` has a *format*, a bit
mask (bold = 1, italic = 2, …), so "bold **and** italic" is one node with two bits. An editor knows only the node types
that were registered; content of another type cannot exist in it. That is our first safety layer: no image, table or
raw HTML node is registered. In Lalo **one paragraph node is one line** of the message, because each paragraph gets its
own text direction (J14).

**Backend analogy.** Entity classes registered with the ORM: an unknown type cannot be loaded.

**Where.** Steps 2.1, 2.2. **Docs.** [Nodes (Lexical)](https://lexical.dev/docs/concepts/nodes) · [Document model
(Lexical)](https://lexical.dev/docs/concepts/document-model)

### J4. Commands

**What it is.** A command is a named message inside one editor, such as `FORMAT_TEXT_COMMAND` with the payload
`'bold'`. `editor.dispatchCommand()` sends it; handlers registered with
`editor.registerCommand(command, handler, priority)` get it, highest priority first. A handler that returns `true` says
"done" and the others do not run; `false` passes it on. Keys arrive as commands too (`KEY_ENTER_COMMAND`). This is how
Lalo's rules sit on top of Lexical's: our handler for underline returns `true` and does nothing, so Lexical's own
handler never sees it. `registerCommand` returns a function that removes the handler; a React effect returns it as its
cleanup.

**Backend analogy.** A chain of servlet filters, or a `HandlerInterceptor`: ordered, and each one may stop the request.

**Where.** Steps 2.2, 2.3, 3.1. **Docs.** [Commands (Lexical)](https://lexical.dev/docs/concepts/commands)

### J5. Listeners and transforms

**What they are.** An *update listener* runs after a new state is on the page. It may read, not write; Step 3.2 uses
one to compute the Markdown, the counter and the draft. A *transform* runs **before** the state is final, for each
changed node of a type, and may change it again; it repeats until nothing changes. Lexical uses transforms to normalize
text and links. Rule of thumb: "keep the document in a valid shape" is a transform; "tell the outside world" is a
listener. Writing a transform that always changes something is an endless loop.

**Backend analogy.** A transform is a `BEFORE UPDATE` trigger; an update listener is an after-commit event
(`@TransactionalEventListener(phase = AFTER_COMMIT)`).

**Where.** Step 3.2 (listener); transforms run inside Lexical's link and code extensions (Step 2.2). **Docs.**
[Transforms (Lexical)](https://lexical.dev/docs/concepts/transforms) · [Listeners
(Lexical)](https://lexical.dev/docs/concepts/listeners)

### J6. Extensions

**What they are.** An extension is a plain object made with `defineExtension()`: a name, the nodes it needs, its
configuration, the other extensions it depends on, and a `register` function that adds commands and listeners.
`configExtension(SomeExtension, { … })` changes the settings of a dependency without copying it. One root extension
describes the whole editor, and `LexicalExtensionComposer` builds the editor from it. It must be a **stable** object: a
new object means a new editor and lost text. So far the root extension was a module constant. From F7 each composer
starts with its own text (a draft, or the message to edit), so we create one object per mounted component with
`useState(() => …)`.

**Backend analogy.** Spring Boot starters: auto-configuration with dependencies, and properties to override defaults.

**Where.** Steps 2.2, 3.2. **Docs.** [Extensions (Lexical)](https://lexical.dev/docs/extensions/intro) · [Defining
extensions (Lexical)](https://lexical.dev/docs/extensions/defining-extensions)

### J7. Markdown transformers

**What they are.** A transformer is a small rule object from `@lexical/markdown` that connects one piece of Markdown
with one kind of formatting: `BOLD_STAR` knows that `**` means bold. The package uses the same rules in three places:
while you type (`registerMarkdownShortcuts`: you type the last `*` of `**done**`, the markers disappear and the word is
bold), to import and to export. The *list* decides what is possible: headings, lists and quotes are not in ours, so
`# title` stays text. Undo (Ctrl/Cmd+Z) right after a conversion gives the typed characters back. We use transformers
only for typing (Q1).

**Backend analogy.** A set of Jackson (de)serializers that you register for the types you allow.

**Where.** Step 2.2. **Docs.** [@lexical/markdown](https://lexical.dev/docs/packages/lexical-markdown)

### J8. Writing Markdown is harder than reading it

**What it is.** Two traps. *Escaping*: if somebody types the text `*x*` and means asterisks, the stored text must be
`\*x\*`, or everybody else sees *x* in italics. *Flanking*: CommonMark says that `**` closes bold only when the
characters on both sides fit. In `**«کتاب»**ها` a quote stands before the marker and a letter after it, so it does
**not** close, and no Markdown reader shows bold. Our writer does not try to know all these rules. It writes the
simplest candidate, reads it back with the reader of the timeline, and compares. If the result differs it tries the
next candidate: with escapes; with the punctuation moved out of the bold (`«**کتاب**»ها`); at last without formatting.
The text is therefore always right, and the formatting almost always.

**Backend analogy.** An encoder that decodes its own output before it commits, with the consumer's decoder.

**Where.** Steps 1.2, 1.3. **Docs.** [Flanking delimiter runs
(CommonMark)](https://spec.commonmark.org/0.31.2/#left-flanking-delimiter-run) · [Backslash escapes
(CommonMark)](https://spec.commonmark.org/0.31.2/#backslash-escapes)

### J9. Property-style tests

**What it is.** An example test says "this input gives this output". A property test says "for **every** input, this
statement is true", and tries many generated inputs. Ours: "the text a reader sees equals the text in the editor", for
2,000 random documents built from nasty pieces (`**`, `` ` ``, `[`, Persian words, addresses, emoji). The generator has
a fixed seed, so a failure repeats, and the failure message prints the document. During planning this test found two
bugs that 24 examples did not.

**Backend analogy.** jqwik or QuickCheck; a fuzz test with an invariant instead of "it does not crash".

**Where.** Step 1.3. **Docs.** [What is property-based testing?
(fast-check)](https://fast-check.dev/docs/introduction/what-is-property-based-testing/) (we need no library for this
one)

### J10. IME composition events

**What it is.** An *input method editor* (IME) builds characters from several key presses: Japanese, Chinese and
Korean, and some phone keyboards for every language. While the person is choosing, the text is *provisional*: the
browser fires `compositionstart`, then `compositionupdate` for each change, then `compositionend`. Enter means "take
this candidate", not "send". The key event carries `isComposing: true` during that time, and Lexical has
`editor.isComposing()`. A chat that ignores this sends half-written words. Safari has a known difference (it ends the
composition before the Enter key event); Lexical handles it. We test Chromium only (J15).

**Backend analogy.** An open transaction: until the commit, nobody outside may act on the data.

**Where.** Steps 2.3, 5.2. **Docs.** [CompositionEvent
(MDN)](https://developer.mozilla.org/en-US/docs/Web/API/CompositionEvent) · [KeyboardEvent.isComposing
(MDN)](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/isComposing)

### J11. Clipboard data types

**What it is.** One "copy" puts the same content on the clipboard in several formats, each with a MIME type:
`text/plain`, `text/html`, sometimes a private one such as `application/x-lexical-editor`. The program that pastes
chooses. Any web page can put anything there, for example `text/html` with `<img onerror=…>`, so clipboard HTML is
untrusted input. Lexical tries its private type first, then HTML, then plain text. We configure one place
(`ClipboardImportExtension`) so only plain text is registered (D-18). The same place serves paste
**and** drag and drop. There is no HTML import to attack.

**Backend analogy.** Content negotiation: the client offers several representations, and our endpoint accepts only
`text/plain`.

**Where.** Steps 2.2, 5.2. **Docs.** [ClipboardEvent.clipboardData
(MDN)](https://developer.mozilla.org/en-US/docs/Web/API/ClipboardEvent/clipboardData) · [DataTransfer.getData()
(MDN)](https://developer.mozilla.org/en-US/docs/Web/API/DataTransfer/getData)

### J12. The toolbar pattern: `aria-pressed` and one Tab stop

**What it is.** A formatting button is a *toggle*: it is on or off. Color alone does not tell a screen reader, so the
button has `aria-pressed="true"` or `"false"`, and the person hears "Bold, toggle button, pressed". The accessible name
stays "Bold"; it must not change to "Remove bold", or the state is said twice. The buttons sit in an element with
`role="toolbar"` and a name. A toolbar is **one** Tab stop: only one button has `tabindex="0"`, the others `-1`, and
←/→ move between them ("roving tabindex"). So a keyboard user needs one Tab to pass the toolbar, not six. Two more
details: `mousedown` calls `preventDefault()`, so a click does not take the focus and the selection out of the text;
and the link button opens a dialog, so it has `aria-haspopup="dialog"` and **no** `aria-pressed`.

**Backend analogy.** `aria-pressed` is a status field in the API contract. The color is what one client draws from it.

**Where.** Steps 3.1, 5.1. **Docs.** [Toolbar pattern (APG)](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/) ·
[Button pattern (APG)](https://www.w3.org/WAI/ARIA/apg/patterns/button/) · [aria-pressed
(MDN)](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-pressed)

### J13. The media query `(pointer: coarse)`

**What it is.** CSS and JavaScript can ask what the *main* pointing device is: `fine` (mouse, trackpad) or `coarse`
(finger). `window.matchMedia('(pointer: coarse)').matches` gives the answer, and the object fires `change` when it
changes (a tablet gets a mouse). There is **no** browser API that says "a hardware keyboard is connected"; Q5 is about
that. React reads the value with `useSyncExternalStore` (F5).

**Where.** Steps 3.1, 3.2, 5.2. **Docs.** [pointer
(MDN)](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/pointer) · [Window.matchMedia()
(MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Window/matchMedia)

### J14. Direction per line, and islands inside a line

**What it is.** H4 and H5 (F6) explained bidirectional text for names. Messages need two more tools. *Per line*: in the
editor each line is its own paragraph with `dir="auto"`, so its first strong letter decides. In the message one `<p>`
holds several lines, and the CSS value `unicode-bidi: plaintext` makes the browser decide again for every line.
*Islands*: the text `getUser()` inside a Persian sentence shows as `()getUser`, because the brackets are neutral
characters and follow the Persian text around them. The same CSS on the inline `<code>` or `<a>` makes it an isolated
island with its own direction. It does not change the HTML, so the sanitizer's allowlist stays as it is.

**Backend analogy.** The same as `<bdi>` in H5: quote the identifier, and the text around it cannot change it.

**Where.** Steps 1.4, 5.1, 5.2. **Docs.** [unicode-bidi
(MDN)](https://developer.mozilla.org/en-US/docs/Web/CSS/unicode-bidi) · [dir
(MDN)](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/dir)

### J15. The Chrome DevTools Protocol in a test

**What it is.** Playwright's keyboard cannot start an IME. Chromium can: DevTools talks to the browser over a JSON
protocol (CDP), and Playwright lets a test use it: `context.newCDPSession(page)`, then
`cdp.send('Input.imeSetComposition', { text: 'にほん', … })`. The page then gets real composition events. CDP exists only
in Chromium, so this test runs only there.

**Backend analogy.** A management port (JMX) that a test uses to create a state the public API cannot create.

**Where.** Step 5.2. **Docs.** [Input.imeSetComposition
(CDP)](https://chromedevtools.github.io/devtools-protocol/tot/Input/#method-imeSetComposition) · [CDPSession
(Playwright)](https://playwright.dev/docs/api/class-cdpsession)

### J16. `key` starts a component over, and the store outside React

**What it is.** React keeps a component and its state while its position and its `key` stay the same. A different `key`
throws it away and mounts a new one. We use that on purpose: "new message" and "edit message 42" are two composers with
different keys, so an edit can never change the draft, and undo cannot jump from one text to the other. The draft
itself must live longer than the component, so it is in a small plain TypeScript store in memory
(`shared/lib/drafts.ts`), like the notices of F2. Nothing on the screen shows it, so React does not need to subscribe:
the composer reads it once when it mounts and writes it on every change.

**Backend analogy.** The `key` is a session ID: a new ID gets a clean session. The draft store is an in-process map
that outlives the request.

**Where.** Steps 4.1, 4.3. **Docs.** [Resetting state with a key
(React)](https://react.dev/learn/preserving-and-resetting-state#resetting-state-with-a-key) · [flushSync
(React)](https://react.dev/reference/react-dom/flushSync) (Step 3.1 uses it once)

---

## 4. Design

### 4.1 Modules, files and dependency direction

```mermaid
flowchart TB
    page["app/routes/ConversationPage<br/>knows which message is edited"] --> composer
    page --> timeline
    composer["features/composer<br/>editor/ (Lexical, no React) + ui/"] --> timeline
    composer --> content
    composer --> drafts
    timeline["features/timeline<br/>rows, useMessageChange, lastOwnMessage"] --> content
    app["app/ exits, main.tsx, callback-loader"] --> drafts
    content["shared/content<br/>grammar · parseMessage · writeMessage · SafeHtml"]
    drafts["shared/lib/drafts"]
```

The arrows follow TRD 6.2 (`composer → timeline → …`). The timeline does not import the composer: "Edit" in a row calls
the page, and the page gives the message to the composer. `shared/` imports no feature and does not know Lexical.

| Module | New files | Changed files |
| --- | --- | --- |
| `shared/content` | `message-markdown.ts` (the grammar), `message-doc.ts` (reader), `write-message.ts` (writer), `corpus.test-data.ts` | `markdown.ts`, `index.ts` |
| `shared/lib`, `shared/ui`, `shared/i18n` | `drafts.ts`, `use-coarse-pointer.ts` | `ui/index.ts`, `en.json` |
| `composer/editor` (new folder: Lexical without React) | `message-nodes.ts`, `code-block.ts`, `composer-extension.ts`, `composer-keys.ts`, `active-formats.ts`, `link-edit.ts` | — |
| `composer/ui` | `ComposerToolbar.tsx`, `LinkDialog.tsx`, `MessageComposer.tsx` | `Composer.tsx` (rewritten), `index.ts` |
| `timeline` | — | `model/timeline-window.ts`, `ui/{MessageRow,Timeline,ConversationTimeline}.tsx`, `index.ts`; **removed:** `ui/EditMessageDialog.tsx` |
| `app` | `when-unobserved.ts` | `conversation-exit.ts`, `access-loss.ts`, `routes/{ConversationPage.tsx,callback-loader.ts}`, `main.tsx` |
| styles, tests | `e2e/composer/*`, `e2e/timeline/message-body.spec.ts`, `e2e/support/composer.ts`, `e2e-integration/composer.spec.ts` | `app.css`, `src/test/setup.ts`, three older specs |

### 4.2 Flows

**The way of a message.** One grammar (`message-markdown.ts`) serves the three readers, so they cannot disagree.

```mermaid
flowchart LR
    T["Typing, toolbar,<br/>plain-text paste"] --> N["Lexical nodes"]
    N -->|"$readMessage()"| D["MessageDoc<br/>lines + code blocks"]
    D -->|"writeMessage()"| M["Markdown"]
    M -->|"parseMessage(): same message?"| D
    M -->|"POST or PATCH text"| B[("Backend")]
    B -->|"renderMessageMarkdown()"| H["SafeHtml"]
    B -->|"parseMessage(), $setMessage()"| N
    M --> S["draft store, counter, Send on or off"]
```

**Which candidate the writer takes** (Step 1.3).

```mermaid
stateDiagram-v2
    [*] --> asTyped: text as typed, markers for formats
    asTyped --> [*]: reads back the same
    asTyped --> escaped: differs
    escaped --> [*]: same
    escaped --> angle: differs
    angle --> [*]: same (bare addresses written as <address>)
    angle --> noEdge: differs
    noEdge --> [*]: same (punctuation moved out of the format)
    noEdge --> perLine: differs
    perLine --> [*]: each line alone, joined, text is right
    perLine --> textOnly: text differs
    textOnly --> [*]: no formats, everything escaped (always right)
```

**Edit with ↑** (CHT-14).

```mermaid
sequenceDiagram
    participant K as Composer (new message)
    participant P as ConversationPage
    participant C as Query cache (timeline)
    participant E as Composer (edit, other key)
    participant S as Backend
    K->>K: ↑ and the editor is empty
    K->>P: onEditLast()
    P->>C: lastOwnMessage(window, me): confirmed, not deleted, live end
    P->>E: mount with the Markdown of that message; the row is highlighted
    alt Enter or Save, text changed
        E->>P: onSaveEdit(id, markdown)
        P->>S: useMessageChange: optimistic row, PATCH, version check (F4)
    else Esc, Cancel, or Enter without a change
        E->>P: onCancelEdit()
    end
    P->>K: mount again with the draft; the caret is in the text
```

**Keys in the composer** (Step 2.3). The first line that fits wins.

| Key | Where | What happens |
| --- | --- | --- |
| any key | an IME composes | nothing of ours; the IME gets it |
| Ctrl/Cmd+Enter | everywhere, every device | send (or save) |
| Enter, Shift+Enter | a line that is only ```` ``` ```` or ```` ```sql ```` | a code block opens |
| Enter, Shift+Enter | a last line ```` ``` ```` in a code block | the block closes, the caret goes below it |
| Enter, Shift+Enter | in a code block | a new line that keeps the indentation; Enter after two empty lines leaves the block (Lexical) |
| Shift+Enter | elsewhere | a new line |
| Enter | touch device | a new line |
| Enter | elsewhere | send (or save) |
| ↑ (no other key) | the editor is empty, new message | edit my last message |
| Esc | edit | cancel; in a new message: nothing |
| Ctrl/Cmd+B, I, E, Shift+X, K | selection or caret | bold, italic, code, strikethrough, link dialog |
| Alt+F10 / Esc | text / toolbar | jump to the toolbar / back to the text |

### 4.3 Cache keys read and written

No new query key, mutation key or storage key.

| Key | F7 reads | F7 writes |
| --- | --- | --- |
| `['org', o, 'conversation', id, 'timeline']` | the text to edit; `lastOwnMessage()`; "was it deleted?" (`select`) | through `useMessageChange()` only (F4) |
| `['org', o, 'conversations']` | — | through `useMessageChange()` only (the preview) |
| `lalo.reauth.v1` (session storage, F1) | the draft after a sign-in | the draft at a forced session end (TRD 7.2.5) |

Drafts are not server data, so they are not in TanStack Query (TRD 7.1): `drafts` is a map in memory by organization
and conversation.

### 4.4 UI and copy

One row under the text: six buttons, then the counter (only from 9,000), then Send. The buttons show "B", "I", "S",
"</>", "{ }" and a chain icon; names and tooltips come from `en.json`, with the shortcut in the tooltip ("Bold
(Ctrl+B)", on a Mac "Bold (⌘+B)"). In an edit a line on top says "You are editing a message." with **Cancel**, and Send
becomes **Save**. The row in the timeline gets the accent background.

| Place | Text |
| --- | --- |
| Hint for screen readers | "Enter to send. Shift+Enter for a new line. Up arrow in an empty box to edit your last message. Alt+F10 for formatting." |
| … on a touch device | "Enter for a new line. Use the Send button to send." |
| … in an edit | "Enter to save. Esc to cancel." |
| Counter | "9,120 of 10,000" |
| Near the limit (announced once) | "You are near the limit of 10,000 characters." |
| Above the limit (visible and announced) | "This message is too long. Make it shorter to send it." |
| Toolbar | "Formatting": "Bold", "Italic", "Strikethrough", "Code", "Code block", "Link" |
| Link dialog | "Add a link" / "Edit the link", "Address", "Text", "Remove link", "Enter a web address or an email link, for example https://example.com." |

### 4.5 Performance and bundle

- Typing re-renders React only when Send, the counter or a toolbar button changes: the listener compares before it sets
  state, and the toolbar's snapshot is one number. The timeline does not re-render at all (the draft is not React
  state).
- Each change writes the Markdown once: about 5 ms for a message at the 10,000 limit on a slow machine, under 1 ms for
  a normal one. With CPU throttling 4× on a two-core machine, a key press in a 9,500-character message took 72 ms from
  key to paint, against 64 ms in an empty composer. FQA-03 is measured in F10.
- Bundle (gzip): the composer chunk grows from 74.6 to 109.4 KiB (limit 170), the entry chunk from 156.9 to 158.9 KiB
  (limit 170), and all JavaScript from 368.5 to 406.3 KiB (limit 450, Q15). The composer still loads only with a
  conversation.
- Lexical's Markdown export and import would add about 10 KiB to this chunk; our grammar, reader and writer add about 3
  KiB.

### 4.6 TRD edits after your answers (Step 0.1)

With the recommended options, frontend TRD **0.8.0** changes: 1.3 (F7 status, when the milestone closes); 6.1
(`composer/editor/`, `shared/content` and `shared/lib` additions); 6.3 (an optional folder for a library's code without
React; Q16); 7.1 (drafts: who clears them; Q9); 7.2.5 ("the draft is restored by the callback loader"; Q9); 7.7 ("Edit
and delete": the composer edits, not a dialog; Q2); 7.9 (wait until the old page has let go; forget drafts; Q9, Q13);
8.4 (code and links are islands; one paragraph per line in the composer); 8.5 (the write path: reader, writer, the rule
"the text is always right"; the grammar with exact spaces; the transformer list without `__`; paste; touch rule; keys
of 4.2; Q1, Q3–Q8); 8.8 (the toolbar pattern, Alt+F10, ↑ rule, Esc; Q10, Q11); 10.6 (paste configuration; the link
`title`); 10.7 (no new key); 12.2 (FQ-05 and FQ-11 as you answer Q12 and Q9); FE-ADR-005 and FE-ADR-006 (one grammar
for reading, loading and writing; Lexical's transformers only for typing). `AGENTS.md`: the Lexical row of the version
table; "Write Markdown only with `writeMessage()`". The guide: the F7 decisions and the agent prompt link.

### 4.7 Security and privacy

- **No new HTML sink and no HTML import.** Clipboard HTML and Lexical's private type are refused in one place, for
  paste and drop (J11). The rendered message still goes through markdown-it, DOMPurify and `SafeHtml`.
- **Links.** `toSafeHref()` accepts only `http:`, `https:` and `mailto:` when a link is made by typing, pasting or the
  dialog; the sanitizer checks again when the message is shown. The `title` of a link is always its real address, so a
  sender cannot write a misleading one.
- **Drafts are message text.** They are in memory only, never logged, and cleared at sign-out, at a change of user and
  when access is lost. The one copy in session storage is the documented exception (TRD 7.2.5, 10.7).
- **Logs.** Lexical's `onError` still logs only `error.name`.
- **Dependencies.** Six Lexical packages become direct dependencies. All are MIT, version 0.54.0, and already in
  `package-lock.json` through `@lexical/react`; the license check passes with the same 482 packages.

---

## 5. PR order

Each PR is one branch (`mf7/pr<NN>`), ends with `npm run verify` green and a report in section 9. PR 01 and PR 05 are
larger than 400 lines because of tests; split them at the step borders if you like.

| PR | Title | Main files | Est. lines (tests) | Depends on |
| --- | --- | --- | --- | --- |
| 00 | Answers, packages, strings, and leaving a page cleanly | docs; `package.json`, `en.json`, `app/when-unobserved.ts` | 110 + docs (30) | — |
| 01 | The message format: reader, writer, look | `shared/content/*`, `app.css` | 860 (290) | 00 |
| 02 | The editor without React | `composer/editor/*` | 630 (110) | 01 |
| 03 | The composer: toolbar, links, counter, keys | `composer/ui/{ComposerToolbar,LinkDialog,Composer}.tsx`, `use-coarse-pointer.ts` | 515 (40) | 02 |
| 04 | Drafts and editing | `drafts.ts`, `MessageComposer.tsx`, timeline, `ConversationPage.tsx` | 440 (180) | 03 |
| 05 | End-to-end specs | `e2e/composer/*`, `e2e/timeline/message-body.spec.ts` | 540 (540) | 04 |
| 06 | Integration and milestone close | `e2e-integration/composer.spec.ts`, README, guide, TRD | 65 + docs | 05 |

### 5.1 Work packages for one agent

An agent that implements the whole milestone loads less context when it groups work by the files it touches. The agent
prompt [`prompts/milestone_f7.md`](prompts/milestone_f7.md) runs **unattended** in these five work packages on the
branch `mf7/agent`, one commit each; it decides where the documents do not fit and logs each decision with its effects
([section 9](#9-reports)). Every plan step belongs to exactly one package.

| WP | Title | Plan steps | Ends with |
| --- | --- | --- | --- |
| 1 | Foundations and the message format | 0.1, 0.2, 0.3, 0.4, 1.1, 1.2, 1.3, 1.4 | `npm run verify` |
| 2 | The editor and the composer | 2.1, 2.2, 2.3, 3.1, 3.2 | `npm run verify` |
| 3 | Drafts and editing | 4.1, 4.2, 4.3 | `npm run verify` |
| 4 | End-to-end specs | 5.1, 5.2, 5.3 | `npm run verify` |
| 5 | Integration test and milestone close | 6.1, 6.2 | `npm run verify`, `npm run test:integration` |

---

## 6. Steps

Every step ends with `npm run verify:fast` green. Every PR (or work package, 5.1) ends with `npm run verify` green and
a report in section 9. The code implements the **recommended option** of every question in section 8; a step names the
question where an answer shapes the code.

**How the code is shown.** A new file is one code block whose first line is a comment with its path (that line is not
part of the file). A changed file is a `diff` block that `git apply` accepts; the diffs build on each other in step
order, starting from `main` (`efc95ac`). After the last step the files are exactly the checked ones.

**Where to try things.** Most checks need no backend: run `npm run dev` and open <http://127.0.0.1:3000/dev/preview>.
For the real backend run `make up`, `make run`, then `make seed` in `../lalo-backend`, open <http://127.0.0.1:3000> and
sign in as `mehmet@acme.test` (password `Local-dev-pass-1`). To see Lexical's data for the text you typed, select the
text box in DevTools › Elements and run `$0.__lexicalEditor.getEditorState().toJSON()` in the Console.

### PR 00 — Answers, packages, strings, and leaving a page cleanly (`mf7/pr00`)

#### Step 0.1 — Record your answers in the TRD

**Why.** The TRD wins over the plan (AGENTS.md), and TRD 8.5 says today that we use Lexical's Markdown functions. Your
answers to section 8 change the design text; writing them down before the code keeps the TRD, the plan and the code in
step.

**Concepts.** None new.

**Files.** `docs/TRD.md` (version **0.8.0** and date), `docs/TRD-changelog.md` (a 0.8.0 entry with the effect on
existing code), `AGENTS.md`, `docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` (FQ-05 and FQ-11 in "Open
questions to settle"), this plan (an **Applied** line under each answer).

**Key code.** No code. Checklist:

- Section 4.6 lists the TRD sections for the recommended options. For another option, change the step named in the
  question's **Effect** line first, then write the TRD.
- `AGENTS.md`, version table, Lexical row: "`LexicalExtensionComposer` + `defineExtension` + `RichTextExtension`,
  plain-text paste through `ClipboardImportExtension`" and, under "Do not use": "`LexicalComposer` (deprecated);
  `$convertToMarkdownString` and `$convertFromMarkdownString` (write with `writeMessage()`, read with `parseMessage()`
  from `@/shared/content`)".
- `AGENTS.md`, "Security rules": "Make links only from `toSafeHref()`."

**Tests.** None (documents).

**How to check it yourself.** `git diff -- docs AGENTS.md` shows only the answers. Search the TRD for "F7 Q": every hit
names a question whose answer is recorded here.

**Common mistakes.** Writing the TRD to match the code later (write it now). Committing `docs/plans/prompts/` (git
ignores it on purpose).

**Review checklist.** Version, date and changelog entry; TRD 8.5, FE-ADR-005 and FE-ADR-006 no longer name Lexical's
export and import; every **Applied** line names real sections.

#### Step 0.2 — Name the Lexical packages

**Why.** The new code imports from six more Lexical packages. They are already installed, because `@lexical/react`
depends on them, but importing a package that `package.json` does not name works only by luck.

**Concepts.** None new. (Backend analogy: declare a Maven dependency you use directly, even when it arrives
transitively.)

**Files.** `package.json`, `package-lock.json`.

**Key code.** Exact versions, all 0.54.0: Lexical packages must have the same version. `@lexical/plain-text` goes; it
stays installed through `@lexical/react`, so today's composer still compiles until Step 3.2 replaces it.

```diff
diff --git a/package.json b/package.json
--- a/package.json
+++ b/package.json
@@ -33,10 +33,15 @@
     "verify:fast": "node scripts/verify.mjs --fast"
   },
   "dependencies": {
+    "@lexical/a11y": "0.54.0",
+    "@lexical/clipboard": "0.54.0",
+    "@lexical/code-core": "0.54.0",
     "@lexical/extension": "0.54.0",
     "@lexical/history": "0.54.0",
-    "@lexical/plain-text": "0.54.0",
+    "@lexical/link": "0.54.0",
+    "@lexical/markdown": "0.54.0",
     "@lexical/react": "0.54.0",
+    "@lexical/rich-text": "0.54.0",
     "@tanstack/react-query": "5.108.7",
     "@tanstack/react-virtual": "3.15.1",
     "dompurify": "3.5.1",
```

```diff
diff --git a/package-lock.json b/package-lock.json
--- a/package-lock.json
+++ b/package-lock.json
@@ -8,10 +8,15 @@
       "name": "lalo-web-app",
       "version": "0.1.0",
       "dependencies": {
+        "@lexical/a11y": "0.54.0",
+        "@lexical/clipboard": "0.54.0",
+        "@lexical/code-core": "0.54.0",
         "@lexical/extension": "0.54.0",
         "@lexical/history": "0.54.0",
-        "@lexical/plain-text": "0.54.0",
+        "@lexical/link": "0.54.0",
+        "@lexical/markdown": "0.54.0",
         "@lexical/react": "0.54.0",
+        "@lexical/rich-text": "0.54.0",
         "@tanstack/react-query": "5.108.7",
         "@tanstack/react-virtual": "3.15.1",
         "dompurify": "3.5.1",
```

| Package | Purpose | License | Bundle effect |
| --- | --- | --- | --- |
| `@lexical/rich-text` | formatting in the editor | MIT | the composer chunk grows by 34.8 KiB gzip: these six and our own editor code |
| `@lexical/markdown` | the typing shortcuts only (Q1) | MIT | |
| `@lexical/link`, `@lexical/code-core` | link and code block nodes | MIT | |
| `@lexical/clipboard` | one place that decides what a paste may insert | MIT | |
| `@lexical/a11y` | roving tabindex, Alt+F10 (J12) | MIT | |

Alternatives: TipTap or ProseMirror (FE-ADR-006 decided), or our own shortcuts and toolbar keys (more code to own).

**Tests.** `npm ci` works with the lock file; `npm run check:licenses` still reports 482 packages.

**How to check it yourself.** `npm ci && npm ls @lexical/markdown` shows one version, 0.54.0, both at the top level and
under `@lexical/react` ("deduped").

**Common mistakes.** Running `npm install @lexical/markdown` without the version: `^` ranges or a newer minor version
split Lexical into two copies, and nodes of one copy are unknown to the other ("node is not registered").

**Review checklist.** Only the lines above change in `package-lock.json`: no other version moves.

#### Step 0.3 — The English strings

**Why.** Typed i18n keys make a missing string a compile error, so all F7 strings come first.

**Concepts.** None new.

**Files.** `src/shared/i18n/locales/en.json`.

**Key code.** Section 4.4 shows the texts in context. The counter gets formatted numbers as text (`used`, `max`), not
`count`: `count` is i18next's plural switch.

```diff
diff --git a/src/shared/i18n/locales/en.json b/src/shared/i18n/locales/en.json
--- a/src/shared/i18n/locales/en.json
+++ b/src/shared/i18n/locales/en.json
@@ -118,10 +118,37 @@
   },
   "composer": {
     "label": "Message to {{name}}",
+    "editLabel": "Edit message",
     "placeholder": "Write a message",
     "send": "Send",
-    "hint": "Enter to send. Shift+Enter for a new line.",
-    "offline": "You are offline. Your messages will be sent when you are back online."
+    "save": "Save",
+    "hint": "Enter to send. Shift+Enter for a new line. Up arrow in an empty box to edit your last message. Alt+F10 for formatting.",
+    "touchHint": "Enter for a new line. Use the Send button to send.",
+    "editHint": "Enter to save. Esc to cancel.",
+    "editing": "You are editing a message.",
+    "cancelEdit": "Cancel",
+    "offline": "You are offline. Your messages will be sent when you are back online.",
+    "counter": "{{used}} of {{max}}",
+    "nearLimit": "You are near the limit of 10,000 characters.",
+    "tooLong": "This message is too long. Make it shorter to send it.",
+    "toolbar": "Formatting",
+    "tools": {
+      "bold": "Bold",
+      "italic": "Italic",
+      "strikethrough": "Strikethrough",
+      "code": "Code",
+      "codeBlock": "Code block",
+      "link": "Link"
+    },
+    "link": {
+      "addTitle": "Add a link",
+      "editTitle": "Edit the link",
+      "address": "Address",
+      "text": "Text",
+      "invalid": "Enter a web address or an email link, for example https://example.com.",
+      "save": "Save",
+      "remove": "Remove link"
+    }
   },
   "auth": {
     "signOut": "Sign out",
```

**Tests.** `locales.test.ts` (exists) checks every string.

**How to check it yourself.** `npm test -- locales`. Read the texts aloud: simple English, one idea per sentence
(NFR-15).

**Common mistakes.** Writing "Ctrl+B" into the button name: the shortcut differs on a Mac, so the toolbar builds it
(Step 3.1).

**Review checklist.** No string repeats "Edit message" with another meaning: `composer.editLabel` is the name of the
text box in an edit. The three dialog strings of F4 go in Step 4.3.

#### Step 0.4 — Leave the page before its data goes (Q13)

**Why.** Found while planning. When you leave a group, the app navigates away and then removes the group's cached
data. `router.navigate()` resolves when the *router* has the new address, but React may still show the old page for a
moment, because it renders the change as a low-priority transition. A page that is still mounted sees its data
disappear, asks the server for it, and gets a `404` for a group you just left. On my two-core machine the F6 tests
`GRP-08` and `GRP-09` failed in 9 of 24 runs on today's `main` because of this, and `ID-11` (the same for an
organization) in 4 of 24. On a fast laptop it hides.

**Concepts.** *Query observers* (E1, F4): each mounted `useQuery` registers an observer on the cache entry. "No
observers" means "no component on the screen uses this".

**Files.** `src/app/when-unobserved.ts` (new) and its test; `src/app/conversation-exit.ts`, `src/app/access-loss.ts`.

**Key code.**

```ts
// src/app/when-unobserved.ts
import type { QueryClient, QueryKey } from '@tanstack/react-query';

/**
 * Resolves when no mounted component uses a query under `queryKey` any more. `router.navigate()` resolves when the
 * router has the new location, but React may still show the old page for a moment (it renders the change as a
 * transition). A mounted page that loses its cache entries fetches them again at once, and asks for a conversation or
 * an organization that is gone (TRD 7.9).
 */
export function whenUnobserved(client: QueryClient, queryKey: QueryKey): Promise<void> {
  const cache = client.getQueryCache();
  // Disabled observers count too: they build the entry again when their component renders.
  const observed = () => cache.findAll({ queryKey }).some((q) => q.getObserversCount() > 0);
  if (!observed()) return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(limit);
      stop();
      resolve();
    };
    const stop = cache.subscribe((event) => {
      if (event.type === 'observerRemoved' && !observed()) finish();
    });
    // Never block the exit: another screen may use the entry on purpose.
    const limit = setTimeout(finish, MAX_WAIT_MS);
  });
}
const MAX_WAIT_MS = 1_000;
```

```diff
diff --git a/src/app/conversation-exit.ts b/src/app/conversation-exit.ts
--- a/src/app/conversation-exit.ts
+++ b/src/app/conversation-exit.ts
@@ -15,6 +15,7 @@ import {
   removeConversation,
 } from '@/features/conversations';
 import type { NoticeInput } from '@/shared/lib/notifications';
+import { whenUnobserved } from './when-unobserved';
 
 export interface ConversationExitDeps {
   readonly queryClient: QueryClient;
@@ -59,8 +60,10 @@ export async function leaveConversation(
     );
 
   async function cleanup() {
-    if (conversationInPath(deps.currentPath()) === conversationId)
+    if (conversationInPath(deps.currentPath()) === conversationId) {
       await deps.navigate(`/o/${orgId}`);
+      await whenUnobserved(queryClient, queryKeys.conversation(orgId, conversationId));
+    }
     await queryClient.cancelQueries({ queryKey: queryKeys.conversation(orgId, conversationId) });
     queryClient.removeQueries({ queryKey: queryKeys.conversation(orgId, conversationId) }); // detail, timeline, members
     // A REST page may have confirmed a rejoin while navigation was pending.
```

```diff
diff --git a/src/app/access-loss.ts b/src/app/access-loss.ts
--- a/src/app/access-loss.ts
+++ b/src/app/access-loss.ts
@@ -11,6 +11,7 @@ import {
   type Organization,
 } from '@/shared/api';
 import type { NoticeInput } from '@/shared/lib/notifications';
+import { whenUnobserved } from './when-unobserved';
 
 export interface AccessLossDeps {
   readonly queryClient: QueryClient;
@@ -46,7 +47,10 @@ export function createOrgExit(deps: AccessLossDeps) {
         pages: queryClient.getQueryData<InfiniteData<CursorPage<MyOrganization>>>(queryKeys.orgs())
           ?.pages,
       });
-      if (orgIdInPath(deps.currentPath()) === orgId) await deps.navigate('/orgs');
+      if (orgIdInPath(deps.currentPath()) === orgId) {
+        await deps.navigate('/orgs');
+        await whenUnobserved(queryClient, queryKeys.org(orgId));
+      }
       await queryClient.cancelQueries({ queryKey: queryKeys.org(orgId) });
       queryClient.removeQueries({ queryKey: queryKeys.org(orgId) });
       deps.forgetLastOrg(orgId);
```

**Tests.**

```ts
// src/app/when-unobserved.test.ts
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { whenUnobserved } from './when-unobserved';

afterEach(() => {
  vi.useRealTimers();
});

it('TRD 7.9: waits until the old page has let go of its queries, but never for long', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  await whenUnobserved(client, ['c']); // nobody uses it: at once
  const observe = () =>
    new QueryObserver(client, { queryKey: ['c', 'timeline'], enabled: false }).subscribe(vi.fn());
  const done = vi.fn();
  const first = observe();
  const second = observe();
  void whenUnobserved(client, ['c']).then(done);
  first();
  await vi.advanceTimersByTimeAsync(10);
  expect(done).not.toHaveBeenCalled();
  second();
  await vi.advanceTimersByTimeAsync(0);
  expect(done).toHaveBeenCalledOnce();
  observe(); // never released
  void whenUnobserved(client, ['c']).then(done);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(done).toHaveBeenCalledTimes(2);
  client.clear();
});
```

**How to check it yourself.** `npm run build`, then
`npx playwright test e2e/groups e2e/realtime/events.spec.ts --project=chromium --repeat-each=5`: no "unexpected console
error". By hand: DevTools › Performance › CPU 6× slowdown, Network tab open, leave a group: after the `POST …/leave`
there is no `GET` for that conversation.

**Common mistakes.** Looking only for *active* observers. Our page also has disabled ones (`enabled: false`, "read the
cache, do not fetch"); they build the entry again when the page renders once more.

**Review checklist.** The wait has a limit (1 s), so an exit can never hang. The order of TRD 7.9 is the same: read the
name, leave the page, remove, notify.

### PR 01 — The message format: reader, writer, look (`mf7/pr01`)

No Lexical and no React in this PR. It is a parser, a writer and CSS.

#### Step 1.1 — One grammar for everybody

**Why.** The timeline, the editor and the writer must agree about what `**` means. Today the grammar is a constant
inside `markdown.ts`. It also treats a message like a document: it drops spaces at the start of a line (a nested list
written by hand looks flat), and two spaces before a line end add an empty line, because markdown-it makes a `<br>`
**and** CSS shows the line break (Q3).

**Concepts.** J8. *markdown-it rules*: the parser is a list of small functions; `at()` replaces one, `before()` and
`after()` add one.

**Files.** `src/shared/content/message-markdown.ts` (new), `src/shared/content/markdown.ts`,
`src/shared/content/markdown.test.ts`.

**Key code.**

```ts
// src/shared/content/message-markdown.ts
import MarkdownIt from 'markdown-it';

/**
 * The Markdown grammar of a message (PRD CHT-04, TRD 8.5): bold, italic, strikethrough, inline code, code blocks and
 * links. The timeline renders with it, the editor loads with it, and the writer checks its own output with it, so the
 * three can never disagree about what a message means (F7 Q1).
 */
export type MessageMarkdown = InstanceType<typeof MarkdownIt>;

const RULES = [
  'newline',
  'escape',
  'backticks',
  'emphasis',
  'strikethrough',
  'link',
  'autolink',
  'linkify',
  'fence',
];
const LF = 0x0a;
const BACKSLASH = 0x5c;

/**
 * `exactText: false` is for reading: a percent-encoded address shows decoded ("…/wiki/تهران").
 * `exactText: true` is for editing: every character stays as the sender wrote it.
 */
export function createMessageMarkdown({
  exactText,
}: {
  readonly exactText: boolean;
}): MessageMarkdown {
  const markdown = new MarkdownIt('zero', {
    html: false,
    linkify: true,
    breaks: false, // Keep "\n" in the text; CSS shows it (white-space: pre-wrap). See TRD 8.4.
    typographer: false,
  }).enable(RULES);
  if (exactText) markdown.normalizeLinkText = (url) => url;

  // Chat text is not a document: spaces at the start of a line are the sender's (F7 Q3). markdown-it trims them, so
  // give the inline parser the source lines of the paragraph again …
  markdown.core.ruler.after('block', 'message_lines', (state) => {
    const lines = state.src.split('\n');
    state.tokens.forEach((token) => {
      if (token.type === 'inline' && token.map !== null)
        token.content = lines.slice(token.map[0], token.map[1]).join('\n');
    });
  });
  // … and end a line without trimming it. Two spaces or a backslash before the line end are text, not a second break.
  markdown.inline.ruler.at('newline', (state, silent) => {
    if (state.src.charCodeAt(state.pos) !== LF) return false;
    if (!silent) state.push('softbreak', 'br', 0);
    state.pos += 1;
    return true;
  });
  markdown.inline.ruler.before('escape', 'message_line_end', (state, silent) => {
    const { src, pos } = state;
    if (src.charCodeAt(pos) !== BACKSLASH || src.charCodeAt(pos + 1) !== LF) return false;
    if (!silent) state.pending += '\\';
    state.pos += 1;
    return true;
  });
  return markdown;
}
```

```diff
diff --git a/src/shared/content/markdown.ts b/src/shared/content/markdown.ts
--- a/src/shared/content/markdown.ts
+++ b/src/shared/content/markdown.ts
@@ -1,5 +1,5 @@
 import DOMPurify from 'dompurify';
-import MarkdownIt from 'markdown-it';
+import { createMessageMarkdown } from './message-markdown';
 
 /**
  * Message text → safe HTML (TRD section 8.5, FE-ADR-005).
@@ -17,22 +17,7 @@ import MarkdownIt from 'markdown-it';
  */
 export type SanitizedHtml = string & { readonly __brand: 'SanitizedHtml' };
 
-const markdown = new MarkdownIt('zero', {
-  html: false,
-  linkify: true,
-  breaks: false, // Keep "\n" in the text; CSS shows it (white-space: pre-wrap). See TRD 8.4.
-  typographer: false,
-}).enable([
-  'newline',
-  'escape',
-  'backticks',
-  'emphasis',
-  'strikethrough',
-  'link',
-  'autolink',
-  'linkify',
-  'fence',
-]);
+const markdown = createMessageMarkdown({ exactText: false });
 
 const ALLOWED_TAGS = ['p', 'br', 'strong', 'em', 's', 'code', 'pre', 'a'];
 const ALLOWED_ATTR = ['href', 'title', 'dir', 'target', 'rel'];
@@ -45,9 +30,12 @@ purifier.addHook('afterSanitizeAttributes', (node) => {
     const href = node.getAttribute('href') ?? '';
     if (!SAFE_URL.test(href)) {
       node.removeAttribute('href');
+      node.removeAttribute('title');
     } else {
       node.setAttribute('target', '_blank');
       node.setAttribute('rel', 'noopener noreferrer nofollow');
+      // The whole address, whatever the link text says. It replaces a title that the sender wrote.
+      node.setAttribute('title', href);
     }
   }
   if (node.tagName === 'P' || node.tagName === 'PRE') {
```

**Tests.** Two new tests; the 18 old ones, with the XSS corpus, stay as they are.

```diff
diff --git a/src/shared/content/markdown.test.ts b/src/shared/content/markdown.test.ts
--- a/src/shared/content/markdown.test.ts
+++ b/src/shared/content/markdown.test.ts
@@ -40,6 +40,18 @@ describe('message Markdown (CHT-04)', () => {
     expect(link?.getAttribute('rel')).toBe('noopener noreferrer nofollow');
   });
 
+  it('F7: the title of a link is its full address, never a title that the sender wrote', () => {
+    const link = render('[bank](https://evil.example/x "https://bank.example")').querySelector('a');
+    expect(link?.getAttribute('title')).toBe('https://evil.example/x');
+    expect(render('[x](/relative "t")').querySelector('a')?.hasAttribute('title')).toBe(false);
+  });
+
+  it('F7: spaces at the start and the end of a line are text; they never add a second line break', () => {
+    const html = render('- a\n  - b  \n    c\\\nd');
+    expect(html.querySelector('br')).toBeNull();
+    expect(html.querySelector('p')?.textContent).toBe('- a\n  - b  \n    c\\\nd');
+  });
+
   it('allows mailto links', () => {
     expect(render('[mail](mailto:ines@acme.test)').querySelector('a')?.getAttribute('href')).toBe(
       'mailto:ines@acme.test',
```

**How to check it yourself.** `npm test -- markdown`. In `/dev/preview` send a line with two spaces at its start
(Shift+Enter, two spaces, text): the spaces are visible now. Hover a link: the tooltip shows its real address.

**Common mistakes.** Setting `breaks: true` to "fix" line breaks: then every line break shows twice, because CSS
already shows them.

**Review checklist.** `html: false` and the rule list are unchanged; the sanitizer is unchanged except for `title`; an
unsafe link loses its `title` too.

#### Step 1.2 — Read a message as data

**Why.** The editor needs "this line has a bold word", not an HTML string. The parser already knows it; this step turns
its tokens into a small data structure that is easy to test and knows nothing about Lexical.

**Concepts.** J8; *tokens*: markdown-it first makes a flat list (`strong_open`, `text`, `strong_close`), like a SAX
parser, and the HTML renderer is only one consumer of it.

**Files.** `src/shared/content/message-doc.ts` (new).

**Key code.** Two points to notice. The number of empty lines is not in the tokens, so it comes from `token.map` (the
source line numbers). And an address without `[…](…)` stays plain text: the reader links it anyway, and as text it is
easy to edit.

```ts
// src/shared/content/message-doc.ts
import { createMessageMarkdown } from './message-markdown';

/**
 * A message as data: lines of formatted text and code blocks. It is what the editor and the Markdown on the wire have
 * in common (F7 Q1): `parseMessage()` reads Markdown into it, `writeMessage()` (write-message.ts) turns it into
 * Markdown again. No Lexical and no DOM here, so it is tested as plain functions.
 */
export interface MessageRun {
  readonly text: string; // never contains a line break
  readonly bold: boolean;
  readonly italic: boolean;
  readonly strike: boolean;
  readonly code: boolean;
  /** The address of an explicit link `[text](href)`. A bare address in the text is plain text (null). */
  readonly href: string | null;
}
export type MessageBlock =
  | { readonly kind: 'line'; readonly runs: readonly MessageRun[] }
  | { readonly kind: 'code'; readonly info: string; readonly text: string };
export type MessageDoc = readonly MessageBlock[];

export const PLAIN = {
  bold: false,
  italic: false,
  strike: false,
  code: false,
  href: null,
} as const;

const reader = createMessageMarkdown({ exactText: true });

/** Links that the app opens: the schemes that the sanitizer keeps (TRD 8.5). */
const SAFE_SCHEME = /^(?:https?|mailto):/i;
const HAS_SCHEME = /^[a-z][a-z\d+.-]*:/i;
const LOOKS_LIKE_HOST = /^[^\s/?#@]+\.[^\s/?#@]{2,}(?:[/?#:]|$)/;

/** What a person typed as an address → the address to store, or null when the app would not open it. */
export function toSafeHref(input: string): string | null {
  const trimmed = input.trim();
  if (trimmed === '' || /\s/.test(trimmed)) return null;
  const url = HAS_SCHEME.test(trimmed)
    ? trimmed
    : LOOKS_LIKE_HOST.test(trimmed)
      ? `https://${trimmed}`
      : '';
  if (!SAFE_SCHEME.test(url) || !URL.canParse(url) || !reader.validateLink(url)) return null;
  return url;
}

export function sameHref(a: string | null, b: string | null): boolean {
  return (
    a === b || (a !== null && b !== null && reader.normalizeLink(a) === reader.normalizeLink(b))
  );
}

export function sameFormat(a: MessageRun, b: MessageRun): boolean {
  return (
    a.bold === b.bold &&
    a.italic === b.italic &&
    a.strike === b.strike &&
    a.code === b.code &&
    sameHref(a.href, b.href)
  );
}

/** The bare addresses in a text that the reader turns into links by itself: [start, end) pairs, in order. */
export function bareLinks(text: string): readonly (readonly [number, number])[] {
  const links: [number, number][] = [];
  // markdown-it finds "scheme://" while it reads the line, also after "_" or a letter …
  for (const { index } of text.matchAll(/:\/\//g)) {
    const scheme = /[a-z][a-z\d+.-]{0,9}$/i.exec(text.slice(0, index))?.[0] ?? '';
    const start = index - scheme.length;
    const link = scheme === '' ? null : reader.linkify.matchAtStart(text.slice(start));
    if (link !== null) links.push([start, start + link.url.replace(/\*+$/, '').length]);
  }
  // … and addresses without a scheme ("www.", "name@host") in a second pass.
  for (const link of reader.linkify.match(text) ?? [])
    if (!links.some(([start, end]) => link.index < end && start < link.lastIndex))
      links.push([link.index, link.lastIndex]);
  return links
    .sort((a, b) => a[0] - b[0])
    .filter(([start], i, all) => i === 0 || start >= (all[i - 1]?.[1] ?? 0));
}

export function lineText(runs: readonly MessageRun[]): string {
  return runs.map((run) => run.text).join('');
}

/** The text a reader sees, without formatting. */
export function docText(doc: MessageDoc): string {
  return doc.map((block) => (block.kind === 'code' ? block.text : lineText(block.runs))).join('\n');
}

type Tokens = ReturnType<typeof reader.parse>;

export function parseMessage(text: string): MessageDoc {
  const source = text.replace(/\r\n?/g, '\n').split('\n');
  const doc: MessageBlock[] = [];
  let next = 0; // the first source line that is not in `doc` yet
  const blankLinesUntil = (end: number) => {
    for (; next < end; next++) doc.push(plainLine(source[next] ?? ''));
  };
  for (const token of reader.parse(text, {})) {
    if (token.map === null || (token.type !== 'inline' && token.type !== 'fence')) continue;
    blankLinesUntil(token.map[0]);
    if (token.type === 'fence')
      doc.push({ kind: 'code', info: token.info.trim(), text: token.content.replace(/\n$/, '') });
    else for (const runs of inlineLines(token.children ?? [])) doc.push({ kind: 'line', runs });
    next = token.map[1];
  }
  blankLinesUntil(source.length);
  return doc;
}

function plainLine(text: string): MessageBlock {
  return { kind: 'line', runs: text === '' ? [] : [{ ...PLAIN, text }] };
}

function inlineLines(tokens: Tokens): MessageRun[][] {
  const lines: MessageRun[][] = [[]];
  const depth = { bold: 0, italic: 0, strike: 0 };
  let href: string | null = null;
  const add = (text: string, code: boolean) => {
    const line = lines.at(-1);
    if (text === '' || line === undefined) return;
    const run: MessageRun = {
      text,
      bold: depth.bold > 0,
      italic: depth.italic > 0,
      strike: depth.strike > 0,
      code,
      href,
    };
    // A bare address arrives as a token of its own. It is text, so it joins the text around it.
    const last = line.at(-1);
    if (last !== undefined && sameFormat(last, run))
      line[line.length - 1] = { ...last, text: last.text + text };
    else line.push(run);
  };
  for (const token of tokens) {
    if (token.type === 'text') add(token.content, false);
    else if (token.type === 'code_inline') add(token.content, true);
    else if (token.type === 'softbreak') lines.push([]);
    else if (token.type === 'strong_open' || token.type === 'strong_close')
      depth.bold += token.nesting;
    else if (token.type === 'em_open' || token.type === 'em_close') depth.italic += token.nesting;
    else if (token.type === 's_open' || token.type === 's_close') depth.strike += token.nesting;
    else if (token.type === 'link_open' && token.info !== 'auto')
      href = String(token.attrGet('href') ?? ''); // an address without […](…) stays text
    else if (token.type === 'link_close') href = null;
  }
  return lines;
}
```

**Tests.** With the writer in Step 1.3 (`toSafeHref` too).

**How to check it yourself.** After Step 1.3 add `console.log(JSON.stringify(parseMessage('**سلام** a_b'), null, 1))`
to a test and run it with `npm run test:watch -- message-doc`. Remove it again.

**Common mistakes.** Using `token.content` of a `fence` as it is: it ends with a line break that the person did not
type.

**Review checklist.** `toSafeHref()` never returns another scheme than `http`, `https`, `mailto`; no DOM and no React
here.

#### Step 1.3 — Write a message, and prove it

**Why.** What the sender sees must be what everybody reads. Section 2.7 shows why Lexical's exporter cannot do that
here.

**Concepts.** J8, J9.

**Files.** `src/shared/content/write-message.ts` (new), `src/shared/content/corpus.test-data.ts` (new),
`src/shared/content/message-doc.test.ts` (new), `src/shared/content/index.ts`.

**Key code.** Read it from the top: `writeMessage` splits the document into paragraphs and code blocks;
`writeParagraph` tries candidates; `reads` is the check; `writeLine` opens and closes markers like a stack.

```ts
// src/shared/content/write-message.ts
import {
  bareLinks,
  docText,
  lineText,
  parseMessage,
  PLAIN,
  sameFormat,
  sameHref,
  type MessageDoc,
  type MessageRun,
} from './message-doc';

/**
 * MessageDoc → Markdown (F7 Q1). The rule: what the sender sees in the editor is what everybody reads.
 *
 * Text that needs no escapes goes out exactly as typed ("snake_case", "2 * 3", an address with "_"), because search,
 * previews and other apps see the stored text. The writer does not guess which text is safe: it writes a candidate,
 * reads it back with the reader of the timeline, and takes the first candidate that gives the same message. The last
 * candidate has no formatting and escapes everything, so the TEXT is always right.
 */
export function writeMessage(doc: MessageDoc): string {
  const out: string[] = [];
  let paragraph: (readonly MessageRun[])[] = [];
  const endParagraph = () => {
    if (paragraph.length > 0) out.push(writeParagraph(paragraph));
    paragraph = [];
  };
  for (const block of doc) {
    if (block.kind === 'line' && lineText(block.runs).trim() !== '') {
      paragraph.push(block.runs);
      continue;
    }
    endParagraph();
    out.push(block.kind === 'code' ? writeCode(block.info, block.text) : lineText(block.runs));
  }
  endParagraph();
  return out.join('\n');
}

function writeCode(info: string, text: string): string {
  const fence = '`'.repeat(Math.max(3, longestRun(text) + 1));
  return `${fence}${info.replaceAll('`', '')}\n${text === '' ? '' : `${text}\n`}${fence}`;
}

const longestRun = (text: string): number =>
  Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));

interface Style {
  readonly escape: boolean;
  /** `_` is easier to read next to `**`; `*` also works inside a word. */
  readonly italic: '_' | '*';
  /** Write a bare address as `<address>`, so a marker beside it does not become a part of it. */
  readonly angle: boolean;
}
const STYLES: readonly Style[] = [false, true].flatMap((angle) =>
  [false, true].flatMap((escape) =>
    (['_', '*'] as const).map((italic) => ({ escape, italic, angle })),
  ),
);

type Line = readonly MessageRun[];

function writeParagraph(lines: readonly Line[]): string {
  // 1. Formatting as in the editor. 2. Punctuation at the edge of a format moves out of it: `**«word»**s` is not bold
  // in any Markdown reader (CommonMark "flanking"), `«**word**»s` is.
  for (const variant of [lines, lines.map(withoutEdgePunctuation)]) {
    const whole = firstGood(variant);
    if (whole !== null) return whole;
  }
  // 3. Keep the formatting of the lines that work alone. 4. Text only. 5. Text only, every special
  // character escaped.
  const text = lines.map(lineText).join('\n');
  const alone = lines.map(
    (line) => firstGood([line]) ?? firstGood([withoutEdgePunctuation(line)]) ?? textOnly(line),
  );
  const escaped = lines.map((line) => inlineText(textRun(line), { ...PLAIN_STYLE, escape: true }));
  return (
    [alone.join('\n'), escaped.join('\n')].find((c) => docText(parseMessage(c)) === text) ??
    escapeAll(text)
  );
}

function firstGood(lines: readonly Line[]): string | null {
  const wanted = lines.map(canonical);
  for (const style of STYLES) {
    const text = lines.map((line) => writeLine(canonical(line), style)).join('\n');
    if (reads(text, wanted)) return text;
  }
  return null;
}

/** Does the timeline read `text` as exactly these lines? */
function reads(text: string, wanted: readonly Line[]): boolean {
  const doc = parseMessage(text);
  return (
    doc.length === wanted.length &&
    doc.every(
      (block, i) => block.kind === 'line' && sameLine(canonical(block.runs), wanted[i] ?? []),
    )
  );
}

function sameLine(a: Line, b: Line): boolean {
  return (
    a.length === b.length &&
    a.every((run, i) => {
      const other = b[i];
      return run.text === other?.text && sameFormat(run, other);
    })
  );
}

/** One spelling for equal lines: spaces at the edge of a format are outside it, equal neighbours are one run. */
function canonical(line: Line): Line {
  return merge(moveEdgesOut(line, /\s/u));
}

function withoutEdgePunctuation(line: Line): Line {
  return merge(moveEdgesOut(line, /[\s\p{P}\p{S}]/u));
}

interface Piece {
  readonly run: MessageRun;
  readonly edge: boolean;
}

/** The formats of the nearest piece that is not an edge, to the left (-1) or to the right (1). */
function neighbour(pieces: readonly Piece[], from: number, step: -1 | 1): Omit<MessageRun, 'text'> {
  for (let i = from + step; i >= 0 && i < pieces.length; i += step) {
    const piece = pieces[i];
    if (piece?.edge === false) return piece.run;
  }
  return PLAIN;
}

/** How many UTF-16 units at the start (or the end) of `text` match `edge`. Linear: the text can be 10,000 dashes. */
function edgeLength(chars: readonly string[], edge: RegExp): number {
  let length = 0;
  for (const char of chars) {
    if (!edge.test(char)) break;
    length += char.length;
  }
  return length;
}

/** Give the characters at the start and end of every run that match `edge` only the formats of both neighbours. */
function moveEdgesOut(line: Line, edge: RegExp): Line {
  const pieces = line.flatMap((run): readonly Piece[] => {
    if (run.code) return [{ run, edge: false }];
    const { text } = run;
    const chars = Array.from(text);
    const start = edgeLength(chars, edge);
    const end = Math.max(start, text.length - edgeLength(chars.reverse(), edge));
    return [
      { run: { ...run, text: text.slice(0, start) }, edge: true },
      { run: { ...run, text: text.slice(start, end) }, edge: false },
      { run: { ...run, text: text.slice(end) }, edge: true },
    ].filter((piece) => piece.run.text !== '');
  });
  return pieces.map(({ run, edge: isEdge }, i) => {
    if (!isEdge) return run;
    const before = neighbour(pieces, i, -1);
    const after = neighbour(pieces, i, 1);
    return {
      text: run.text,
      bold: run.bold && before.bold && after.bold,
      italic: run.italic && before.italic && after.italic,
      strike: run.strike && before.strike && after.strike,
      code: false,
      href: sameHref(before.href, after.href) ? run.href : null,
    };
  });
}

function merge(line: Line): Line {
  const out: MessageRun[] = [];
  for (const run of line) {
    const last = out.at(-1);
    if (last !== undefined && sameFormat(last, run))
      out[out.length - 1] = { ...last, text: last.text + run.text };
    else out.push(run);
  }
  return out;
}

interface Mark {
  readonly open: string;
  readonly close: string;
  readonly on: (run: MessageRun) => boolean;
}

function writeLine(line: Line, style: Style): string {
  let out = '';
  const open: Mark[] = [];
  line.forEach((run, i) => {
    // Close from the inside until every open mark still applies to this run.
    while (open.some((mark) => !mark.on(run))) out += open.pop()?.close ?? '';
    // Open the missing marks. The one that lasts longest goes outside.
    const missing = marksOf(run, style).filter(
      (mark) => !open.some((other) => other.open === mark.open),
    );
    const lasts = (mark: Mark) => {
      let end = i;
      while (end < line.length && mark.on(line[end] ?? run)) end++;
      return end;
    };
    for (const mark of missing.sort((a, b) => lasts(b) - lasts(a))) {
      out += mark.open;
      open.push(mark);
    }
    out += run.code ? codeSpan(run.text) : inlineText(run, style);
  });
  while (open.length > 0) out += open.pop()?.close ?? '';
  return out;
}

function marksOf(run: MessageRun, style: Style): Mark[] {
  const marks: Mark[] = [];
  const { href } = run;
  if (href !== null)
    marks.push({ open: '[', close: `](${writeHref(href)})`, on: (r) => sameHref(r.href, href) });
  if (run.bold) marks.push({ open: '**', close: '**', on: (r) => r.bold });
  if (run.strike) marks.push({ open: '~~', close: '~~', on: (r) => r.strike });
  if (run.italic) marks.push({ open: style.italic, close: style.italic, on: (r) => r.italic });
  return marks;
}

function inlineText(run: MessageRun, style: Style): string {
  const { text } = run;
  if (run.href !== null) return style.escape ? escapeText(text) : text;
  let out = '';
  let from = 0;
  for (const [start, end] of bareLinks(text)) {
    const address = text.slice(start, end);
    out += style.escape ? escapeText(text.slice(from, start)) : text.slice(from, start);
    out += style.angle && /^[a-z][a-z\d+.-]*:/i.test(address) ? `<${address}>` : address;
    from = end;
  }
  const tail = text.slice(from);
  return out + (style.escape ? escapeText(tail) : tail);
}

const PLAIN_STYLE: Style = { escape: false, italic: '_', angle: false };
const textRun = (line: Line): MessageRun => ({ ...PLAIN, text: lineText(line) });

function textOnly(line: Line): string {
  const plain = textRun(line);
  const text = STYLES.map((style) => inlineText(plain, style)).find(
    (candidate) => docText(parseMessage(candidate)) === plain.text,
  );
  return text ?? escapeAll(plain.text);
}

const escapeText = (text: string): string => text.replace(/[\\`*_~[\]<]/g, '\\$&');
/** Also breaks "scheme://" apart: the address is not a link any more, but the text is right in every case. */
const escapeAll = (text: string): string => escapeText(text).replace(/:(?=\/\/)/g, '\\:');

const writeHref = (href: string): string =>
  href
    .replace(/\s/g, (space) => encodeURIComponent(space))
    .replace(/[\\()<>]|&(?=#?\w+;)/g, '\\$&');

function codeSpan(text: string): string {
  const fence = '`'.repeat(longestRun(text) + 1);
  // The reader takes one space off each end, so a text with a backtick or a space at both ends gets one more.
  const spaces = text.startsWith(' ') && text.endsWith(' ') && text.trim() !== '';
  const pad = spaces || text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return fence + pad + text + pad + fence;
}
```

```diff
diff --git a/src/shared/content/index.ts b/src/shared/content/index.ts
--- a/src/shared/content/index.ts
+++ b/src/shared/content/index.ts
@@ -1,3 +1,13 @@
 export { renderMessageMarkdown, sanitizeHtml, type SanitizedHtml } from './markdown';
 export { MessageText } from './MessageText';
 export { SafeHtml } from './SafeHtml';
+// F7: the message as data, for the editor
+export {
+  docText,
+  parseMessage,
+  toSafeHref,
+  type MessageBlock,
+  type MessageDoc,
+  type MessageRun,
+} from './message-doc';
+export { writeMessage } from './write-message';
```

**Tests.** The corpus is shared with the editor test of Step 2.2.

```ts
// src/shared/content/corpus.test-data.ts
/** The Markdown round-trip corpus of milestone F7: Persian, mixed lines, code, and text that only looks like Markdown. */
export const CORPUS = [
  'Hello',
  '**bold** _italic_ ~~gone~~ `code`',
  '**bold and _italic_** together',
  '***both***',
  'سلام! جلسه‌ی فردا ساعت ۱۰ صبح است.',
  'لطفاً فایل `release-plan.md` را بررسی کن.',
  '**سلام** دنیا، این «کتاب» خوب است',
  'خط اول به فارسی\nSecond line in English\nخط سوم',
  'من با API نسخه‌ی **v1** کار می‌کنم',
  'use snake_case_name and __init__.py',
  '2 * 3 * 4 = 24, a < b && c > d',
  'C:\\temp\\new and a trailing \\\nnext line',
  'see https://x.example/a_b_c?d=1&e=2_3 now',
  'https://fa.wikipedia.org/wiki/%D8%AA%D9%87%D8%B1%D8%A7%D9%86',
  '[the _docs_](https://x.example/a_(b)) and [two](mailto:a@x.example)',
  'Query:\n```sql\nSELECT id -- پیام\n\n  FROM t;\n```\nDone',
  '````\n```\nnested\n```\n````',
  '`` a`b `` and ` `',
  'a\n\n\n\nb',
  '- one\n  - two\n    - three',
  '  leading and trailing  \n next',
  '&amp; &#65; <b>x</b> <!-- y -->',
  '👍🏽 👨‍👩‍👧 é e\u0301',
  '| a | b |\n|---|---|\n# title\n> quote\n1. item',
] as const;
```

```ts
// src/shared/content/message-doc.test.ts
import { describe, expect, it } from 'vitest';
import { CORPUS } from './corpus.test-data';
import { renderMessageMarkdown } from './markdown';
import {
  docText,
  parseMessage,
  PLAIN,
  toSafeHref,
  type MessageDoc,
  type MessageRun,
} from './message-doc';
import { writeMessage } from './write-message';

type Format = Partial<Omit<MessageRun, 'text'>>;
const run = (text: string, format: Format = {}): MessageRun => ({ ...PLAIN, ...format, text });
const line = (...runs: MessageRun[]): MessageDoc => [{ kind: 'line', runs }];
const B = { bold: true };
const I = { italic: true };

/** What a reader sees: the text of every rendered block, one block per line group. */
function renderedText(markdown: string): string {
  const container = document.createElement('div');
  container.innerHTML = renderMessageMarkdown(markdown);
  return [...container.children].map((block) => block.textContent.replace(/\n$/, '')).join('\n');
}
const withoutBlankLines = (text: string) =>
  text
    .split('\n')
    .filter((part) => part.trim() !== '')
    .join('\n');

describe('F7: message Markdown round trip (CHT-04)', () => {
  it.each(CORPUS)('CHT-04: %j → editor document → Markdown reads the same', (markdown) => {
    const doc = parseMessage(markdown);
    const written = writeMessage(doc);
    expect(parseMessage(written)).toEqual(doc);
    expect(docText(parseMessage(written))).toBe(docText(doc));
  });

  it.each(CORPUS.filter((text) => !text.includes('%D8')))(
    'CHT-04: %j shows the same text as the editor',
    (markdown) => {
      const doc = parseMessage(markdown);
      expect(withoutBlankLines(renderedText(writeMessage(doc)))).toBe(
        withoutBlankLines(docText(doc)),
      );
    },
  );

  it('CHT-04: plain text is sent as typed when the reader shows it unchanged', () => {
    for (const text of [
      'use snake_case_name',
      '2 * 3 * 4',
      'see https://x.example/a_b_c',
      'C:\\temp',
      'a [ ] b',
      '  indented',
    ])
      expect(writeMessage(line(run(text)))).toBe(text);
  });

  it('CHT-04: text that looks like Markdown is escaped, so it shows as typed', () => {
    expect(writeMessage(line(run('**not bold**')))).toBe('\\*\\*not bold\\*\\*');
    expect(writeMessage(line(run('[a](https://x.example)')))).toBe('\\[a\\](https://x.example)');
    const fence: MessageDoc = ['```', 'x', '```'].map((text) => ({
      kind: 'line',
      runs: [run(text)],
    }));
    expect(docText(parseMessage(writeMessage(fence)))).toBe('```\nx\n```');
    expect(parseMessage(writeMessage(fence)).every((block) => block.kind === 'line')).toBe(true);
  });

  it('CHT-04: formats that overlap, touch or sit inside a word', () => {
    const cases: [MessageDoc, string][] = [
      [line(run('a'), run(' b ', B), run('c')), 'a **b** c'],
      [line(run('x', B), run('y', { ...B, ...I })), '**x*y***'],
      [line(run('un', I), run('believable')), '*un*believable'],
      [line(run('a', B), run('b', { ...B, code: true })), '**a`b`**'],
      [
        line(run('see ', B), run('docs', { ...B, href: 'https://x.example' })),
        '**see [docs](https://x.example)**',
      ],
    ];
    for (const [doc, markdown] of cases) {
      expect(writeMessage(doc)).toBe(markdown);
      expect(parseMessage(markdown)).toEqual(parseMessage(writeMessage(doc)));
    }
  });

  it('CHT-04: bold on a quoted Persian word keeps the text and moves the quotes out of the bold', () => {
    const doc = line(run('این '), run('«کتاب»', B), run('ها خوب است'));
    expect(writeMessage(doc)).toBe('این «**کتاب**»ها خوب است');
  });

  it('CHT-04: a format over two lines is written per line and reads the same', () => {
    const doc = parseMessage('**one\ntwo**');
    expect(doc).toEqual([
      { kind: 'line', runs: [run('one', B)] },
      { kind: 'line', runs: [run('two', B)] },
    ]);
    expect(writeMessage(doc)).toBe('**one\ntwo**'.replace('\n', '**\n**'));
  });
});

/** Small seeded generator, so a failure repeats (the same one as in mocks/sample-data.ts). */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const PIECES = [
  'word',
  'سلام',
  'کتاب‌ها',
  '«',
  '»',
  '(',
  ')',
  '"',
  ' ',
  ' ',
  '  ',
  '*',
  '**',
  '_',
  '__',
  '~~',
  '`',
  '```',
  '[',
  ']',
  '](',
  '\\',
  '<',
  '>',
  '&amp;',
  '!',
  '،',
  '.',
  ':',
  '😀',
  'é',
  'https://x.example/a_b*c',
  'www.x.example',
  'a@x.example',
  '1.',
  '#',
  '\t',
] as const;

function randomDoc(random: () => number): MessageDoc {
  const pick = <T>(items: readonly [T, ...T[]] | readonly T[]): T => {
    const item = items[Math.floor(random() * items.length)];
    if (item === undefined) throw new Error('empty list');
    return item;
  };
  const text = () =>
    Array.from({ length: 1 + Math.floor(random() * 5) }, () => pick(PIECES)).join('');
  return Array.from({ length: 1 + Math.floor(random() * 4) }, () => {
    const kind = random();
    if (kind < 0.1) return { kind: 'code', info: pick(['', 'sql']), text: `${text()}\n${text()}` };
    if (kind < 0.2) return { kind: 'line', runs: [] };
    return {
      kind: 'line',
      runs: Array.from({ length: 1 + Math.floor(random() * 4) }, () => {
        const code = random() < 0.15;
        return run(text(), {
          bold: random() < 0.3,
          italic: random() < 0.3,
          strike: random() < 0.15,
          code,
          href: random() < 0.1 ? 'https://x.example/q?a=1&b=(2)' : null,
        });
      }),
    };
  });
}

it('CHT-04: 2,000 random documents: the text a reader sees is always the text in the editor', () => {
  const random = seeded(7);
  for (let i = 0; i < 2_000; i++) {
    const doc = randomDoc(random);
    const written = writeMessage(doc);
    expect(docText(parseMessage(written)), JSON.stringify({ doc, written })).toBe(docText(doc));
    // Writing what was read changes nothing any more: editing without a change keeps the message.
    expect(docText(parseMessage(writeMessage(parseMessage(written))))).toBe(docText(doc));
  }
});

describe('toSafeHref (TRD 10.6)', () => {
  it.each([
    ['https://x.example/a', 'https://x.example/a'],
    [' x.example/docs ', 'https://x.example/docs'],
    ['mailto:a@x.example', 'mailto:a@x.example'],
    ['HTTP://x.example', 'HTTP://x.example'],
    ['javascript:alert(1)', null],
    ['JaVaScRiPt:alert(1)', null],
    ['data:text/html,x', null],
    ['vbscript:x', null],
    ['not a link', null],
    ['word', null],
    ['', null],
    ['https://', null],
  ])('%j → %j', (input, expected) => {
    expect(toSafeHref(input)).toBe(expected);
  });
});
```

**How to check it yourself.** `npm test -- message-doc` (65 tests). Then break it on purpose: let the function `reads`
start with `if (text !== '') return true;`. Four tests fail, and the property test prints the document that shows why
the check exists.

**Common mistakes.** Escaping everything "to be safe": the message looks right, but search for `snake_case` finds
nothing, because the stored text is `snake\_case`. Making the generator random without a seed: a failure that you
cannot repeat.

**Review checklist.** Every path ends in a candidate that was read back, or in `escapeAll`. No regular expression with
nested repetition on user text (the text can be 10,000 characters). The test names carry `CHT-04`.

#### Step 1.4 — The look of a message, shared with the composer

**Why.** Code, code blocks and links should look the same while you write and after you send. And two things are wrong
today: in a Persian sentence `getUser()` shows as `()getUser`, and inline code disappears on a hovered row, because
both have the same gray.

**Concepts.** J14.

**Files.** `src/styles/app.css`.

**Key code.**

```diff
diff --git a/src/styles/app.css b/src/styles/app.css
--- a/src/styles/app.css
+++ b/src/styles/app.css
@@ -71,14 +71,25 @@
   .message-body p + p {
     margin-block-start: 0.5rem;
   }
-  .message-body code {
+  .message-body > :first-child {
+    margin-block-start: 0;
+  }
+  .message-body > :last-child {
+    margin-block-end: 0;
+  }
+  /* The same look in the message and in the composer (what you write is what they read). */
+  .message-body code,
+  .composer-code {
+    border: 1px solid var(--color-line);
     border-radius: 0.25rem;
     background: var(--color-surface-muted);
     padding-inline: 0.25rem;
     font-family: var(--font-mono);
     font-size: 0.875em;
   }
-  .message-body pre {
+  .message-body pre,
+  .composer-code-block {
+    display: block;
     margin-block: 0.25rem;
     border: 1px solid var(--color-line);
     border-radius: 0.5rem;
@@ -90,20 +101,51 @@
     text-align: start;
     font-family: var(--font-mono);
     font-size: 0.8125rem;
+    line-height: 1.5;
+    tab-size: 4;
   }
   .message-body pre code {
+    border: 0;
     background: none;
     padding: 0;
     font-size: inherit;
   }
-  .message-body a {
+  .message-body a,
+  .composer-link {
     color: var(--color-accent);
     text-decoration: underline;
+    text-underline-offset: 0.15em;
+  }
+  .message-body a:hover {
+    color: var(--color-accent-strong);
+    text-decoration-thickness: 2px;
+  }
+  /*
+   * Code and addresses inside a sentence are islands with their own direction. Without this, "getUser()" in a Persian
+   * line shows as "()getUser" (TRD 8.4).
+   */
+  .message-body p code,
+  .message-body a,
+  .composer-code,
+  .composer-link {
+    unicode-bidi: plaintext;
   }
 
-  /* Lexical composer paragraphs. Lexical sets dir="auto" on each paragraph. */
-  .composer-paragraph {
+  /* Lines of the composer. Lexical sets dir="auto" on each line and on each code block. */
+  .composer-text {
+    overflow-wrap: anywhere;
+  }
+  .composer-line {
     margin: 0;
     text-align: start;
   }
+  .composer-bold {
+    font-weight: bolder;
+  }
+  .composer-italic {
+    font-style: italic;
+  }
+  .composer-strike {
+    text-decoration: line-through;
+  }
 }
```

**Tests.** `e2e/timeline/message-body.spec.ts` in Step 5.1 measures the character order and the width; `check:rtl` runs
on the CSS.

**How to check it yourself.** `/dev/preview`: send `` تابع `getUser()` را ببین `` with today's composer. The brackets
are at the right end of the code, not at the left. Narrow the window to 360 px: no horizontal scroll bar.

**Common mistakes.** `direction: ltr` on code: Persian comments in code then read in the wrong order. `plaintext`
decides per line.

**Review checklist.** Only tokens, no raw colors; logical properties only; `.composer-*` classes are used from Step 2.2
on.

### PR 02 — The editor without React (`mf7/pr02`)

A new folder `src/features/composer/editor/` for code that knows Lexical but not React. Nothing changes on the screen
yet.

#### Step 2.1 — Lexical nodes ↔ message data, and code blocks

**Why.** Loading a message or a draft creates nodes; sending reads them. Code blocks need three operations that Lexical
does not have: open with ```` ``` ```` and Enter, close the same way, and the toolbar toggle.

**Concepts.** J2, J3.

**Files.** `src/features/composer/editor/message-nodes.ts`, `src/features/composer/editor/code-block.ts` (both new).

**Key code.**

```ts
// src/features/composer/editor/message-nodes.ts
import { $createCodeNode, $isCodeNode } from '@lexical/code-core';
import { $createLinkNode, $isLinkNode } from '@lexical/link';
import {
  $createParagraphNode,
  $createTabNode,
  $createTextNode,
  $generateNodesFromRawText,
  $getRoot,
  $isElementNode,
  $isLineBreakNode,
  $isTextNode,
  type ElementNode,
  type LexicalNode,
} from 'lexical';
import { type MessageDoc, type MessageRun, parseMessage, writeMessage } from '@/shared/content';

/**
 * Lexical nodes ↔ MessageDoc (F7 Q1). One paragraph node is one line, so Lexical gives every line its own dir="auto"
 * (TRD 8.4). The `$` prefix is Lexical's convention: call these only inside `editor.update()` or `editor.read()`.
 */
export function $readMessage(): MessageDoc {
  return $getRoot()
    .getChildren()
    .flatMap((block): MessageDoc => {
      if ($isCodeNode(block))
        return [{ kind: 'code', info: block.getLanguage() ?? '', text: block.getTextContent() }];
      return $isElementNode(block) ? $lines(block).map((runs) => ({ kind: 'line', runs })) : [];
    });
}

function $lines(block: ElementNode): MessageRun[][] {
  const lines: MessageRun[][] = [[]];
  const visit = (nodes: readonly LexicalNode[], href: string | null) => {
    for (const node of nodes) {
      if ($isLineBreakNode(node)) lines.push([]);
      else if ($isTextNode(node))
        lines.at(-1)?.push({
          text: node.getTextContent(),
          bold: node.hasFormat('bold'),
          italic: node.hasFormat('italic'),
          strike: node.hasFormat('strikethrough'),
          code: node.hasFormat('code'),
          href,
        });
      else if ($isLinkNode(node)) visit(node.getChildren(), node.getURL());
      else if ($isElementNode(node)) visit(node.getChildren(), href);
    }
  };
  visit(block.getChildren(), null);
  return lines;
}

/** Replace the content of the editor. An empty message is one empty paragraph: the caret needs a place. */
export function $setMessage(doc: MessageDoc): void {
  const root = $getRoot();
  root.clear();
  for (const block of doc) {
    if (block.kind === 'code') {
      const code = $createCodeNode(block.info === '' ? undefined : block.info);
      root.append(code.append(...$generateNodesFromRawText(block.text)));
    } else root.append($createParagraphNode().append(...$inline(block.runs)));
  }
  if (root.isEmpty()) root.append($createParagraphNode());
}

function $inline(runs: readonly MessageRun[]): LexicalNode[] {
  const nodes: LexicalNode[] = [];
  for (const run of runs) {
    const text = $textNodes(run);
    const last = nodes.at(-1);
    if (run.href === null) nodes.push(...text);
    else if ($isLinkNode(last) && last.getURL() === run.href) last.append(...text);
    else nodes.push($createLinkNode(run.href).append(...text));
  }
  return nodes;
}

function $textNodes(run: MessageRun): LexicalNode[] {
  return run.text
    .split(/(\t)/)
    .filter((part) => part !== '')
    .map((part) => {
      const node = part === '\t' ? $createTabNode() : $createTextNode(part);
      if (run.bold) node.toggleFormat('bold');
      if (run.italic) node.toggleFormat('italic');
      if (run.strike) node.toggleFormat('strikethrough');
      if (run.code) node.toggleFormat('code');
      return node;
    });
}

/** The Markdown to send. */
export const $getMarkdown = (): string => writeMessage($readMessage());
/** Load Markdown: a draft, or a message to edit. */
export const $setMarkdown = (markdown: string): void => {
  $setMessage(parseMessage(markdown));
};
```

```ts
// src/features/composer/editor/code-block.ts
import { $createCodeNode, $isCodeNode, type CodeNode } from '@lexical/code-core';
import {
  $createParagraphNode,
  $createTextNode,
  $generateNodesFromRawText,
  $getSelection,
  $isElementNode,
  $isParagraphNode,
  $isRangeSelection,
  type ElementNode,
} from 'lexical';

/** The code block that holds the caret, or null. Code blocks are always children of the root. */
export function $currentCodeBlock(): CodeNode | null {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return null;
  const block = selection.anchor.getNode().getTopLevelElement();
  return $isCodeNode(block) ? block : null;
}

/** The toolbar's "Code block": the selected lines become one block, or a block becomes lines again. */
export function $toggleCodeBlock(): void {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return;
  const blocks = [...new Set(selection.getNodes().map((node) => node.getTopLevelElement()))].filter(
    (block): block is ElementNode => $isElementNode(block),
  );
  const first = blocks[0];
  if (first === undefined) return;
  const text = blocks.map((block) => block.getTextContent()).join('\n');
  if (blocks.every((block) => $isCodeNode(block))) {
    const lines = text.split('\n').map((line) => {
      const paragraph = $createParagraphNode();
      return line === '' ? paragraph : paragraph.append($createTextNode(line));
    });
    for (const line of lines) first.insertBefore(line);
    lines.at(-1)?.selectEnd();
  } else {
    const code = $createCodeNode();
    first.insertBefore(code);
    code.append(...$generateNodesFromRawText(text)).selectEnd();
  }
  for (const block of blocks) block.remove();
}

const OPENING_FENCE = /^```([\w+#.-]*)$/;

/** Enter on a line that is only "```" or "```sql": open a code block there. */
export function $openFence(): boolean {
  const selection = $getSelection();
  if (!$isRangeSelection(selection) || !selection.isCollapsed()) return false;
  const line = selection.anchor.getNode().getTopLevelElement();
  if (!$isParagraphNode(line)) return false;
  const match = OPENING_FENCE.exec(line.getTextContent());
  if (match === null) return false;
  const code = $createCodeNode(match[1] === '' ? undefined : match[1]);
  line.replace(code);
  code.select();
  return true;
}

/** Enter after a last line "```" inside a code block: close the block and go on below it. */
export function $closeFence(): boolean {
  const code = $currentCodeBlock();
  if (code === null) return false;
  const text = code.getTextContent();
  const end = /(?:^|\n)```$/.exec(text);
  if (end === null) return false;
  const paragraph = $createParagraphNode();
  code.insertAfter(paragraph);
  code.clear().append(...$generateNodesFromRawText(text.slice(0, end.index)));
  paragraph.select();
  return true;
}
```

**Tests.** With the extension in Step 2.2.

**How to check it yourself.** `npx tsc -b` compiles it. The behavior comes with Step 2.2.

**Common mistakes.** Calling a `$` function outside `update()` or `read()`: Lexical throws "Unable to find an active
editor". Putting a whole message into one paragraph with line breaks: then the first line decides the direction of all
lines.

**Review checklist.** `$readMessage()` handles every node that can exist (text, tab, line break, link, code) and skips
nothing silently; every function that needs an open transaction starts with `$`.

#### Step 2.2 — The composer extension: what the editor can do

**Why.** One object says which formats, shortcuts and paste types exist. Everything that is not listed is impossible.

**Concepts.** J4, J6, J7, J11.

**Files.** `src/features/composer/editor/composer-extension.ts` (new),
`src/features/composer/editor/message-nodes.test.ts` (new).

**Key code.** Notes: `SAFE_LINK` is Lexical's link rule with our address check. `INSERT_LINE_BREAK_COMMAND` becomes
"new paragraph", so Shift+Enter gives every line its own direction. In the clipboard configuration, functions are added
on top of Lexical's; `() => false` means "not handled", and Lexical goes on to the next type.

```ts
// src/features/composer/editor/composer-extension.ts
import { FocusManagerExtension, RovingTabIndexExtension } from '@lexical/a11y';
import { ClipboardImportExtension } from '@lexical/clipboard';
import { CodeExtension } from '@lexical/code-core';
import { ClearEditorExtension, KeyboardShortcutsExtension } from '@lexical/extension';
import { HistoryExtension } from '@lexical/history';
import { $createLinkNode, LinkExtension } from '@lexical/link';
import {
  BOLD_ITALIC_STAR,
  BOLD_STAR,
  CODE,
  INLINE_CODE,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  LINK,
  registerMarkdownShortcuts,
  STRIKETHROUGH,
  type TextMatchTransformer,
  type Transformer,
} from '@lexical/markdown';
import { RichTextExtension } from '@lexical/rich-text';
import {
  $createTextNode,
  $isRangeSelection,
  COMMAND_PRIORITY_HIGH,
  configExtension,
  CONTROL_OR_META,
  createCommand,
  defineExtension,
  FORMAT_TEXT_COMMAND,
  INSERT_LINE_BREAK_COMMAND,
  INSERT_PARAGRAPH_COMMAND,
  KEY_DOWN_COMMAND,
  mergeRegister,
  type KeyboardShortcut,
  type LexicalCommand,
  type LexicalEditor,
  type TextFormatType,
} from 'lexical';
import { toSafeHref } from '@/shared/content';
import { $currentCodeBlock } from './code-block';
import { $setMarkdown } from './message-nodes';

/** Ctrl/Cmd+K and the toolbar button open the link dialog (ui/LinkDialog.tsx listens). */
export const OPEN_LINK_DIALOG_COMMAND: LexicalCommand<undefined> = createCommand(
  'OPEN_LINK_DIALOG_COMMAND',
);

/** `[text](address)` typed by hand. Only addresses that the app opens become links; the rest stays text. */
const SAFE_LINK: TextMatchTransformer = {
  ...LINK,
  replace: (node, match) => {
    const href = toSafeHref(match[2] ?? match[3] ?? '');
    if (href === null) return;
    const link = $createLinkNode(href);
    link.append($createTextNode(match[1] ?? '').setFormat(node.getFormat()));
    node.replace(link);
    link.selectEnd();
  },
};

/**
 * The restricted list (TRD 8.5): what a person can type and nothing else. No headings, lists, quotes or images.
 * `__bold__` is missing on purpose: names such as `__init__` stay as typed (F7 Q8).
 */
export const MESSAGE_TRANSFORMERS: Transformer[] = [
  CODE,
  INLINE_CODE,
  BOLD_ITALIC_STAR,
  BOLD_STAR,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  STRIKETHROUGH,
  SAFE_LINK,
];

const ALLOWED_FORMATS: ReadonlySet<TextFormatType> = new Set([
  'bold',
  'italic',
  'strikethrough',
  'code',
]);

/** Lalo's own rules on top of Lexical's rich text. */
const MessageRulesExtension = defineExtension({
  name: '@lalo/message-rules',
  dependencies: [RichTextExtension, CodeExtension, LinkExtension],
  register: (editor) =>
    mergeRegister(
      registerMarkdownShortcuts(editor, MESSAGE_TRANSFORMERS),
      // Lexical binds Ctrl/Cmd+U to underline, and the macOS menu has more. The wire format has only four formats, and
      // a code block has none.
      editor.registerCommand(
        FORMAT_TEXT_COMMAND,
        (format) => !ALLOWED_FORMATS.has(format) || $currentCodeBlock() !== null,
        COMMAND_PRIORITY_HIGH,
      ),
      // Every line is a paragraph, so every line gets its own direction (TRD 8.4). Code keeps line breaks.
      editor.registerCommand(
        INSERT_LINE_BREAK_COMMAND,
        () =>
          $currentCodeBlock() === null &&
          editor.dispatchCommand(INSERT_PARAGRAPH_COMMAND, undefined),
        COMMAND_PRIORITY_HIGH,
      ),
    ),
});

/** Lexical matches the key, also on a Persian or Russian keyboard layout; `run` does the work. */
const shortcut = (
  key: string,
  run: (editor: LexicalEditor) => boolean,
  shiftKey = false,
): KeyboardShortcut => ({
  key,
  modifiers: { ...CONTROL_OR_META, shiftKey },
  command: KEY_DOWN_COMMAND, // the type needs a command; $dispatch runs instead of it
  $dispatch: (_command, event, _next, editor) => {
    event.preventDefault(); // Ctrl+E and Ctrl+K belong to the address bar in some browsers
    return run(editor);
  },
});
const formatKey = (key: string, format: TextFormatType, shiftKey = false) =>
  shortcut(key, (editor) => editor.dispatchCommand(FORMAT_TEXT_COMMAND, format), shiftKey);

/**
 * One editor = one extension object. `initialMarkdown` is a draft or the message to edit; it is read once, when
 * the editor is created. Create the object once per mounted composer (useState), or the text is lost.
 */
export function createComposerExtension(initialMarkdown: string) {
  return defineExtension({
    name: '@lalo/composer',
    namespace: 'lalo-composer',
    theme: {
      paragraph: 'composer-line',
      code: 'composer-code-block',
      link: 'composer-link',
      text: {
        bold: 'composer-bold',
        italic: 'composer-italic',
        strikethrough: 'composer-strike',
        code: 'composer-code',
      },
    },
    onError: (error: Error) => {
      // Lexical errors are bugs. Report the error type only, never the text.
      console.error('Composer error', error.name);
    },
    $initialEditorState: () => {
      $setMarkdown(initialMarkdown);
    },
    dependencies: [
      MessageRulesExtension,
      HistoryExtension,
      ClearEditorExtension,
      RovingTabIndexExtension,
      FocusManagerExtension,
      configExtension(RichTextExtension, {
        // Leave inline code at the end of a line with the right arrow key or a click.
        escapeFormatTriggers: { code: { arrow: true, click: true, onlyAtBoundary: true } },
      }),
      configExtension(LinkExtension, {
        // An address pasted over selected text makes that text a link.
        validateUrl: (url) => /^(?:https?|mailto):/i.test(url) && toSafeHref(url) !== null,
      }),
      configExtension(ClipboardImportExtension, {
        // Plain text only (TRD 8.5). `false` = "not handled, try the next type", for paste and for drop.
        $importMimeType: {
          'application/x-lexical-editor': [() => false],
          'text/html': [() => false],
          'text/plain': [
            (text, selection, $next) => {
              if ($currentCodeBlock() === null || !$isRangeSelection(selection)) return $next();
              selection.insertRawText(text); // in a code block a new line is a line break, not a new block
              return true;
            },
          ],
        },
      }),
      configExtension(KeyboardShortcutsExtension, {
        // Ctrl/Cmd+B and +I are Lexical's own.
        shortcuts: {
          code: formatKey('e', 'code'),
          strikethrough: formatKey('x', 'strikethrough', true),
          link: shortcut('k', (editor) =>
            editor.dispatchCommand(OPEN_LINK_DIALOG_COMMAND, undefined),
          ),
        },
      }),
    ],
  });
}
```

**Tests.** The round trip through the real editor, for the whole corpus. Lexical needs no page for this.

```ts
// src/features/composer/editor/message-nodes.test.ts
import { buildEditorFromExtensions } from '@lexical/extension';
import { $isCodeNode } from '@lexical/code-core';
import { $getRoot, $getSelection, $isRangeSelection, type LexicalEditor } from 'lexical';
import { describe, expect, it } from 'vitest';
import { docText, parseMessage, renderMessageMarkdown } from '@/shared/content';
import { CORPUS } from '@/shared/content/corpus.test-data';
import { $closeFence, $openFence, $toggleCodeBlock } from './code-block';
import { createComposerExtension } from './composer-extension';
import { $getMarkdown, $readMessage, $setMarkdown } from './message-nodes';

/** The real editor of the app without a page: Lexical needs no DOM to load and to read text. */
const editorWith = (markdown: string): LexicalEditor =>
  buildEditorFromExtensions(createComposerExtension(markdown));
const markdownOf = (editor: LexicalEditor) => editor.read($getMarkdown);
const change = (editor: LexicalEditor, run: () => void) => {
  editor.update(run, { discrete: true }); // discrete: apply now, not in a microtask
};
const renderedLines = (markdown: string) => {
  const container = document.createElement('div');
  container.innerHTML = renderMessageMarkdown(markdown);
  return [...container.children]
    .flatMap((block) => block.textContent.replace(/\n$/, '').split('\n'))
    .filter((line) => line.trim() !== '');
};

describe('F7: editor → Markdown → message', () => {
  it.each(CORPUS)('CHT-04: %j survives the editor', (markdown) => {
    const editor = editorWith(markdown);
    expect(editor.read($readMessage)).toEqual(parseMessage(markdown));
    const sent = markdownOf(editor);
    expect(parseMessage(sent)).toEqual(parseMessage(markdown));
    if (!markdown.includes('%D8'))
      expect(renderedLines(sent)).toEqual(
        docText(parseMessage(markdown))
          .split('\n')
          .filter((line) => line.trim() !== ''),
      );
  });

  it('an empty message is one empty line', () => {
    const editor = editorWith('');
    expect(editor.read(() => $getRoot().getChildrenSize())).toBe(1);
    expect(markdownOf(editor)).toBe('');
  });

  it('CHT-14: loading and reading back an unchanged message gives the same Markdown again', () => {
    for (const markdown of CORPUS) {
      const once = markdownOf(editorWith(markdown));
      expect(markdownOf(editorWith(once))).toBe(once);
    }
  });
});

describe('F7: code blocks', () => {
  const caretAtEnd = (editor: LexicalEditor) => {
    change(editor, () => {
      $getRoot().selectEnd();
    });
  };

  it('opens on "```sql" and closes on "```"', () => {
    const editor = editorWith('Query:\n\\`\\`\\`sql');
    caretAtEnd(editor);
    change(editor, () => {
      expect($openFence()).toBe(true);
      const selection = $getSelection();
      if ($isRangeSelection(selection)) selection.insertRawText('SELECT 1;\n```');
    });
    expect(markdownOf(editor)).toBe('Query:\n````sql\nSELECT 1;\n```\n````');
    change(editor, () => {
      expect($closeFence()).toBe(true);
    });
    expect(markdownOf(editor)).toBe('Query:\n```sql\nSELECT 1;\n```\n');
  });

  it('does nothing on other lines', () => {
    const editor = editorWith('text');
    caretAtEnd(editor);
    change(editor, () => {
      expect([$openFence(), $closeFence()]).toEqual([false, false]);
    });
    expect(markdownOf(editor)).toBe('text');
  });

  it('the toolbar turns the selected lines into one block and back; formats do not survive code', () => {
    const editor = editorWith('**a**\n\nb');
    change(editor, () => {
      $getRoot().select(0, 3);
      $toggleCodeBlock();
      expect($getRoot().getChildren().every($isCodeNode)).toBe(true);
    });
    expect(markdownOf(editor)).toBe('```\na\n\nb\n```');
    change(editor, $toggleCodeBlock);
    expect(markdownOf(editor)).toBe('a\n\nb');
  });
});

it('CHT-14: $setMarkdown replaces the content', () => {
  const editor = editorWith('old');
  change(editor, () => {
    $setMarkdown('_new_');
  });
  expect(markdownOf(editor)).toBe('_new_');
});
```

**How to check it yourself.** `npm test -- message-nodes` (30 tests). Remove `CodeExtension` from the dependencies:
every test fails with "missing dependency code for transformer". Lexical checks that each shortcut has its node.

**Common mistakes.** Reading the state right after `editor.update()`: the update is applied in a microtask. Use
`editor.read()` (it applies waiting updates first) or `{ discrete: true }`. Forgetting underline: Lexical binds
Ctrl/Cmd+U itself, and our wire format has no underline, so it would vanish when the message is sent.

**Review checklist.** The transformer list has no heading, list or quote; `text/html` and
`application/x-lexical-editor` answer `false`; `validateUrl` uses `toSafeHref()`; `onError` logs only the name.

#### Step 2.3 — Keys, active formats and links

**Why.** The key rules of section 4.2 in one place, "what is on at the caret" for the toolbar, and the three things the
link dialog can do.

**Concepts.** J4, J10.

**Files.** `src/features/composer/editor/{composer-keys,active-formats,link-edit}.ts` (new).

**Key code.**

```ts
// src/features/composer/editor/composer-keys.ts
import {
  $getRoot,
  COMMAND_PRIORITY_HIGH,
  KEY_ARROW_UP_COMMAND,
  KEY_ENTER_COMMAND,
  KEY_ESCAPE_COMMAND,
  mergeRegister,
  type LexicalEditor,
} from 'lexical';
import { $closeFence, $currentCodeBlock, $openFence } from './code-block';

export interface ComposerKeyHandlers {
  /** False on touch devices: Enter is a new line and the button sends (TRD 8.5). */
  readonly enterSends: boolean;
  readonly submit: () => void;
  readonly onEditLast: () => boolean;
  readonly onCancelEdit: (() => void) | undefined;
}

/**
 * What the keys do in the composer. A handler that returns true stops the command; false lets Lexical go on.
 * While an IME composes (Japanese, Chinese, Korean, Persian on some phones), Enter and Esc belong to the IME.
 */
export function registerComposerKeys(editor: LexicalEditor, keys: ComposerKeyHandlers): () => void {
  const composing = (event: KeyboardEvent | null) =>
    event === null || event.isComposing || editor.isComposing();
  return mergeRegister(
    editor.registerCommand(
      KEY_ENTER_COMMAND,
      (event) => {
        if (event === null || composing(event)) return false;
        const always = event.ctrlKey || event.metaKey; // Ctrl/Cmd+Enter sends everywhere
        if (!always) {
          if ($closeFence() || $openFence()) {
            event.preventDefault();
            return true;
          }
          if (event.shiftKey || !keys.enterSends || $currentCodeBlock() !== null) return false;
        }
        event.preventDefault();
        keys.submit();
        return true;
      },
      COMMAND_PRIORITY_HIGH,
    ),
    editor.registerCommand(
      KEY_ARROW_UP_COMMAND,
      (event) => {
        const plain = !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey;
        if (!plain || composing(event) || !$isEmpty() || !keys.onEditLast()) return false;
        event.preventDefault();
        return true;
      },
      COMMAND_PRIORITY_HIGH,
    ),
    editor.registerCommand(
      KEY_ESCAPE_COMMAND,
      (event) => {
        if (composing(event)) return false;
        if (keys.onCancelEdit !== undefined) {
          event.preventDefault();
          keys.onCancelEdit();
        }
        return true; // Lexical's own handler would take the focus out of the text
      },
      COMMAND_PRIORITY_HIGH,
    ),
  );
}

function $isEmpty(): boolean {
  const root = $getRoot();
  return root.getChildrenSize() <= 1 && root.getTextContent() === '';
}
```

```ts
// src/features/composer/editor/active-formats.ts
import { $isLinkNode } from '@lexical/link';
import { $findMatchingParent, $getSelection, $isRangeSelection } from 'lexical';
import { $currentCodeBlock } from './code-block';

/** What applies at the caret, as bit flags: one number, so React sees "nothing changed" with `===`. */
export const Active = {
  bold: 1,
  italic: 2,
  strikethrough: 4,
  code: 8,
  codeBlock: 16,
  link: 32,
} as const;

export function $activeFormats(): number {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return 0;
  if ($currentCodeBlock() !== null) return Active.codeBlock;
  let active = 0;
  for (const format of ['bold', 'italic', 'strikethrough', 'code'] as const)
    if (selection.hasFormat(format)) active |= Active[format];
  if ($findMatchingParent(selection.anchor.getNode(), $isLinkNode)) active |= Active.link;
  return active;
}
```

```ts
// src/features/composer/editor/link-edit.ts
import { $createLinkNode, $isLinkNode, $toggleLink, type LinkNode } from '@lexical/link';
import {
  $createTextNode,
  $findMatchingParent,
  $getSelection,
  $isRangeSelection,
  $setSelection,
  type BaseSelection,
} from 'lexical';

/** What the link dialog starts with. `selection` is the caret or range to change when the dialog saves. */
export interface LinkTarget {
  readonly text: string;
  readonly href: string;
  readonly selection: BaseSelection;
}

function $currentLink(): LinkNode | null {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return null;
  return $findMatchingParent(selection.anchor.getNode(), $isLinkNode);
}

export function $readLinkTarget(): LinkTarget | null {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return null;
  const link = $currentLink();
  return {
    text: link?.getTextContent() ?? selection.getTextContent().replaceAll('\n', ' '),
    href: link?.getURL() ?? '',
    selection: selection.clone(),
  };
}

/** Save the dialog: change the link at the caret, wrap the selected text, or insert a new link. */
export function $applyLink(target: LinkTarget, text: string, href: string): void {
  $setSelection(target.selection.clone());
  const label = text.trim() === '' ? href : text;
  const link = $currentLink();
  if (link !== null) {
    link.setURL(href);
    if (link.getTextContent() !== label) link.clear().append($createTextNode(label));
    link.selectEnd();
    return;
  }
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return;
  if (!selection.isCollapsed() && label === target.text) {
    $toggleLink(href); // keeps the formatting of the selected text
    return;
  }
  const created = $createLinkNode(href).append($createTextNode(label).setFormat(selection.format));
  selection.insertNodes([created]);
  created.selectEnd();
}

export function $removeLink(target: LinkTarget): void {
  $setSelection(target.selection.clone());
  const link = $currentLink();
  if (link === null) return;
  for (const child of link.getChildren()) link.insertBefore(child);
  link.remove();
}
```

**Tests.** In the browser (Steps 5.1–5.3): jsdom has no caret movement, no real key events and no IME.

**How to check it yourself.** After Step 3.2, with the key table of 4.2 next to you.

**Common mistakes.** Returning `true` without `preventDefault()` for Enter: the browser adds a line although the
message was sent. Handling keys during a composition: the first Enter of a Japanese writer sends half a word.

**Review checklist.** Each handler checks `composing` first; `false` is returned whenever Lexical should do its normal
work; ↑ needs an empty editor and no other key (Alt+↑ changes the conversation, F4 Q21).

### PR 03 — The composer: toolbar, links, counter, keys (`mf7/pr03`)

#### Step 3.1 — The toolbar and the link dialog

**Why.** Not everybody knows Markdown, and a formatting state must be visible and audible.

**Concepts.** J12, J13; `flushSync` (J16): React normally collects state changes and renders later. The dialog must
close **now**, because closing gives the focus back to the text, and only then may the text change.

**Files.** `src/features/composer/ui/ComposerToolbar.tsx`, `src/features/composer/ui/LinkDialog.tsx`,
`src/shared/ui/use-coarse-pointer.ts` (new); `src/shared/ui/index.ts`; `src/test/setup.ts` (jsdom has no `matchMedia`).

**Key code.**

```tsx
// src/features/composer/ui/ComposerToolbar.tsx
import { formatKeyboardShortcut } from '@lexical/extension';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalFocusManagerRef } from '@lexical/react/useLexicalFocusManagerRef';
import { useLexicalRovingTabIndexRef } from '@lexical/react/useLexicalRovingTabIndexRef';
import { CONTROL_OR_META, FORMAT_TEXT_COMMAND, type LexicalEditor } from 'lexical';
import { useCallback, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { $activeFormats, Active } from '../editor/active-formats';
import { $toggleCodeBlock } from '../editor/code-block';
import { OPEN_LINK_DIALOG_COMMAND } from '../editor/composer-extension';

type Tool = keyof typeof Active;

interface ToolSpec {
  readonly tool: Tool;
  readonly icon: ReactNode;
  readonly shortcut: readonly string[] | null;
  readonly run: (editor: LexicalEditor) => void;
}

const shortcut = (key: string, shiftKey = false) =>
  formatKeyboardShortcut({ key, modifiers: { ...CONTROL_OR_META, shiftKey } });

const format = (tool: 'bold' | 'italic' | 'strikethrough' | 'code') => (editor: LexicalEditor) => {
  editor.dispatchCommand(FORMAT_TEXT_COMMAND, tool);
};

const TOOLS: readonly ToolSpec[] = [
  { tool: 'bold', icon: <b>B</b>, shortcut: shortcut('b'), run: format('bold') },
  { tool: 'italic', icon: <i>I</i>, shortcut: shortcut('i'), run: format('italic') },
  {
    tool: 'strikethrough',
    icon: <s>S</s>,
    shortcut: shortcut('x', true),
    run: format('strikethrough'),
  },
  {
    tool: 'code',
    icon: <span className="font-mono text-xs">{'</>'}</span>,
    shortcut: shortcut('e'),
    run: format('code'),
  },
  {
    tool: 'codeBlock',
    icon: <span className="font-mono text-xs">{'{ }'}</span>,
    shortcut: null,
    run: (editor) => {
      editor.update($toggleCodeBlock);
    },
  },
  {
    tool: 'link',
    icon: <LinkIcon />,
    shortcut: shortcut('k'),
    run: (editor) => {
      editor.dispatchCommand(OPEN_LINK_DIALOG_COMMAND, undefined);
    },
  },
];

/**
 * The formatting toolbar (APG toolbar pattern): one Tab stop, ←/→ move between the buttons, Esc goes back to the text,
 * Alt+F10 in the text comes here. Every toggle says whether it is on with aria-pressed.
 */
export function ComposerToolbar() {
  const [editor] = useLexicalComposerContext();
  const { t } = useTranslation();
  const active = useActiveFormats(editor);
  const roving = useLexicalRovingTabIndexRef();
  const focusManager = useLexicalFocusManagerRef();
  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      roving(node);
      focusManager(node);
    },
    [roving, focusManager],
  );
  const inCodeBlock = (active & Active.codeBlock) !== 0;
  return (
    <div ref={ref} role="toolbar" aria-label={t('composer.toolbar')} className="flex gap-0.5">
      {TOOLS.map(({ tool, icon, shortcut: keys, run }) => {
        const name = t(`composer.tools.${tool}`);
        return (
          <button
            key={tool}
            type="button"
            aria-label={name}
            title={keys === null ? name : `${name} (${keys.join('+')})`}
            // The link button opens a dialog. It is not a toggle, so it has no pressed state.
            {...(tool === 'link'
              ? { 'aria-haspopup': 'dialog' as const }
              : { 'aria-pressed': (active & Active[tool]) !== 0 })}
            aria-disabled={inCodeBlock && tool !== 'codeBlock'}
            onMouseDown={(event) => {
              event.preventDefault(); // keep the focus and the selection in the text
            }}
            onClick={() => {
              run(editor);
            }}
            className="inline-flex size-8 items-center justify-center rounded-md text-sm text-ink-muted hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none aria-disabled:opacity-50 aria-pressed:bg-accent-soft aria-pressed:text-on-accent-soft"
          >
            <span aria-hidden="true">{icon}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Re-renders the toolbar only when a button changes: the snapshot is one number. */
function useActiveFormats(editor: LexicalEditor): number {
  const subscribe = useCallback(
    (onChange: () => void) => editor.registerUpdateListener(onChange),
    [editor],
  );
  return useSyncExternalStore(subscribe, () => editor.getEditorState().read($activeFormats));
}

function LinkIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-1 1" />
      <path d="M11.5 8.5a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l1-1" />
    </svg>
  );
}
```

```tsx
// src/features/composer/ui/LinkDialog.tsx
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { COMMAND_PRIORITY_EDITOR } from 'lexical';
import { useEffect, useRef, useState, type RefObject, type SubmitEvent } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { toSafeHref } from '@/shared/content';
import { Dialog, TextField } from '@/shared/ui';
import { $currentCodeBlock } from '../editor/code-block';
import { OPEN_LINK_DIALOG_COMMAND } from '../editor/composer-extension';
import { $applyLink, $readLinkTarget, $removeLink, type LinkTarget } from '../editor/link-edit';

/** Ctrl/Cmd+K or the toolbar: add, change or remove a link. The caret of the editor waits in `target`. */
export function LinkDialog() {
  const [editor] = useLexicalComposerContext();
  const { t } = useTranslation();
  const [target, setTarget] = useState<LinkTarget | null>(null);
  const address = useRef<HTMLInputElement>(null);

  useEffect(
    () =>
      editor.registerCommand(
        OPEN_LINK_DIALOG_COMMAND,
        () => {
          if ($currentCodeBlock() === null) setTarget($readLinkTarget());
          return true;
        },
        COMMAND_PRIORITY_EDITOR,
      ),
    [editor],
  );

  const finish = (change?: () => void) => {
    // flushSync: the dialog closes now, not after this handler. Closing gives the focus back to the text; only then
    // may the text change, or the browser's caret would win over the saved one.
    flushSync(() => {
      setTarget(null);
    });
    if (change !== undefined) editor.update(change);
    editor.focus();
  };
  return (
    <Dialog
      open={target !== null}
      onClose={() => {
        finish();
      }}
      title={target?.href ? t('composer.link.editTitle') : t('composer.link.addTitle')}
      initialFocus={address}
    >
      {target !== null && (
        <LinkForm
          target={target}
          addressRef={address}
          onCancel={() => {
            finish();
          }}
          onRemove={() => {
            finish(() => {
              $removeLink(target);
            });
          }}
          onSave={(text, href) => {
            finish(() => {
              $applyLink(target, text, href);
            });
          }}
        />
      )}
    </Dialog>
  );
}

function LinkForm(props: {
  readonly target: LinkTarget;
  readonly addressRef: RefObject<HTMLInputElement | null>;
  readonly onSave: (text: string, href: string) => void;
  readonly onRemove: () => void;
  readonly onCancel: () => void;
}) {
  const { t } = useTranslation();
  const { target, addressRef } = props;
  const [text, setText] = useState(target.text);
  const [address, setAddress] = useState(target.href);
  const [invalid, setInvalid] = useState(false);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const href = toSafeHref(address);
    setInvalid(href === null);
    if (href === null) addressRef.current?.focus();
    else props.onSave(text, href);
  }
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField
        ref={addressRef}
        label={t('composer.link.address')}
        dir="ltr"
        inputMode="url"
        autoComplete="off"
        value={address}
        error={invalid ? t('composer.link.invalid') : undefined}
        onChange={(event) => {
          setAddress(event.target.value);
        }}
      />
      <TextField
        label={t('composer.link.text')}
        dir="auto"
        autoComplete="off"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
        }}
      />
      <div className="flex items-center justify-end gap-3">
        {target.href !== '' && (
          <button type="button" onClick={props.onRemove} className="me-auto text-danger underline">
            {t('composer.link.remove')}
          </button>
        )}
        <button type="button" onClick={props.onCancel}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="rounded-md bg-accent px-4 py-2 text-on-accent">
          {t('composer.link.save')}
        </button>
      </div>
    </form>
  );
}
```

```ts
// src/shared/ui/use-coarse-pointer.ts
import { useSyncExternalStore } from 'react';

/** The main pointer is a finger: a phone, or a tablet without a mouse or a trackpad (TRD 8.5, F7 Q5). */
const QUERY = '(pointer: coarse)';

function subscribe(onChange: () => void): () => void {
  const list = window.matchMedia(QUERY);
  list.addEventListener('change', onChange);
  return () => {
    list.removeEventListener('change', onChange);
  };
}

export function useCoarsePointer(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
}
```

```diff
diff --git a/src/shared/ui/index.ts b/src/shared/ui/index.ts
--- a/src/shared/ui/index.ts
+++ b/src/shared/ui/index.ts
@@ -14,5 +14,6 @@ export { ConfirmDialog } from './ConfirmDialog';
 
 export * from './RenderProbe';
 export * from './use-page-attention';
+export { useCoarsePointer } from './use-coarse-pointer';
 
 export { renderProbe } from './render-counter';
```

```diff
diff --git a/src/test/setup.ts b/src/test/setup.ts
--- a/src/test/setup.ts
+++ b/src/test/setup.ts
@@ -36,3 +36,13 @@ if (typeof Element !== 'undefined' && !('scrollIntoView' in Element.prototype))
     value: () => undefined,
   });
 }
+
+// jsdom has no matchMedia: no media query matches, so the pointer is not coarse. e2e tests use a real touch device.
+if (typeof window !== 'undefined' && !('matchMedia' in window)) {
+  Object.defineProperty(window, 'matchMedia', {
+    configurable: true,
+    writable: true,
+    value: (media: string) =>
+      Object.assign(new EventTarget(), { matches: false, media, onchange: null }),
+  });
+}
```

**Tests.** Step 5.1 (`TRD 8.8: the toolbar is one Tab stop…`, `CHT-04: the link dialog…`).

**How to check it yourself.** After Step 3.2: type "hello", select it, press Ctrl/Cmd+B. DevTools › Elements ›
Accessibility on the B button: "toggle button", "Pressed: true". React DevTools › Profiler while you type plain text:
`ComposerToolbar` does not render. Press Tab in the text: the focus lands on the toolbar; Tab again: on Send.

**Common mistakes.** Handling `click` without `preventDefault()` on `mousedown`: the button takes the focus, the
selection is gone, and bold applies to nothing. An object as the `useSyncExternalStore` snapshot: a new object each
time is an endless render loop; one number is not.

**Review checklist.** Every toggle has `aria-pressed`; the link button has `aria-haspopup` instead; names come from
`en.json`; the dialog refuses `javascript:` and says why; "Remove link" shows only for an existing link.

#### Step 3.2 — The composer itself

**Why.** This is where the parts meet: the editor with its start text, the status (Send, counter, draft), the keys and
the layout.

**Concepts.** J1, J5, J6, J13, J16.

**Files.** `src/features/composer/ui/Composer.tsx` (rewritten), `src/features/composer/ui/Composer.test.tsx` (new);
`e2e/shared/dialog.spec.ts`, `e2e/realtime/events.spec.ts`.

**Key code.** `useMessageStatus` is the only place that writes Markdown while you type. Below 9,000 characters its
state has two possible values, so most key presses render nothing.

```diff
diff --git a/src/features/composer/ui/Composer.tsx b/src/features/composer/ui/Composer.tsx
--- a/src/features/composer/ui/Composer.tsx
+++ b/src/features/composer/ui/Composer.tsx
@@ -1,153 +1,231 @@
-import { ClearEditorExtension } from '@lexical/extension';
-import { HistoryExtension } from '@lexical/history';
-import { PlainTextExtension } from '@lexical/plain-text';
+import { AutoFocusExtension } from '@lexical/extension';
 import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
 import { ContentEditable } from '@lexical/react/LexicalContentEditable';
 import { LexicalExtensionComposer } from '@lexical/react/LexicalExtensionComposer';
 import {
-  $getRoot,
+  $onUpdate,
   CLEAR_EDITOR_COMMAND,
-  COMMAND_PRIORITY_HIGH,
+  CLEAR_HISTORY_COMMAND,
+  configExtension,
   defineExtension,
-  KEY_ENTER_COMMAND,
   type LexicalEditor,
 } from 'lexical';
 import { useCallback, useEffect, useId, useState } from 'react';
 import { useTranslation } from 'react-i18next';
-import { prepareMessageText } from '@/shared/lib/message-text';
-
-/**
- * Message composer (TRD section 8.5, FE-ADR-006).
- *
- * Level 1 (this file): plain text, Enter sends, Shift+Enter adds a new line, IME-safe.
- * Lexical gives each top-level paragraph dir="auto", so a Persian paragraph and an English
- * paragraph each get the right direction. Rich formatting (bold, code, links) comes in a
- * later milestone and still sends Markdown text.
- *
- * Lexical 0.54 builds editors from "extensions". The extension object must be stable (module
- * scope), or the editor is re-created on every render and the text is lost.
- */
-const composerExtension = defineExtension({
-  name: '@lalo/composer',
-  namespace: 'lalo-composer',
-  theme: { paragraph: 'composer-paragraph' },
-  onError: (error: Error) => {
-    // Lexical errors are bugs. Report the error type only, never the text.
-    console.error('Composer error', error.name);
-  },
-  dependencies: [PlainTextExtension, HistoryExtension, ClearEditorExtension],
-});
+import { parseMessage, writeMessage } from '@/shared/content';
+import {
+  COUNTER_THRESHOLD,
+  MAX_MESSAGE_CODE_POINTS,
+  prepareMessageText,
+} from '@/shared/lib/message-text';
+import { useCoarsePointer } from '@/shared/ui';
+import { registerComposerKeys } from '../editor/composer-keys';
+import { createComposerExtension } from '../editor/composer-extension';
+import { $getMarkdown } from '../editor/message-nodes';
+import { ComposerToolbar } from './ComposerToolbar';
+import { LinkDialog } from './LinkDialog';
 
 export interface ComposerProps {
   /** Accessible name, for example "Message to Ines". */
   readonly label: string;
+  /** Gets the Markdown to send, or the new text of an edited message. */
   readonly onSend: (text: string) => void;
   readonly disabled?: boolean;
+  /** Markdown to start with (a draft, or the message to edit). Read once: use a new `key` to start over. */
+  readonly initialText?: string;
+  /** Every change of the text, as Markdown (drafts). */
+  readonly onChange?: (text: string) => void;
+  /** ↑ in an empty composer. Returns false when there is nothing to edit. */
+  readonly onEditLast?: () => boolean;
+  /** Set while a message is edited: shows the banner, "Save", and Esc calls it. */
+  readonly onCancelEdit?: () => void;
+  readonly focusOnMount?: boolean;
+}
+
+/**
+ * The message composer (TRD 8.5, FE-ADR-006): rich text in the editor, Markdown out. New messages and edits use the
+ * same component (F7 Q2). The editor belongs to one mounted component: another conversation, or an edit, mounts a new
+ * one with its own `initialText`.
+ */
+export function Composer({ initialText = '', focusOnMount = false, ...props }: ComposerProps) {
+  // One extension object per mounted composer. A new object would build a new editor and lose the text.
+  const [extension] = useState(() =>
+    defineExtension({
+      name: '@lalo/composer-root',
+      dependencies: [
+        createComposerExtension(initialText),
+        configExtension(AutoFocusExtension, { disabled: !focusOnMount }),
+      ],
+    }),
+  );
+  return (
+    <LexicalExtensionComposer extension={extension} contentEditable={null}>
+      <ComposerBody {...props} initialText={initialText} />
+    </LexicalExtensionComposer>
+  );
 }
 
-export function Composer({ label, onSend, disabled = false }: ComposerProps) {
+const noop = () => undefined;
+const nothingToEdit = () => false;
+
+function ComposerBody({
+  label,
+  onSend,
+  disabled = false,
+  initialText,
+  onChange = noop,
+  onEditLast = nothingToEdit,
+  onCancelEdit,
+}: Omit<ComposerProps, 'initialText' | 'focusOnMount'> & { readonly initialText: string }) {
   const { t } = useTranslation();
+  const [editor] = useLexicalComposerContext();
+  const touch = useCoarsePointer();
   const hintId = useId();
+  const editing = onCancelEdit !== undefined;
+  // An edit is saved only when it changes something. Compare what the writer makes of both texts.
+  const [unchanged] = useState(() => (editing ? writeMessage(parseMessage(initialText)) : null));
+  const { canSend, codePoints } = useMessageStatus(editor, initialText, unchanged, onChange);
+  const tooLong = codePoints > MAX_MESSAGE_CODE_POINTS;
+  const nearLimit = codePoints >= COUNTER_THRESHOLD;
+
+  const submit = useCallback(() => {
+    const markdown = editor.getEditorState().read($getMarkdown);
+    if (markdown === unchanged) {
+      onCancelEdit?.(); // Enter without a change: close, send nothing
+      return;
+    }
+    const prepared = prepareMessageText(markdown);
+    if (!prepared.canSend) return;
+    onSend(prepared.text);
+    if (!editing) clear(editor);
+  }, [editor, editing, unchanged, onSend, onCancelEdit]);
+
+  useEffect(() => {
+    editor.setEditable(!disabled);
+  }, [editor, disabled]);
+  useEffect(
+    () => registerComposerKeys(editor, { enterSends: !touch, submit, onEditLast, onCancelEdit }),
+    [editor, touch, submit, onEditLast, onCancelEdit],
+  );
 
   return (
-    <LexicalExtensionComposer extension={composerExtension} contentEditable={null}>
-      <div className="flex items-end gap-2 rounded-xl border border-line bg-surface p-2 shadow-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-focus">
-        <div className="relative min-w-0 flex-1">
-          <ContentEditable
-            className="max-h-48 min-h-10 overflow-y-auto px-2 py-2 text-base leading-6 text-ink outline-none"
-            aria-label={label}
-            aria-describedby={hintId}
-            aria-multiline={true}
-            aria-placeholder={t('composer.placeholder')}
-            placeholder={
-              <div className="pointer-events-none absolute start-2 top-2 leading-6 text-ink-muted select-none">
-                {t('composer.placeholder')}
-              </div>
-            }
-          />
-        </div>
-        <SendButton onSend={onSend} />
-        <EnterToSendPlugin onSend={onSend} />
-        <EditablePlugin editable={!disabled} />
+    <div className="rounded-xl border border-line bg-surface p-2 shadow-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-focus">
+      {editing && (
+        <p className="mb-1 flex items-center justify-between gap-3 border-b border-line px-2 pb-2 text-sm text-ink-muted">
+          <span>{t('composer.editing')}</span>
+          <button type="button" onClick={onCancelEdit} className="font-semibold underline">
+            {t('composer.cancelEdit')}
+          </button>
+        </p>
+      )}
+      <div className="relative">
+        <ContentEditable
+          className="composer-text max-h-48 min-h-10 overflow-y-auto px-2 py-2 text-base leading-6 text-ink outline-none"
+          aria-label={label}
+          aria-describedby={hintId}
+          aria-multiline={true}
+          aria-placeholder={t('composer.placeholder')}
+          placeholder={
+            <div className="pointer-events-none absolute start-2 top-2 leading-6 text-ink-muted select-none">
+              {t('composer.placeholder')}
+            </div>
+          }
+        />
       </div>
       <p id={hintId} className="sr-only">
-        {t('composer.hint')}
+        {t(editing ? 'composer.editHint' : touch ? 'composer.touchHint' : 'composer.hint')}
       </p>
-    </LexicalExtensionComposer>
+      <div className="flex items-center gap-2 pt-1">
+        {!disabled && <ComposerToolbar />}
+        <span className="flex-1" />
+        {nearLimit && (
+          <span className={`text-sm ${tooLong ? 'font-semibold text-danger' : 'text-ink-muted'}`}>
+            {t('composer.counter', {
+              used: formatNumber(codePoints),
+              max: formatNumber(MAX_MESSAGE_CODE_POINTS),
+            })}
+          </span>
+        )}
+        <button
+          type="button"
+          onMouseDown={(event) => {
+            event.preventDefault(); // keep the focus, and the phone keyboard, in the text
+          }}
+          onClick={submit}
+          disabled={!canSend || disabled}
+          className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-accent px-3 text-sm font-semibold text-on-accent hover:bg-accent-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-muted"
+        >
+          {!editing && <SendIcon />}
+          {t(editing ? 'composer.save' : 'composer.send')}
+        </button>
+      </div>
+      {/* The region exists before its text, so a screen reader announces each new sentence once. */}
+      <p role="status" className={tooLong ? 'px-2 pt-1 text-sm text-danger' : 'sr-only'}>
+        {tooLong ? t('composer.tooLong') : nearLimit ? t('composer.nearLimit') : ''}
+      </p>
+      <LinkDialog />
+    </div>
   );
 }
 
-/** Read the text, send it if it can be sent, and clear the editor. */
-function submit(editor: LexicalEditor, onSend: (text: string) => void): boolean {
-  const raw = editor.getEditorState().read(() => $getRoot().getTextContent());
-  const prepared = prepareMessageText(raw);
-  if (!prepared.canSend) return false;
-  onSend(prepared.text);
-  editor.dispatchCommand(CLEAR_EDITOR_COMMAND, undefined);
-  return true;
-}
+const numbers = new Intl.NumberFormat('en');
+const formatNumber = (value: number) => numbers.format(value);
 
-function EnterToSendPlugin({ onSend }: { onSend: (text: string) => void }) {
-  const [editor] = useLexicalComposerContext();
-  useEffect(
-    () =>
-      editor.registerCommand(
-        KEY_ENTER_COMMAND,
-        (event) => {
-          // Shift+Enter: let the plain-text extension insert a line break.
-          // isComposing: the user confirms an IME candidate (for example in Japanese).
-          if (event === null || event.shiftKey || event.isComposing) return false;
-          event.preventDefault();
-          submit(editor, onSend);
-          return true;
-        },
-        COMMAND_PRIORITY_HIGH,
-      ),
-    [editor, onSend],
-  );
-  return null;
+/** Empty the editor after a send. Undo must not bring the sent text back. */
+function clear(editor: LexicalEditor): void {
+  editor.update(() => {
+    editor.dispatchCommand(CLEAR_EDITOR_COMMAND, undefined);
+    $onUpdate(() => {
+      editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined);
+    });
+  });
 }
 
-/** Keep the editor's editable state in sync with the `disabled` prop. */
-function EditablePlugin({ editable }: { editable: boolean }) {
-  const [editor] = useLexicalComposerContext();
-  useEffect(() => {
-    editor.setEditable(editable);
-  }, [editor, editable]);
-  return null;
+interface MessageStatus {
+  readonly canSend: boolean;
+  /** The length as the server counts it, from the counter threshold on; 0 below it, so typing re-renders nothing. */
+  readonly codePoints: number;
 }
 
-function SendButton({ onSend }: { onSend: (text: string) => void }) {
-  const [editor] = useLexicalComposerContext();
-  const { t } = useTranslation();
-  const [canSend, setCanSend] = useState(false);
-
+function useMessageStatus(
+  editor: LexicalEditor,
+  initialText: string,
+  unchanged: string | null,
+  onChange: (text: string) => void,
+): MessageStatus {
+  const statusOf = useCallback(
+    (markdown: string): MessageStatus => {
+      const { canSend, codePoints } = prepareMessageText(markdown);
+      return {
+        canSend: canSend && markdown !== unchanged,
+        codePoints: codePoints >= COUNTER_THRESHOLD ? codePoints : 0,
+      };
+    },
+    [unchanged],
+  );
+  const [status, setStatus] = useState(() => statusOf(unchanged ?? initialText));
   useEffect(
     () =>
-      editor.registerUpdateListener(({ editorState }) => {
-        const raw = editorState.read(() => $getRoot().getTextContent());
-        setCanSend(prepareMessageText(raw).canSend);
+      editor.registerUpdateListener(({ editorState, dirtyElements, dirtyLeaves }) => {
+        if (dirtyElements.size === 0 && dirtyLeaves.size === 0) return; // only the caret moved
+        const markdown = editorState.read($getMarkdown);
+        const next = statusOf(markdown);
+        setStatus((previous) =>
+          previous.canSend === next.canSend && previous.codePoints === next.codePoints
+            ? previous
+            : next,
+        );
+        onChange(markdown);
       }),
-    [editor],
+    [editor, statusOf, onChange],
   );
+  return status;
+}
 
-  const handleClick = useCallback(() => {
-    submit(editor, onSend);
-    editor.focus();
-  }, [editor, onSend]);
-
+function SendIcon() {
   return (
-    <button
-      type="button"
-      onClick={handleClick}
-      disabled={!canSend}
-      className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-accent px-3 text-sm font-semibold text-on-accent hover:bg-accent-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-muted"
-    >
-      {/* The arrow points in the reading direction, so it flips in RTL. */}
-      <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 fill-current">
-        <path d="M3 10 17 3l-4 7 4 7z" />
-      </svg>
-      {t('composer.send')}
-    </button>
+    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 fill-current">
+      <path d="M3 10 17 3l-4 7 4 7z" />
+    </svg>
   );
 }
```

**Tests.**

```tsx
// src/features/composer/ui/Composer.test.tsx
import { act, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import en from '@/shared/i18n/locales/en.json';
import { Composer } from './Composer';

// jsdom has no editing: typing, paste, IME and focus are e2e tests (e2e/composer/). Here: what the props decide.
const send = (name: string) => screen.getByRole('button', { name });

it('CHT-03: Send is off for blank and for too long text, and the counter counts code points', async () => {
  const view = render(<Composer label="x" onSend={vi.fn()} initialText=" " />);
  await act(async () => Promise.resolve());
  expect(send(en.composer.send)).toBeDisabled();
  view.unmount();
  const near = render(<Composer label="x" onSend={vi.fn()} initialText={'😀'.repeat(10_000)} />);
  expect(send(en.composer.send)).toBeEnabled();
  expect(screen.getByText('10,000 of 10,000')).toBeVisible();
  expect(screen.getByText(en.composer.nearLimit)).toHaveAttribute('role', 'status');
  near.unmount();
  render(<Composer label="x" onSend={vi.fn()} initialText={'a'.repeat(10_001)} />);
  expect(send(en.composer.send)).toBeDisabled();
  expect(screen.getByText(en.composer.tooLong)).toHaveAttribute('role', 'status');
});

it('CHT-12: a disabled composer has no toolbar and cannot send its draft', () => {
  render(<Composer label="x" onSend={vi.fn()} initialText="draft" disabled />);
  expect(screen.queryByRole('toolbar')).toBeNull();
  expect(send(en.composer.send)).toBeDisabled();
  expect(screen.getByRole('textbox')).toHaveAttribute('contenteditable', 'false');
  expect(screen.getByRole('textbox')).toHaveTextContent('draft');
});
```

Two older specs selected "the only `<dialog>`" and "the only live region". Now the composer has a closed link dialog,
and Lexical adds an empty live region to `<body>`. The assertions stay the same; the selectors say what they mean:

```diff
diff --git a/e2e/shared/dialog.spec.ts b/e2e/shared/dialog.spec.ts
--- a/e2e/shared/dialog.spec.ts
+++ b/e2e/shared/dialog.spec.ts
@@ -29,7 +29,7 @@ test('TRD 8.8: the page behind an open dialog cannot be used', async ({ page, t
   if (box === null) throw new Error('The opener has no box.');
   await opener.click();
   // showModal() was used (not a non-modal <dialog open>) …
-  expect(await page.locator('dialog').evaluate((node) => node.matches(':modal'))).toBe(true);
+  expect(await page.getByRole('dialog').evaluate((node) => node.matches(':modal'))).toBe(true);
   // … and a click where the opener is lands on the dialog or its backdrop, never on the page behind.
   const blocked = await page.evaluate(
     ({ x, y }) => (document.elementFromPoint(x, y)?.closest('dialog') ?? null) !== null,
```

```diff
diff --git a/e2e/realtime/events.spec.ts b/e2e/realtime/events.spec.ts
--- a/e2e/realtime/events.spec.ts
+++ b/e2e/realtime/events.spec.ts
@@ -220,10 +220,9 @@ test('Q9: the polite live region says who wrote a new message', async ({ page, c
   await openFromSidebar(page, AHMED_LINK);
   const m = api.conversations.receive(DM_AHMED, 'hello');
   api.realtime.send(messageCreated(ACME.id, DM_AHMED, m));
-  await expect(page.locator('[aria-live="polite"]')).toHaveText(
-    t('timeline.newMessageFrom', { name: 'احمد' }),
-  );
-  await expect(page.locator('[aria-live="polite"] bdi:dir(rtl)')).toHaveCount(1);
+  const region = page.getByTestId('main').locator('[aria-live="polite"]'); // Lexical has its own one in <body>
+  await expect(region).toHaveText(t('timeline.newMessageFrom', { name: 'احمد' }));
+  await expect(region.locator('bdi:dir(rtl)')).toHaveCount(1);
   expect(m.senderId).toBe(AHMED);
 });
 
```

**How to check it yourself.** `/dev/preview`:

1. Type `**done** see snake_case`, press Enter. The word is bold in the text box and in the message, and `snake_case`
   has no backslash.
2. Type ```` ``` ````, Enter, two lines, Ctrl/Cmd+Enter: a code block.
3. Copy a table from any web page and paste it: only its text arrives.
4. DevTools › Console: `await navigator.clipboard.writeText('a'.repeat(10001))`, then paste: "10,001 of 10,000" in red,
   Send is off.
5. DevTools › device toolbar › a phone, reload: Enter adds a line.
6. Send, then press Ctrl/Cmd+Z: the sent text does not come back.

**Common mistakes.** Creating the extension in the component body without `useState`: every render builds a new editor
and the text is gone. Putting the text into React state: every key press renders the composer, and React and Lexical
fight over the same HTML.

**Review checklist.** `initialText` is read once; the counter counts `prepareMessageText(markdown).codePoints`; the
`role="status"` element is always there, only its text changes; `disabled` hides the toolbar and switches the editor
off.

### PR 04 — Drafts and editing (`mf7/pr04`)

#### Step 4.1 — The draft store, and who clears it

**Why.** Today you lose your text when you look at another conversation. F1 already saves "the draft" when a session
ends and gives it back after the sign-in, but nothing was ever connected to it (Q9).

**Concepts.** J16.

**Files.** `src/shared/lib/drafts.ts` (new) and its test; `src/app/conversation-exit.ts`, `src/app/access-loss.ts`,
`src/app/routes/callback-loader.ts` (+ tests), `src/main.tsx`.

**Key code.** The order in `main.tsx` matters: `AuthSession` reads the draft **before** it runs the teardown that
clears the store.

```ts
// src/shared/lib/drafts.ts
/**
 * Unsent text per conversation (TRD 7.1, F7 Q9). Memory only: a reload forgets it, sign-out and access loss clear it.
 * The one exception is TRD 7.2.5: a forced re-sign-in keeps the draft of the open conversation for 10 minutes. Plain
 * TypeScript outside React, like notifications.ts. Never log a draft.
 */
export interface DraftStore {
  /** The Markdown of the draft, or '' when there is none. */
  get(orgId: string, conversationId: string): string;
  /** Blank text removes the draft. */
  set(orgId: string, conversationId: string, text: string): void;
  /** Access to the conversation, or to the whole organization, is gone (TRD 7.9). */
  forget(orgId: string, conversationId?: string): void;
  clear(): void;
}

export function createDraftStore(): DraftStore {
  const orgs = new Map<string, Map<string, string>>();
  return {
    get: (orgId, conversationId) => orgs.get(orgId)?.get(conversationId) ?? '',
    set(orgId, conversationId, text) {
      const drafts = orgs.get(orgId) ?? new Map<string, string>();
      if (text.trim() === '') drafts.delete(conversationId);
      else drafts.set(conversationId, text);
      orgs.set(orgId, drafts);
    },
    forget(orgId, conversationId) {
      if (conversationId === undefined) orgs.delete(orgId);
      else orgs.get(orgId)?.delete(conversationId);
    },
    clear() {
      orgs.clear();
    },
  };
}

/** The app's store. Tests create their own with createDraftStore(). */
export const drafts = createDraftStore();
```

```diff
diff --git a/src/app/conversation-exit.ts b/src/app/conversation-exit.ts
--- a/src/app/conversation-exit.ts
+++ b/src/app/conversation-exit.ts
@@ -14,6 +14,7 @@ import {
   updateConversationList,
   removeConversation,
 } from '@/features/conversations';
+import { drafts } from '@/shared/lib/drafts';
 import type { NoticeInput } from '@/shared/lib/notifications';
 import { whenUnobserved } from './when-unobserved';
 
@@ -66,6 +67,7 @@ export async function leaveConversation(
     }
     await queryClient.cancelQueries({ queryKey: queryKeys.conversation(orgId, conversationId) });
     queryClient.removeQueries({ queryKey: queryKeys.conversation(orgId, conversationId) }); // detail, timeline, members
+    drafts.forget(orgId, conversationId); // F7: no text of mine waits for a conversation I cannot see
     // A REST page may have confirmed a rejoin while navigation was pending.
     const current = listedConversation(queryClient, orgId, conversationId);
     if (!current || !restoredAfterDeparture(queryClient, orgId, current))
```

```diff
diff --git a/src/app/access-loss.ts b/src/app/access-loss.ts
--- a/src/app/access-loss.ts
+++ b/src/app/access-loss.ts
@@ -10,6 +10,7 @@ import {
   type MyOrganization,
   type Organization,
 } from '@/shared/api';
+import { drafts } from '@/shared/lib/drafts';
 import type { NoticeInput } from '@/shared/lib/notifications';
 import { whenUnobserved } from './when-unobserved';
 
@@ -54,6 +55,7 @@ export function createOrgExit(deps: AccessLossDeps) {
       await queryClient.cancelQueries({ queryKey: queryKeys.org(orgId) });
       queryClient.removeQueries({ queryKey: queryKeys.org(orgId) });
       deps.forgetLastOrg(orgId);
+      drafts.forget(orgId); // F7
       void queryClient.invalidateQueries({ queryKey: queryKeys.me() });
       void queryClient.invalidateQueries({ queryKey: queryKeys.orgs() });
       deps.notify(exitNotice(reason, name));
```

```diff
diff --git a/src/app/routes/callback-loader.ts b/src/app/routes/callback-loader.ts
--- a/src/app/routes/callback-loader.ts
+++ b/src/app/routes/callback-loader.ts
@@ -1,12 +1,13 @@
 import { replace } from 'react-router';
 import type { AuthSession } from '@/features/auth';
 import type { OidcCallbackCapture } from '../boot/capture-oidc-callback';
+import { drafts } from '@/shared/lib/drafts';
 export interface CallbackFailure {
   readonly failed: 'missing' | 'rejected';
 }
 
 export function callbackLoader(deps: {
-  auth: Pick<AuthSession, 'completeSignIn' | 'getSnapshot'>;
+  auth: Pick<AuthSession, 'completeSignIn' | 'getSnapshot' | 'takeRestoredDraft'>;
   callback: OidcCallbackCapture;
 }) {
   let pending: Promise<string | null> | null = null;
@@ -22,6 +23,9 @@ export function callbackLoader(deps: {
       return null;
     });
     const returnTo = await pending;
+    // TRD 7.2.5: the draft that waited for this sign-in goes back to its conversation (F7).
+    const draft = returnTo === null ? null : deps.auth.takeRestoredDraft();
+    if (draft !== null) drafts.set(draft.orgId, draft.conversationId, draft.text);
     if (returnTo !== null) return replace(returnTo); // replace: /callback leaves no history entry
     // "No matching state" after Back into Keycloak while still signed in: just go home.
     return signedIn() ? replace('/') : ({ failed: 'rejected' } satisfies CallbackFailure);
```

```diff
diff --git a/src/main.tsx b/src/main.tsx
--- a/src/main.tsx
+++ b/src/main.tsx
@@ -17,6 +17,7 @@ import { createQueryClient } from '@/app/query-client';
 import { createAppRouter } from '@/app/router';
 import { loadRuntimeConfig, type RuntimeConfig } from '@/shared/config';
 import { removeRetiredKeys } from '@/shared/lib/storage';
+import { drafts } from '@/shared/lib/drafts';
 import { notifications } from '@/shared/lib/notifications';
 import { NotificationArea } from '@/shared/ui';
 import { initI18n } from '@/shared/i18n';
@@ -125,6 +126,7 @@ async function start(): Promise<void> {
     void queryClient.cancelQueries();
     queryClient.clear();
     notifications.clear();
+    drafts.clear(); // F7: the re-sign-in draft was read before this (TRD 7.2.5)
   });
   auth.start(); // storage watch, wake events; refreshes at once if the stored token is due
 
```

**Tests.**

```ts
// src/shared/lib/drafts.test.ts
import { expect, it } from 'vitest';
import { createDraftStore } from './drafts';

it('TRD 7.1: a draft belongs to one conversation and blank text removes it', () => {
  const drafts = createDraftStore();
  drafts.set('o', 'a', 'سلام **دنیا**');
  drafts.set('o', 'b', 'other');
  expect(drafts.get('o', 'a')).toBe('سلام **دنیا**');
  expect(drafts.get('p', 'a')).toBe('');
  drafts.set('o', 'a', ' \n ');
  expect(drafts.get('o', 'a')).toBe('');
  expect(drafts.get('o', 'b')).toBe('other');
});

it('TRD 7.9: access loss forgets the drafts of the conversation or of the organization', () => {
  const drafts = createDraftStore();
  for (const [org, id] of [
    ['o', 'a'],
    ['o', 'b'],
    ['p', 'a'],
  ] as const)
    drafts.set(org, id, 'text');
  drafts.forget('o', 'a');
  expect([drafts.get('o', 'a'), drafts.get('o', 'b')]).toEqual(['', 'text']);
  drafts.forget('o');
  expect([drafts.get('o', 'b'), drafts.get('p', 'a')]).toEqual(['', 'text']);
  drafts.clear();
  expect(drafts.get('p', 'a')).toBe('');
});
```

```diff
diff --git a/src/app/conversation-exit.test.ts b/src/app/conversation-exit.test.ts
--- a/src/app/conversation-exit.test.ts
+++ b/src/app/conversation-exit.test.ts
@@ -8,6 +8,7 @@ import {
   writeConversation,
 } from '@/features/conversations';
 import { createConversationExit, exitGroup } from './conversation-exit';
+import { drafts } from '@/shared/lib/drafts';
 it('TRD 7.9: leave before clearing only the missing conversation', async () => {
   const queryClient = new QueryClient();
   const key = queryKeys.timeline('o', 'c');
@@ -117,3 +118,20 @@ describe('GRP-08: leaving a group', () => {
     expect(deps.navigate).not.toHaveBeenCalled();
   });
 });
+
+it('TRD 7.9: a conversation that is gone takes only its own draft with it', async () => {
+  drafts.set('o', 'c', 'x');
+  drafts.set('o', 'b', 'y');
+  const exit = createConversationExit({
+    queryClient: new QueryClient(),
+    currentPath: () => '/o/o',
+    navigate: vi.fn(),
+    notify: vi.fn(),
+  });
+  await exit(
+    new ApiError({ status: 404, code: 'CONVERSATION_NOT_FOUND', title: 'x' }),
+    queryKeys.timeline('o', 'c'),
+  );
+  expect([drafts.get('o', 'c'), drafts.get('o', 'b')]).toEqual(['', 'y']);
+  drafts.clear();
+});
```

```diff
diff --git a/src/app/access-loss.test.ts b/src/app/access-loss.test.ts
--- a/src/app/access-loss.test.ts
+++ b/src/app/access-loss.test.ts
@@ -2,6 +2,7 @@ import { it, expect, vi } from 'vitest';
 import { ApiError, queryKeys } from '@/shared/api';
 import { createQueryClient } from './query-client';
 import { createOrgExit } from './access-loss';
+import { drafts } from '@/shared/lib/drafts';
 
 const failure = (status = 403, code = 'NOT_A_MEMBER') =>
   new ApiError({ status, code, title: 'error' });
@@ -75,3 +76,11 @@ it('ORG-10: leaving once clears all data and announces the organization', async
     values: { org: 'Acme' },
   });
 });
+
+it('ID-11: losing an organization forgets its drafts, not those of another one', async () => {
+  drafts.set('a', 'c', 'x');
+  drafts.set('b', 'c', 'y');
+  await setup('/o/b').handle(failure(), key);
+  expect([drafts.get('a', 'c'), drafts.get('b', 'c')]).toEqual(['', 'y']);
+  drafts.clear();
+});
```

```diff
diff --git a/src/app/routes/callback-loader.test.tsx b/src/app/routes/callback-loader.test.tsx
--- a/src/app/routes/callback-loader.test.tsx
+++ b/src/app/routes/callback-loader.test.tsx
@@ -2,12 +2,14 @@ import { it, expect, vi } from 'vitest';
 import { render, screen } from '@testing-library/react';
 import { createMemoryRouter, RouterProvider } from 'react-router';
 import { initI18n } from '@/shared/i18n';
+import { drafts } from '@/shared/lib/drafts';
 import { callbackLoader } from './callback-loader';
 import { CallbackPage } from './CallbackPage';
 import { accessOf, publicRoute } from './route-access';
 const auth = {
   getSnapshot: () => ({ status: 'signedOut' as const, userId: null, endReason: null }),
   completeSignIn: vi.fn().mockResolvedValue('/o/1'),
+  takeRestoredDraft: vi.fn(() => null),
 };
 it('ID-03: only explicit public and callback routes bypass sign-in', () => {
   expect(accessOf([publicRoute, undefined])).toBe('signedIn');
@@ -29,6 +31,15 @@ it('ID-03: exchanges once and replaces the callback route', async () => {
   await loader();
   expect(auth.completeSignIn).toHaveBeenCalledOnce();
 });
+it('TRD 7.2.5: the draft that waited for the sign-in goes back to its conversation', async () => {
+  const takeRestoredDraft = vi.fn(() => ({ orgId: 'o', conversationId: 'c', text: '**half**' }));
+  await callbackLoader({
+    auth: { ...auth, takeRestoredDraft },
+    callback: { kind: 'captured', url: 'callback' },
+  })();
+  expect(drafts.get('o', 'c')).toBe('**half**');
+  drafts.clear();
+});
 it('ID-03: shows a failure for a missing callback', async () => {
   initI18n();
   const router = createMemoryRouter(
```

**How to check it yourself.** `npm test -- drafts exit access-loss callback`. You can see drafts on the screen after
Step 4.3.

**Common mistakes.** Importing the store from `@/features/composer` in `main.tsx`: that would pull Lexical into the
entry chunk (+110 KiB) for a map with four functions. It lives in `shared/lib` for that reason.

**Review checklist.** No storage API here; every way out clears the right drafts: sign-out and user change
(`main.tsx`), a lost conversation, a lost organization.

#### Step 4.2 — The timeline side of an edit

**Why.** The composer needs to know which message ↑ means, and the reader needs to see which message is being edited.

**Concepts.** E3 (memo rows with primitive props, F4).

**Files.** `src/features/timeline/model/timeline-window.ts` (+ test),
`src/features/timeline/ui/{MessageRow,Timeline}.tsx`, `src/features/timeline/index.ts`.

**Key code.**

```diff
diff --git a/src/features/timeline/model/timeline-window.ts b/src/features/timeline/model/timeline-window.ts
--- a/src/features/timeline/model/timeline-window.ts
+++ b/src/features/timeline/model/timeline-window.ts
@@ -258,6 +258,20 @@ export function refreshRange(current: TimelineWindow, items: readonly Message[])
 export function findMessage(w: TimelineWindow | undefined, id: string): Message | undefined {
   return w?.messages.find((m) => m.id === id);
 }
+
+/**
+ * F7: the message that ↑ in an empty composer edits (CHT-14): my newest confirmed message in the window. Null while a
+ * send waits (the person means that one, and it cannot be edited yet) and away from the live end (it is not loaded).
+ */
+export function lastOwnMessage(w: TimelineWindow | undefined, meId: string): Message | null {
+  if (w === undefined || w.hasNewer || w.pending.length > 0) return null;
+  return (
+    w.messages.findLast(
+      (m) => m.kind === 'USER' && m.senderId === meId && m.deletedAt === null && m.text !== null,
+    ) ?? null
+  );
+}
+
 function replaceMessage(
   w: TimelineWindow,
   id: string,
```

```diff
diff --git a/src/features/timeline/ui/MessageRow.tsx b/src/features/timeline/ui/MessageRow.tsx
--- a/src/features/timeline/ui/MessageRow.tsx
+++ b/src/features/timeline/ui/MessageRow.tsx
@@ -16,6 +16,8 @@ export interface MessageRowProps {
   readonly row: TimelineMessageRow;
   readonly formatTime: (iso: string) => string;
   readonly highlighted: boolean; // a primitive, not the highlight state (E3)
+  /** F7: the composer edits this message now. */
+  readonly editing?: boolean;
   readonly onAction: MouseEventHandler<HTMLButtonElement>; // ONE stable handler for all rows (F3 D10), PR 09/10
 }
 
@@ -26,6 +28,7 @@ export const MessageRow = memo(function MessageRow({
   row,
   formatTime,
   highlighted,
+  editing = false,
   onAction,
 }: MessageRowProps) {
   const { t } = useTranslation();
@@ -43,9 +46,10 @@ export const MessageRow = memo(function MessageRow({
   return (
     <RenderProbe id={`message:${row.key}`}>
       <div
-        className="group flex gap-3 px-4 py-1 hover:bg-surface-muted data-[highlighted]:bg-accent-soft"
+        className="group flex gap-3 px-4 py-1 hover:bg-surface-muted data-[editing]:bg-accent-soft data-[highlighted]:bg-accent-soft"
         data-status={row.status}
         data-highlighted={highlighted ? '' : undefined}
+        data-editing={editing ? '' : undefined}
       >
         <div className="w-9 shrink-0">
           {!row.continuesGroup && (
```

```diff
diff --git a/src/features/timeline/ui/Timeline.tsx b/src/features/timeline/ui/Timeline.tsx
--- a/src/features/timeline/ui/Timeline.tsx
+++ b/src/features/timeline/ui/Timeline.tsx
@@ -88,6 +88,8 @@ export interface TimelineProps {
   readonly conversationKey: string;
   readonly scrollTarget?: ScrollTarget;
   readonly highlightKey?: string | null;
+  /** F7: the message that the composer edits. */
+  readonly editingKey?: string | null;
   readonly hasOlder?: boolean;
   readonly hasNewer?: boolean;
   readonly onNearStart?: () => void;
@@ -109,6 +111,7 @@ export function Timeline({
   conversationKey,
   scrollTarget = END,
   highlightKey = null,
+  editingKey = null,
   hasOlder = false,
   hasNewer = false,
   onNearStart = noop,
@@ -157,6 +160,12 @@ export function Timeline({
     else virtualizer.scrollToEnd({ onSettled: done });
   }, [virtualizer, conversationKey, targetKey]);
 
+  // F7: show the message that the composer edits. 'auto' scrolls only when it is not on screen.
+  useLayoutEffect(() => {
+    const index = rowsRef.current.findIndex((row) => row.key === editingKey);
+    if (editingKey !== null && index >= 0) virtualizer.scrollToIndex(index, { align: 'auto' });
+  }, [virtualizer, editingKey]);
+
   // The page needs to know whether the newest row is on screen (mark as read, Q24).
   const atEnd = virtualizer.isAtEnd(END_THRESHOLD_PX);
   useEffect(() => {
@@ -296,6 +305,7 @@ export function Timeline({
                       row={row}
                       formatTime={formatTime}
                       highlighted={row.key === highlightKey}
+                      editing={row.key === editingKey}
                       onAction={onRowAction}
                     />
                   )}
```

```diff
diff --git a/src/features/timeline/index.ts b/src/features/timeline/index.ts
--- a/src/features/timeline/index.ts
+++ b/src/features/timeline/index.ts
@@ -13,9 +13,10 @@ export * from './model/seq-param';
 export * from './ui/ConversationTimeline';
 
 export * from './model/pending';
-export type { TimelineWindow } from './model/timeline-window';
+export { findMessage, lastOwnMessage, type TimelineWindow } from './model/timeline-window';
 export * from './api/history';
 export * from './api/sent';
+export { useMessageChange } from './api/message-changes'; // F7: the composer edits
 
 export { timelineQuery } from './api/queries';
 
```

**Tests.**

```diff
diff --git a/src/features/timeline/model/timeline-window.test.ts b/src/features/timeline/model/timeline-window.test.ts
--- a/src/features/timeline/model/timeline-window.test.ts
+++ b/src/features/timeline/model/timeline-window.test.ts
@@ -9,8 +9,10 @@ import {
   applyLocalEdit,
   restoreMessage,
   refreshRange,
+  lastOwnMessage,
 } from './timeline-window';
 import { message, page } from './fixtures.test-data';
+import { newClientMessageId } from '@/shared/lib/ids';
 const w = openWindow(page(3, 2));
 it('CHT-08: history is in sequence order', () => {
   expect(prependOlder(w, page(1), 2).messages.map((m) => m.seq)).toEqual([1, 2, 3]);
@@ -62,3 +64,27 @@ describe('refreshRange (F5, TRD 7.8.5 step 4)', () => {
     expect(refreshRange(w, [message(1), message(4)])).toBe(w);
   });
 });
+
+describe('CHT-14: the message that ↑ edits', () => {
+  const mine = { ...message(5), senderId: 'me' };
+  const base = openWindow({ ...page(), items: [message(7), message(6), mine, message(4)] });
+  it('is my newest confirmed message', () => {
+    expect(lastOwnMessage(base, 'me')).toBe(mine);
+    expect(lastOwnMessage(base, 'nobody')).toBeNull();
+    expect(lastOwnMessage(undefined, 'me')).toBeNull();
+  });
+  it('is not a deleted message, and nothing while a send waits or away from the live end', () => {
+    expect(lastOwnMessage(applyLocalDelete(base, '5', 'now'), 'me')).toBeNull();
+    expect(lastOwnMessage({ ...base, hasNewer: true }, 'me')).toBeNull();
+    const pending = [
+      {
+        clientMessageId: newClientMessageId(),
+        text: 'x',
+        createdAt: 'now',
+        state: 'sending' as const,
+        error: null,
+      },
+    ];
+    expect(lastOwnMessage({ ...base, pending }, 'me')).toBeNull();
+  });
+});
```

**How to check it yourself.** `npm test -- timeline-window render-isolation`: the render counts of F4 do not change.

**Common mistakes.** Passing the whole `editing` object to each row: every row gets a new prop and renders. A boolean
changes for one row.

**Review checklist.** `lastOwnMessage()` returns null while a send waits: the person means that message, and it has no
ID yet.

#### Step 4.3 — Edit in the composer, with its draft kept

**Why.** One editor for writing and editing (guide, F7). It stays in one place, so scrolling cannot unmount it, and on
a phone it sits above the keyboard (Q2).

**Concepts.** J16; E7 (optimistic edit with a version-aware rollback, F4) is unchanged.

**Files.** `src/features/composer/ui/MessageComposer.tsx` (new) and its test; `src/features/composer/index.ts`,
`src/features/timeline/ui/ConversationTimeline.tsx`, `src/app/routes/ConversationPage.tsx`,
`src/shared/i18n/locales/en.json`; two render-isolation tests; `e2e/timeline/edit-delete.spec.ts`. **Remove**
`src/features/timeline/ui/EditMessageDialog.tsx` (delete the file, then `git add` its path).

**Key code.**

```tsx
// src/features/composer/ui/MessageComposer.tsx
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { drafts } from '@/shared/lib/drafts';
import { Composer } from './Composer';

export interface EditedMessage {
  readonly messageId: string;
  /** The Markdown at the moment the edit started. */
  readonly text: string;
}

export interface MessageComposerProps {
  readonly orgId: string;
  readonly conversationId: string;
  readonly label: string;
  /** The peer left (CHT-12): no new messages. My old messages can still be edited. */
  readonly disabled: boolean;
  readonly onSend: (text: string) => void;
  /** The message in the composer, or null for a new message (F7 Q2). */
  readonly editing: EditedMessage | null;
  readonly onSaveEdit: (messageId: string, text: string) => void;
  readonly onCancelEdit: () => void;
  readonly onEditLast: () => boolean;
}

/**
 * The composer of one conversation: a new message with its draft, or an edit. The two are separate `Composer`s with a
 * different `key`, so an edit never touches the draft: it is still there when the edit ends.
 */
export function MessageComposer(props: MessageComposerProps) {
  const { orgId, conversationId, editing, onSaveEdit } = props;
  const { t } = useTranslation();
  // After an edit the caret goes back to the new message. Opening a conversation does not move the focus (TRD 8.8).
  const [edited, setEdited] = useState(false);
  if (editing !== null && !edited) setEdited(true);
  const saveDraft = useCallback(
    (text: string) => {
      drafts.set(orgId, conversationId, text);
    },
    [orgId, conversationId],
  );
  const messageId = editing?.messageId ?? null;
  const save = useCallback(
    (text: string) => {
      if (messageId !== null) onSaveEdit(messageId, text);
    },
    [messageId, onSaveEdit],
  );
  if (editing !== null)
    return (
      <Composer
        key={editing.messageId}
        label={t('composer.editLabel')}
        initialText={editing.text}
        onSend={save}
        onCancelEdit={props.onCancelEdit}
        focusOnMount
      />
    );
  return (
    <Composer
      key="new"
      label={props.label}
      initialText={drafts.get(orgId, conversationId)}
      onChange={saveDraft}
      onSend={props.onSend}
      onEditLast={props.onEditLast}
      disabled={props.disabled}
      focusOnMount={edited}
    />
  );
}
```

```diff
diff --git a/src/features/composer/index.ts b/src/features/composer/index.ts
--- a/src/features/composer/index.ts
+++ b/src/features/composer/index.ts
@@ -6,6 +6,11 @@ export {
   type PreparedText,
 } from '@/shared/lib/message-text';
 export { Composer, type ComposerProps } from './ui/Composer';
+export {
+  MessageComposer,
+  type EditedMessage,
+  type MessageComposerProps,
+} from './ui/MessageComposer';
 
 export * from './api/send';
 export * from './ui/ComposerNote';
```

```diff
diff --git a/src/features/timeline/ui/ConversationTimeline.tsx b/src/features/timeline/ui/ConversationTimeline.tsx
--- a/src/features/timeline/ui/ConversationTimeline.tsx
+++ b/src/features/timeline/ui/ConversationTimeline.tsx
@@ -1,16 +1,15 @@
 import { useState, useCallback, useMemo, useEffect, type MouseEvent, useRef } from 'react';
 import { useTranslation } from 'react-i18next';
-import { useQuery, useQueryClient } from '@tanstack/react-query';
-import { useApiClient, queryKeys } from '@/shared/api';
+import { useQuery } from '@tanstack/react-query';
+import { useApiClient } from '@/shared/api';
 import { InlineError, ConfirmDialog } from '@/shared/ui';
 import { createTimeFormatter, createDayKey, createDayFormatter } from '@/shared/lib/datetime';
 import type { Seq } from '@/shared/lib/seq';
-import { type TimelineWindow, findMessage } from '../model/timeline-window';
+import type { TimelineWindow } from '../model/timeline-window';
 import { createRowBuilder } from '../model/timeline-rows';
 import { timelineQuery } from '../api/queries';
 import { useHistory } from '../api/history';
 import { Timeline, type ScrollTarget } from './Timeline';
-import { EditMessageDialog } from './EditMessageDialog';
 import { useMessageChange } from '../api/message-changes';
 import { reportVisibleRange, type SeqRange } from '../model/visible-range';
 
@@ -25,6 +24,9 @@ export interface ConversationTimelineProps {
   readonly onLatest: () => void; // removes ?seq= (Q13)
   readonly onReadableChange: (seq: Seq | null) => void; // newest seq while it is on screen at the live end
   readonly onSendAction: (action: 'retry' | 'discard', key: string) => void; // PR 09
+  /** F7 (Q2): the composer edits, so "Edit" in a row goes to the page. */
+  readonly onEdit: (messageId: string) => void;
+  readonly editingId: string | null;
 }
 
 export function ConversationTimeline(p: ConversationTimelineProps) {
@@ -39,6 +41,7 @@ export function ConversationTimeline(p: ConversationTimelineProps) {
     onLatest,
     onReadableChange,
     onSendAction,
+    onEdit,
   } = p;
   const [buildRows] = useState(createRowBuilder); // one builder per mounted timeline (Step 4.1)
   // F5 (Q4): tell the reconciliation which messages are on screen; forget them when this unmounts.
@@ -105,22 +108,18 @@ export function ConversationTimeline(p: ConversationTimelineProps) {
     onReadableChange(readable);
   }, [readable, onReadableChange]);
 
-  const queryClient = useQueryClient();
   const sectionRef = useRef<HTMLElement>(null); // passed to <Timeline sectionRef={sectionRef}>, the dialogs' focus fallback
   const change = useMessageChange(orgId, conversationId);
-  const [dialog, setDialog] = useState<{
-    readonly kind: 'edit' | 'delete';
-    readonly key: string;
-  } | null>(null);
+  const [deleting, setDeleting] = useState<string | null>(null); // the message ID in the confirmation
   const onRowAction = useCallback(
     (event: MouseEvent<HTMLButtonElement>) => {
       const { action, key } = event.currentTarget.dataset;
       if (key === undefined) return;
       if (action === 'retry' || action === 'discard') onSendAction(action, key);
-
-      if (action === 'edit' || action === 'delete') setDialog({ kind: action, key });
+      if (action === 'edit') onEdit(key);
+      if (action === 'delete') setDeleting(key);
     },
-    [onSendAction],
+    [onSendAction, onEdit],
   );
 
   const highlightKey = data?.highlightKey ?? null;
@@ -170,6 +169,7 @@ export function ConversationTimeline(p: ConversationTimelineProps) {
         conversationKey={conversationId}
         scrollTarget={scrollTarget}
         highlightKey={highlightKey}
+        editingKey={p.editingId}
         hasOlder={data.hasOlder}
         hasNewer={data.hasNewer}
         onNearStart={onNearStart}
@@ -180,24 +180,7 @@ export function ConversationTimeline(p: ConversationTimelineProps) {
         onRangeChange={onRangeChange}
       />
 
-      {dialog?.kind === 'edit' && (
-        <EditMessageDialog
-          initialText={
-            findMessage(
-              queryClient.getQueryData(queryKeys.timeline(orgId, conversationId)),
-              dialog.key,
-            )?.text ?? ''
-          }
-          onSave={(text) => {
-            change.mutate({ kind: 'edit', messageId: dialog.key, text });
-          }}
-          onClose={() => {
-            setDialog(null);
-          }}
-          fallbackFocus={sectionRef}
-        />
-      )}
-      {dialog?.kind === 'delete' && (
+      {deleting !== null && (
         <ConfirmDialog
           open
           title={t('timeline.deleteTitle')}
@@ -206,11 +189,11 @@ export function ConversationTimeline(p: ConversationTimelineProps) {
           pending={false} // optimistic: the dialog closes at once (E7)
           fallbackFocus={sectionRef}
           onConfirm={() => {
-            change.mutate({ kind: 'delete', messageId: dialog.key });
-            setDialog(null);
+            change.mutate({ kind: 'delete', messageId: deleting });
+            setDeleting(null);
           }}
           onClose={() => {
-            setDialog(null);
+            setDeleting(null);
           }}
         >
           {t('timeline.deleteBody')}
```

```diff
diff --git a/src/app/routes/ConversationPage.tsx b/src/app/routes/ConversationPage.tsx
--- a/src/app/routes/ConversationPage.tsx
+++ b/src/app/routes/ConversationPage.tsx
@@ -1,17 +1,32 @@
-import { useRef, useState, useCallback } from 'react';
+import { useRef, useState, useCallback, useEffect } from 'react';
 import { useParams, useSearchParams } from 'react-router';
-import { useQuery } from '@tanstack/react-query';
+import { useQuery, useQueryClient } from '@tanstack/react-query';
 import { InlineError } from '@/shared/ui';
-import { useApiClient, isApiError, ErrorCodes, personName } from '@/shared/api';
+import { useApiClient, isApiError, ErrorCodes, personName, queryKeys } from '@/shared/api';
 import { isUuid } from '@/shared/lib/ids';
 import { NotFoundPage } from './NotFoundPage';
 import { ConversationHeader, conversationQuery, useMarkRead } from '@/features/conversations';
 import { useTranslation } from 'react-i18next';
 import { meQuery } from '@/features/profile';
 import { usePerson, useLabelString } from '@/features/members';
-import { ConversationTimeline, parseSeqParam, timelineQuery } from '@/features/timeline';
+import {
+  ConversationTimeline,
+  findMessage,
+  lastOwnMessage,
+  parseSeqParam,
+  timelineQuery,
+  useMessageChange,
+  type TimelineWindow,
+} from '@/features/timeline';
 import type { Seq } from '@/shared/lib/seq';
-import { Composer, ComposerNote, useSendMessage } from '@/features/composer';
+import {
+  ComposerNote,
+  MessageComposer,
+  useSendMessage,
+  type EditedMessage,
+} from '@/features/composer';
+import { useAuthSession } from '@/features/auth';
+import { drafts } from '@/shared/lib/drafts';
 import { GroupDetails } from '@/features/groups';
 import { useGroupExit } from '../conversation-exit';
 
@@ -88,6 +103,59 @@ function ConversationView({
     [retry, discard],
   );
 
+  // F7 (Q2): the composer edits the message. `editing` holds the text of the moment the edit started.
+  const queryClient = useQueryClient();
+  const { mutate: change } = useMessageChange(orgId, conversationId);
+  const [editing, setEditing] = useState<EditedMessage | null>(null);
+  const editingId = editing?.messageId ?? null;
+  const cachedWindow = useCallback(
+    () => queryClient.getQueryData<TimelineWindow>(queryKeys.timeline(orgId, conversationId)),
+    [queryClient, orgId, conversationId],
+  );
+  const onEdit = useCallback(
+    (messageId: string) => {
+      const text = findMessage(cachedWindow(), messageId)?.text;
+      if (typeof text === 'string') setEditing({ messageId, text });
+    },
+    [cachedWindow],
+  );
+  const meId = me?.userId ?? '';
+  const onEditLast = useCallback(() => {
+    const message = lastOwnMessage(cachedWindow(), meId);
+    if (message === null) return false;
+    onEdit(message.id);
+    return true;
+  }, [cachedWindow, meId, onEdit]);
+  const stopEditing = useCallback(() => {
+    setEditing(null);
+  }, []);
+  const onSaveEdit = useCallback(
+    (messageId: string, text: string) => {
+      change({ kind: 'edit', messageId, text });
+      setEditing(null);
+    },
+    [change],
+  );
+  // The message was deleted meanwhile (here or on another device): there is nothing left to edit.
+  const editedIsGone = useQuery({
+    ...timelineQuery(api, orgId, conversationId),
+    enabled: false,
+    select: (w) => editingId !== null && (findMessage(w, editingId)?.deletedAt ?? null) !== null,
+  }).data;
+  if (editing !== null && editedIsGone === true) setEditing(null);
+
+  // TRD 7.2.5: a forced re-sign-in keeps the draft of the open conversation.
+  const session = useAuthSession();
+  useEffect(() => {
+    session.setDraftSource(() => {
+      const text = drafts.get(orgId, conversationId);
+      return text === '' ? null : { orgId, conversationId, text };
+    });
+    return () => {
+      session.setDraftSource(null);
+    };
+  }, [session, orgId, conversationId]);
+
   if (me === undefined) return null;
   return (
     <>
@@ -130,14 +198,22 @@ function ConversationView({
         onLatest={onLatest}
         onReadableChange={setReadable}
         onSendAction={onSendAction}
+        onEdit={onEdit}
+        editingId={editingId}
       />
       {ready && (isDirect || isGroup) && (
         <div className="border-t border-line bg-surface p-3">
           <ComposerNote peerLeft={peerLeft} />
-          <Composer
+          <MessageComposer
+            orgId={orgId}
+            conversationId={conversationId}
             label={t('composer.label', { name: isGroup ? groupName : name })}
             onSend={onSend}
             disabled={peerLeft}
+            editing={editing}
+            onSaveEdit={onSaveEdit}
+            onCancelEdit={stopEditing}
+            onEditLast={onEditLast}
           />
         </div>
       )}
```

```diff
diff --git a/src/shared/i18n/locales/en.json b/src/shared/i18n/locales/en.json
--- a/src/shared/i18n/locales/en.json
+++ b/src/shared/i18n/locales/en.json
@@ -94,9 +94,6 @@
     "moreActions": "More actions for your message",
     "edit": "Edit",
     "delete": "Delete",
-    "editTitle": "Edit message",
-    "editField": "Message",
-    "save": "Save",
     "deleteTitle": "Delete this message?",
     "deleteBody": "Everyone in this conversation will see “This message was deleted.” You cannot undo this.",
     "loadFailed": "We could not load more messages.",
```

**Tests.**

```tsx
// src/features/composer/ui/MessageComposer.test.tsx
import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import en from '@/shared/i18n/locales/en.json';
import { drafts } from '@/shared/lib/drafts';
import { MessageComposer, type MessageComposerProps } from './MessageComposer';

afterEach(() => {
  drafts.clear();
});
const send = (name: string) => screen.getByRole('button', { name });

it('CHT-14: an edit and the draft of a new message do not touch each other', () => {
  drafts.set('o', 'c', 'my draft');
  const props: MessageComposerProps = {
    orgId: 'o',
    conversationId: 'c',
    label: 'New message',
    disabled: false,
    editing: { messageId: 'm', text: '**old** text' },
    onSend: vi.fn(),
    onSaveEdit: vi.fn(),
    onCancelEdit: vi.fn(),
    onEditLast: () => false,
  };
  const view = render(<MessageComposer {...props} />);
  const editor = screen.getByRole('textbox', { name: en.composer.editLabel });
  expect(editor).toHaveTextContent('old text');
  expect(editor.querySelector('.composer-bold')).toHaveTextContent('old');
  expect(send(en.composer.save)).toBeDisabled(); // unchanged
  expect(screen.getByText(en.composer.editing)).toBeVisible();
  view.rerender(<MessageComposer {...props} editing={null} />);
  expect(screen.getByRole('textbox', { name: 'New message' })).toHaveTextContent('my draft');
  expect(drafts.get('o', 'c')).toBe('my draft');
});
```

```diff
diff --git a/src/features/timeline/ui/render-isolation.test.tsx b/src/features/timeline/ui/render-isolation.test.tsx
--- a/src/features/timeline/ui/render-isolation.test.tsx
+++ b/src/features/timeline/ui/render-isolation.test.tsx
@@ -92,6 +92,8 @@ function renderSidebarAndTimeline(wrapper: ComponentType<{ children: ReactNode }
         onLatest={noop}
         onReadableChange={noop}
         onSendAction={noop}
+        onEdit={noop}
+        editingId={null}
       />
     </MemoryRouter>,
     { wrapper },
```

```diff
diff --git a/src/features/realtime/ui/render-isolation.test.tsx b/src/features/realtime/ui/render-isolation.test.tsx
--- a/src/features/realtime/ui/render-isolation.test.tsx
+++ b/src/features/realtime/ui/render-isolation.test.tsx
@@ -116,6 +116,8 @@ async function setup(open: string) {
         onLatest={vi.fn()}
         onReadableChange={vi.fn()}
         onSendAction={vi.fn()}
+        onEdit={vi.fn()}
+        editingId={null}
       />
     </MemoryRouter>,
     { wrapper },
```

```diff
diff --git a/e2e/timeline/edit-delete.spec.ts b/e2e/timeline/edit-delete.spec.ts
--- a/e2e/timeline/edit-delete.spec.ts
+++ b/e2e/timeline/edit-delete.spec.ts
@@ -24,10 +24,13 @@ test('CHT-14: an edit shows at once and "(edited)" after the answer', async ({
   await last.hover();
   await last.getByRole('button', { name: t('timeline.moreActions') }).click();
   await last.getByRole('button', { name: t('timeline.edit') }).click();
-  const dialog = page.getByRole('dialog', { name: t('timeline.editTitle') });
+  const editor = page.getByRole('textbox', { name: t('composer.editLabel') });
+  await expect(editor).toBeFocused();
+  await expect(last.locator('[data-editing]')).toHaveCount(1);
+  await expect(page.getByRole('button', { name: t('composer.save') })).toBeDisabled(); // nothing changed yet
   await expectNoA11yViolations(page);
-  await dialog.getByRole('textbox').fill('سلام، ویرایش شد');
-  await dialog.getByRole('button', { name: t('timeline.save') }).click();
+  await editor.fill('سلام، ویرایش شد');
+  await page.getByRole('button', { name: t('composer.save') }).click();
   const paragraph = page
     .getByTestId('timeline')
     .locator('.message-body p', { hasText: 'سلام، ویرایش شد' });
@@ -79,8 +82,8 @@ test('CHT-14: a refused edit rolls back', async ({ page, context, t, allowConsol
   allowConsoleErrors(/status of 429/);
   api.conversations.problemNext = { status: 429, code: 'RATE_LIMITED' };
   await last.getByRole('button', { name: t('timeline.edit') }).click();
-  await page.getByRole('dialog').getByRole('textbox').fill('changed');
-  await page.getByRole('button', { name: t('timeline.save') }).click();
+  await page.getByRole('textbox', { name: t('composer.editLabel') }).fill('changed');
+  await page.getByRole('button', { name: t('composer.save') }).click();
   await expect.poll(() => api.conversations.writes.length).toBe(1);
   await expect.poll(() => last.locator('.message-body').innerText()).toBe(original);
 });
@@ -101,8 +104,8 @@ test('CHT-14: MESSAGE_DELETED replaces the row and preview', async ({
   const last = api.conversations.list.find((c) => c.id === DM_SARA)?.messages.at(-1);
   if (last)
     Object.assign(last, { version: last.version + 1, deletedAt: last.createdAt, text: null });
-  await page.getByRole('dialog').getByRole('textbox').fill('new edit');
-  await page.getByRole('button', { name: t('timeline.save') }).click();
+  await page.getByRole('textbox', { name: t('composer.editLabel') }).fill('new edit');
+  await page.getByRole('button', { name: t('composer.save') }).click();
   await expect(row).toContainText(t('timeline.deleted'));
   await expect(page.locator('a[aria-current=page]')).toContainText(t('timeline.deleted'));
 });
```

**How to check it yourself.** With the backend, as Mehmet in the DM with Ines:

1. Type a draft, open another conversation, come back: the draft is there with its formatting. DevTools › Application ›
   Local and Session Storage: it is **not** there.
2. Send a message, press ↑: the message is in the text box, its row is highlighted. Change it, press Enter. Network:
   one `PATCH` with the Markdown in the body. The row says "(edited)".
3. ↑, change, Esc: no request, and your draft is back.
4. With the message open for editing, delete it in a second browser: the edit closes and the row says "This message was
   deleted.".
5. Type a draft, then delete `lalo.auth.v1` in DevTools › Application › Local Storage in another tab: "Your session
   ended." Sign in again: the draft is back.

**Common mistakes.** One composer that changes its text when an edit starts: undo would bring the draft into the edited
message. Different `key`s make that impossible.

**Review checklist.** Only the page knows both the timeline and the composer; the edit is saved with the F4 mutation; a
composer that is off because the peer left (CHT-12) still opens for an edit; opening a conversation does not move the
focus into the text.

### PR 05 — End-to-end specs (`mf7/pr05`)

These specs ran in Chrome during planning. They use `/dev/preview` where they can, because it needs no sign-in.

#### Step 5.1 — Formatting, toolbar, links and the message body

**Why.** Shortcuts, focus and selection exist only in a real browser.

**Concepts.** J12, J14; `:dir()` and boxes (H15, F6).

**Files.** `e2e/support/composer.ts`, `e2e/composer/formatting.spec.ts`, `e2e/timeline/message-body.spec.ts` (new).

**Key code.**

```ts
// e2e/support/composer.ts
import type { Locator, Page } from '@playwright/test';
import { expect, type Translate } from './fixtures';

/** The design preview has the real composer and timeline, without a sign-in. */
export async function openPreviewComposer(page: Page, t: Translate): Promise<Locator> {
  await page.goto('/dev/preview');
  const composer = page.getByRole('textbox', {
    name: t('composer.label', { name: 'Release team' }),
  });
  await composer.click();
  return composer;
}

/** The body of the newest message in the timeline. */
export function lastBody(page: Page): Locator {
  return page.getByTestId('timeline').locator('li[data-key]').last().locator('.message-body');
}

/** Send with Enter and wait until the composer is empty and the message is on screen. */
export async function sendWithEnter(page: Page, composer: Locator): Promise<Locator> {
  await page.keyboard.press('Enter');
  await expect(composer).toHaveText('');
  const body = lastBody(page);
  await expect(body).toBeInViewport();
  return body;
}

/**
 * A real copy and paste. The page puts exactly these types on the clipboard, as another site could, and the browser
 * delivers them with Ctrl+V. (navigator.clipboard.write() would clean the HTML first.)
 */
export async function pasteTypes(page: Page, types: Readonly<Record<string, string>>) {
  await page.evaluate((data) => {
    document.addEventListener(
      'copy',
      (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
        for (const [type, value] of Object.entries(data)) event.clipboardData?.setData(type, value);
      },
      { capture: true, once: true },
    );
  }, types);
  await page.keyboard.press('ControlOrMeta+C');
  await page.keyboard.press('ControlOrMeta+V');
}
```

**Tests.**

```ts
// e2e/composer/formatting.spec.ts
import { expect, test } from '../support/fixtures';
import { openPreviewComposer, sendWithEnter } from '../support/composer';

test('CHT-04: Markdown shortcuts format the text while typing, and the message shows it', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.type('**bold** _italic_ ~~gone~~ `code` [docs](https://x.example/a_b)');
  await expect(composer.locator('.composer-bold')).toHaveText('bold');
  await expect(composer.locator('.composer-italic')).toHaveText('italic');
  await expect(composer.locator('.composer-strike')).toHaveText('gone');
  await expect(composer.locator('.composer-code')).toHaveText('code');
  await expect(composer.locator('a')).toHaveText('docs');
  const body = await sendWithEnter(page, composer);
  await expect(body.locator('strong')).toHaveText('bold');
  await expect(body.locator('em')).toHaveText('italic');
  await expect(body.locator('s')).toHaveText('gone');
  await expect(body.locator('code')).toHaveText('code');
  await expect(body.locator('a')).toHaveAttribute('href', 'https://x.example/a_b');
  await expect(body.locator('a')).toHaveAttribute('title', 'https://x.example/a_b');
});

test('CHT-04: headings, lists and quotes stay text; names and addresses with "_" stay as typed', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  const lines = [
    '# title',
    '- item',
    '> quote',
    '1. one',
    '__init__ snake_case_name',
    'https://x.example/a_b_c',
  ];
  for (const [i, line] of lines.entries()) {
    if (i > 0) await page.keyboard.press('Shift+Enter');
    await page.keyboard.type(line);
  }
  await expect(composer.locator('h1, ul, ol, blockquote, .composer-bold')).toHaveCount(0);
  const body = await sendWithEnter(page, composer);
  expect(await body.innerText()).toBe(lines.join('\n'));
  await expect(body.locator('a')).toHaveAttribute('href', 'https://x.example/a_b_c');
});

test('CHT-04: a code block with ```: Enter adds lines, a closing ``` ends it', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.type('Query:');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('```sql');
  await page.keyboard.press('Enter');
  const block = composer.locator('.composer-code-block');
  await expect(block).toBeVisible();
  await page.keyboard.type('SELECT *');
  await page.keyboard.press('Enter');
  await page.keyboard.type('  FROM t_a_b;');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('```');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Done');
  await expect(block).toHaveText('SELECT *  FROM t_a_b;');
  const body = await sendWithEnter(page, composer);
  expect(await body.locator('pre').textContent()).toBe('SELECT *\n  FROM t_a_b;\n');
  await expect(body.locator('p').last()).toHaveText('Done');
});

test('CHT-04: keyboard shortcuts toggle formats; Ctrl+U does nothing', async ({ page, t }) => {
  const composer = await openPreviewComposer(page, t);
  const bold = page.getByRole('button', { name: t('composer.tools.bold'), exact: true });
  await page.keyboard.press('ControlOrMeta+B');
  await expect(bold).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.type('b');
  await page.keyboard.press('ControlOrMeta+B');
  await expect(bold).toHaveAttribute('aria-pressed', 'false');
  for (const keys of ['ControlOrMeta+I', 'ControlOrMeta+E', 'ControlOrMeta+Shift+X']) {
    await page.keyboard.type(' ');
    await page.keyboard.press(keys);
    await page.keyboard.type('x');
    await page.keyboard.press(keys);
  }
  await page.keyboard.press('ControlOrMeta+U');
  await page.keyboard.type(' u');
  const body = await sendWithEnter(page, composer);
  expect(await body.locator('p').innerHTML()).toBe(
    '<strong>b</strong> <em>x</em> <code>x</code> <s>x</s> u',
  );
});

test('TRD 8.8: the toolbar is one Tab stop with arrow keys; Alt+F10 and Esc move between text and toolbar', async ({
  page,
  t,
  expectNoA11yViolations,
}) => {
  const composer = await openPreviewComposer(page, t);
  const toolbar = page.getByRole('toolbar', { name: t('composer.toolbar') });
  await expect(toolbar.locator('button[tabindex="0"]')).toHaveCount(1);
  await page.keyboard.press('Alt+F10');
  await expect(toolbar.getByRole('button', { name: t('composer.tools.bold') })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  const italic = toolbar.getByRole('button', { name: t('composer.tools.italic') });
  await expect(italic).toBeFocused();
  await page.keyboard.press('Space');
  await expect(italic).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(composer).toBeFocused();
  await page.keyboard.type('slanted');
  await expect(composer.locator('.composer-italic')).toHaveText('slanted');
  await expectNoA11yViolations(page);
});

test('CHT-04: the link dialog adds, changes and removes a link, and refuses unsafe addresses', async ({
  page,
  t,
  expectNoA11yViolations,
}) => {
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.type('see docs');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft'); // select "docs"
  await page.keyboard.press('ControlOrMeta+K');
  const dialog = page.getByRole('dialog', { name: t('composer.link.addTitle') });
  await expect(dialog.getByLabel(t('composer.link.text'))).toHaveValue('docs');
  const address = dialog.getByLabel(t('composer.link.address'));
  await expect(address).toBeFocused();
  await address.fill('javascript:alert(1)');
  await page.keyboard.press('Enter');
  await expect(dialog.getByText(t('composer.link.invalid'))).toBeVisible();
  await expectNoA11yViolations(page);
  await address.fill('x.example/docs');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(composer).toBeFocused();
  await expect(composer.locator('a')).toHaveText('docs');
  await page.keyboard.press('ControlOrMeta+K');
  const edit = page.getByRole('dialog', { name: t('composer.link.editTitle') });
  await expect(edit.getByLabel(t('composer.link.address'))).toHaveValue('https://x.example/docs');
  await edit.getByRole('button', { name: t('composer.link.remove') }).click();
  await expect(composer.locator('a')).toHaveCount(0);
  await expect(composer).toHaveText('see docs');
});
```

```ts
// e2e/timeline/message-body.spec.ts
import { expect, test } from '../support/fixtures';
import { openPreviewComposer, sendWithEnter } from '../support/composer';

test('TRD 8.4: code and links in a Persian sentence keep their own character order', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.insertText('تابع ');
  await page.keyboard.type('`getUser()`');
  await page.keyboard.insertText(' را ببین');
  const body = await sendWithEnter(page, composer);
  const order = await body.locator('code').evaluate((code) => {
    const text = code.firstChild;
    if (text === null) return [];
    return ['g', '(', ')'].map((char) => {
      const at = text.textContent?.indexOf(char) ?? 0;
      const range = document.createRange();
      range.setStart(text, at);
      range.setEnd(text, at + 1);
      return range.getBoundingClientRect().x;
    });
  });
  expect(order).toEqual([...order].sort((a, b) => a - b)); // g … ( … ) from left to right
  expect(await body.locator('p').evaluate((p) => p.matches(':dir(rtl)'))).toBe(true);
});

test('F7: long words and long addresses wrap inside the row on a narrow screen', async ({
  page,
  t,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.insertText(`${'x'.repeat(300)} https://x.example/${'path-'.repeat(60)}`);
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('```');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('y'.repeat(300));
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(composer).toHaveText('');
  const overflow = await page
    .getByTestId('timeline')
    .evaluate((area) => area.scrollWidth - area.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
```

**How to check it yourself.** `npm run build`, then
`npx playwright test e2e/composer/formatting.spec.ts --project=chromium --headed`: you see the typing.
`npx playwright test --ui` shows each step with a picture of the page.

**Common mistakes.** `composer.fill('**x**')` to test shortcuts: `fill` inserts everything at once, and shortcuts react
to single characters. Use `keyboard.type`.

**Review checklist.** Strings come from `t()`; axe runs on the toolbar, on the open dialog and on its error.

#### Step 5.2 — Paste, IME, direction, counter, touch

**Why.** The security and input rules of the milestone.

**Concepts.** J10, J11, J13, J14, J15.

**Files.** `e2e/composer/input.spec.ts` (new).

**Key code.** `pasteTypes()` (Step 5.1) makes the page put raw HTML on the real clipboard, as another site can. The
modern `navigator.clipboard.write()` would clean the HTML first, and the test would prove nothing.

**Tests.**

```ts
// e2e/composer/input.spec.ts
import { devices } from '@playwright/test';
import { expect, test } from '../support/fixtures';
import { lastBody, openPreviewComposer, pasteTypes, sendWithEnter } from '../support/composer';

test('TRD 10.6: pasting HTML inserts only its plain text', async ({ page, t }) => {
  const composer = await openPreviewComposer(page, t);
  await pasteTypes(page, {
    'text/html':
      '<b>Bold</b><img src="x" onerror="window.__pasted = true"><table style="position:fixed;inset:0"><tr><td>cell</td></tr></table>',
    'text/plain': 'Bold\ncell',
    'application/x-lexical-editor': JSON.stringify({
      namespace: 'lalo-composer',
      nodes: [{ type: 'heading', tag: 'h1', version: 1, children: [] }],
    }),
  });
  await expect(composer.locator('p')).toHaveText(['Bold', 'cell']);
  await expect(composer.locator('b, strong, .composer-bold, img, table, h1, [style]')).toHaveCount(
    0,
  );
  expect(await page.evaluate(() => '__pasted' in window)).toBe(false);
  const body = await sendWithEnter(page, composer);
  expect(await body.innerText()).toBe('Bold\ncell');
});

test('TRD 8.5: pasted Markdown stays text; an address pasted over selected text makes a link', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  await pasteTypes(page, { 'text/plain': '**not bold** ' });
  await page.keyboard.type('docs');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft');
  await pasteTypes(page, { 'text/plain': 'https://x.example/docs' });
  await expect(composer.locator('a')).toHaveText('docs');
  const body = await sendWithEnter(page, composer);
  expect(await body.innerText()).toBe('**not bold** docs');
  await expect(body.locator('a')).toHaveAttribute('href', 'https://x.example/docs');
});

test('TRD 8.5: pasted lines in a code block stay in the block', async ({ page, t }) => {
  const composer = await openPreviewComposer(page, t);
  await page.getByRole('button', { name: t('composer.tools.codeBlock') }).click();
  await pasteTypes(page, { 'text/plain': 'a {\n\tb\n\n\n}' });
  await expect(composer.locator('.composer-code-block')).toHaveCount(1);
  await expect(composer.locator('p')).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(composer).toHaveText('');
  expect(await lastBody(page).locator('pre').textContent()).toBe('a {\n\tb\n\n\n}\n');
});

test('CHT-03: Enter during an IME composition does not send', async ({ page, t }) => {
  const composer = await openPreviewComposer(page, t);
  const rows = await page
    .getByTestId('timeline')
    .locator('li')
    .first()
    .getAttribute('aria-setsize');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'にほん', selectionStart: 3, selectionEnd: 3 });
  await expect(composer).toHaveText('にほん');
  await page.keyboard.press('Enter');
  await expect(composer).toContainText('にほん'); // still in the composer
  await expect(page.getByTestId('timeline').locator('li').first()).toHaveAttribute(
    'aria-setsize',
    rows ?? '',
  );
  await cdp.send('Input.insertText', { text: '日本' }); // the IME commits
  await expect(composer).toHaveText('日本');
  const body = await sendWithEnter(page, composer);
  await expect(body).toHaveText('日本');
});

test('TRD 8.4: Persian and English lines keep their own direction in the editor and in the message', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.type('سلام **دنیا**');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('Hello world');
  const lines = composer.locator('p');
  await expect(lines).toHaveCount(2);
  const direction = (el: Element) => (el.matches(':dir(rtl)') ? 'rtl' : 'ltr');
  expect(await lines.nth(0).evaluate(direction)).toBe('rtl');
  expect(await lines.nth(1).evaluate(direction)).toBe('ltr');
  expect(await page.locator('html').getAttribute('dir')).toBe('ltr');
  const body = await sendWithEnter(page, composer);
  await expect(body.locator('strong')).toHaveText('دنیا');
  // One paragraph with two lines: the Persian line starts further right than the English one.
  const starts = await body.locator('p').evaluate((p) => {
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    const startOf = (needle: string) => {
      walker.currentNode = p;
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        const at = node.textContent?.indexOf(needle) ?? -1;
        if (at < 0) continue;
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + 1);
        return range.getBoundingClientRect().x;
      }
      return NaN;
    };
    return { persian: startOf('س'), english: startOf('H'), left: p.getBoundingClientRect().x };
  });
  expect(starts.persian).toBeGreaterThan(starts.english + 100);
  expect(starts.english - starts.left).toBeLessThan(5);
});

test('CHT-03: the counter shows from 9,000 characters and Send stops above 10,000', async ({
  page,
  t,
  expectNoA11yViolations,
}) => {
  const composer = await openPreviewComposer(page, t);
  const send = page.getByRole('button', { name: t('composer.send') });
  await page.keyboard.insertText('😀'.repeat(8_999));
  await expect(page.getByText('of 10,000')).toHaveCount(0);
  await page.keyboard.insertText('a');
  await expect(page.getByText('9,000 of 10,000')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: t('composer.nearLimit') })).toHaveCount(
    1,
  );
  await page.keyboard.insertText('b'.repeat(1_000));
  await expect(send).toBeEnabled();
  await page.keyboard.type('c');
  await expect(page.getByText('10,001 of 10,000')).toBeVisible();
  await expect(page.getByText(t('composer.tooLong'))).toBeVisible();
  await expect(send).toBeDisabled();
  await page.keyboard.press('Enter'); // nothing is sent and nothing is lost
  await expect(composer).toContainText('bc');
  await expectNoA11yViolations(page);
  await page.keyboard.press('Backspace');
  await expect(send).toBeEnabled();
});

test.describe('touch device', () => {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['Pixel 7'];
  test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

  test('TRD 8.5: Enter adds a line on a touch device and the button sends', async ({ page, t }) => {
    await page.goto('/dev/preview');
    const composer = page.getByRole('textbox');
    await composer.tap();
    await page.keyboard.type('one');
    await page.keyboard.press('Enter');
    await page.keyboard.type('two');
    await expect(composer.locator('p')).toHaveText(['one', 'two']);
    await expect(composer).toHaveAccessibleDescription(t('composer.touchHint'));
    await page.getByRole('button', { name: t('composer.send') }).tap();
    await expect(composer).toHaveText('');
    expect(await lastBody(page).innerText()).toBe('one\ntwo');
  });
});
```

**How to check it yourself.** Run the file. Check that the clipboard tests pass even when plain text is absent (D-18). By hand on a Mac: add the Japanese keyboard in
System Settings, type "nihon" and press Enter once: the word is accepted, nothing is sent; the second Enter sends.

**Common mistakes.** Typing Japanese characters with `keyboard.type`: no composition happens, and the test passes
without testing anything.

**Review checklist.** The IME test checks both sides: the text is still in the composer **and** the timeline has no new
row.

#### Step 5.3 — Editing and drafts

**Why.** ↑, Esc, drafts and the forced re-sign-in cross four modules, so they need the whole app.

**Concepts.** J16; `FakeApi`, `FakeRealtime` (F5).

**Files.** `e2e/composer/edit.spec.ts` (new).

**Key code.** Only the spec below; its helpers are in the file.

**Tests.**

```ts
// e2e/composer/edit.spec.ts
import type { Page } from '@playwright/test';
import { ACME, FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openConversation } from '../support/auth-flow';
import { DM_AHMED, DM_SARA } from '../support/chat-data';
import { messageDeleted } from '../support/frames';
import { expect, test, type Translate } from '../support/fixtures';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});

const newMessage = (page: Page, t: Translate, name: string) =>
  page.getByRole('textbox', { name: t('composer.label', { name }) });
const editor = (page: Page, t: Translate) =>
  page.getByRole('textbox', { name: t('composer.editLabel') });

test('CHT-14: ↑ in an empty composer edits my last message with its formatting; Enter saves Markdown', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  api.conversations.edit(DM_SARA, 60, '**سلام** Sara, see `a_b`\nline two');
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await newMessage(page, t, 'Sara').click();
  await page.keyboard.press('ArrowUp');
  await expect(editor(page, t)).toBeFocused();
  await expect(editor(page, t).locator('.composer-bold')).toHaveText('سلام');
  await expect(editor(page, t).locator('.composer-code')).toHaveText('a_b');
  await expect(editor(page, t).locator('p')).toHaveCount(2);
  await expect(page.locator('[data-seq="60"] [data-editing]')).toHaveCount(1);
  await expectNoA11yViolations(page);
  await page.keyboard.type(' and more');
  await page.keyboard.press('Enter');
  await expect.poll(() => api.conversations.writes.length).toBe(1);
  expect(api.conversations.messagesOf(DM_SARA).at(-1)?.text).toBe(
    '**سلام** Sara, see `a_b`\nline two and more',
  );
  await expect(newMessage(page, t, 'Sara')).toBeFocused();
  await expect(page.locator('[data-editing]')).toHaveCount(0);
  // Enter without a change closes the edit and sends nothing.
  await page.keyboard.press('ArrowUp');
  await expect(editor(page, t)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(newMessage(page, t, 'Sara')).toBeFocused();
  expect(api.conversations.writes).toHaveLength(1);
});

test('CHT-14: Esc cancels the edit, sends nothing and brings the draft back', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await newMessage(page, t, 'Sara').click();
  await page.keyboard.type('my **draft**');
  await page.keyboard.press('ArrowUp'); // not empty: the caret moves, nothing else
  await expect(editor(page, t)).toHaveCount(0);
  const row = page.locator('[data-seq="60"]');
  await row.getByRole('button', { name: t('timeline.moreActions') }).press('Enter');
  await row.getByRole('button', { name: t('timeline.edit') }).click();
  await editor(page, t).fill('changed');
  await page.keyboard.press('Escape');
  await expect(newMessage(page, t, 'Sara')).toBeFocused();
  await expect(newMessage(page, t, 'Sara')).toHaveText('my draft');
  await expect(newMessage(page, t, 'Sara').locator('.composer-bold')).toHaveText('draft');
  expect(api.conversations.writes).toHaveLength(0);
});

test('CHT-15: an edit ends when the message is deleted on another device', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await expect.poll(() => api.realtime.sockets.length).toBeGreaterThan(0);
  await newMessage(page, t, 'Sara').click();
  await page.keyboard.press('ArrowUp');
  await expect(editor(page, t)).toBeFocused();
  const last = api.conversations.messagesOf(DM_SARA).at(-1);
  if (last === undefined) throw new Error('Missing message fixture');
  Object.assign(last, { text: null, version: last.version + 1, deletedAt: last.createdAt });
  api.realtime.send(messageDeleted(ACME.id, DM_SARA, last));
  await expect(page.locator('[data-seq="60"]')).toContainText(t('timeline.deleted'));
  await expect(editor(page, t)).toHaveCount(0);
  await expect(newMessage(page, t, 'Sara')).toBeVisible();
});

test('TRD 7.1: each conversation keeps its own draft in memory; a send clears it', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await newMessage(page, t, 'Sara').click();
  await page.keyboard.type('for _Sara_');
  await page.locator(`a[href$="${DM_AHMED}"]`).click();
  await expect(newMessage(page, t, 'احمد')).toHaveText('');
  await newMessage(page, t, 'احمد').click();
  await page.keyboard.type('برای احمد');
  await page.locator(`a[href$="${DM_SARA}"]`).click();
  await expect(newMessage(page, t, 'Sara').locator('.composer-italic')).toHaveText('Sara');
  await newMessage(page, t, 'Sara').click();
  await page.keyboard.press('Enter');
  await expect.poll(() => api.conversations.sends.map((s) => s.text)).toEqual(['for _Sara_']);
  await page.locator(`a[href$="${DM_AHMED}"]`).click();
  await expect(newMessage(page, t, 'احمد')).toHaveText('برای احمد');
  await page.locator(`a[href$="${DM_SARA}"]`).click();
  await expect(newMessage(page, t, 'Sara')).toHaveText('');
  // Memory only: nothing of a draft reaches the browser's storage (TRD 10.7).
  const stored = await page.evaluate(() =>
    JSON.stringify([Object.values(localStorage), Object.values(sessionStorage)]),
  );
  expect(stored).not.toContain('برای احمد');
});

test('TRD 7.2.5: a forced re-sign-in keeps the draft of the open conversation', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await expect.poll(() => api.realtime.sockets.length).toBeGreaterThan(0);
  await newMessage(page, t, 'Sara').click();
  await page.keyboard.type('half a **thought**');
  await api.realtime.last.close({ code: 4001, reason: 'SESSION_REVOKED' });
  await expect(page.getByRole('heading', { name: t('auth.sessionEnded.title') })).toBeVisible();
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await expect(page).toHaveURL(new RegExp(`${DM_SARA}$`));
  await expect(newMessage(page, t, 'Sara')).toHaveText('half a thought');
  await expect(newMessage(page, t, 'Sara').locator('.composer-bold')).toHaveText('thought');
  expect(await page.evaluate(() => sessionStorage.getItem('lalo.reauth.v1'))).toBeNull();
});
```

**How to check it yourself.** `npx playwright test e2e/composer/edit.spec.ts --project=chromium --headed`.

**Common mistakes.** Pressing ↑ right after Enter in a test: while the send waits, ↑ does nothing on purpose.

**Review checklist.** The draft test also proves that nothing reached the browser's storage.

### PR 06 — Integration and milestone close (`mf7/pr06`)

#### Step 6.1 — The real backend stores what we write

**Why.** The fakes accept any text. The real server normalizes it (backend TRD 12.7), and CHT-04 promises that it
changes nothing else.

**Concepts.** None new (F1 Step 9.2, F5 integration).

**Files.** `e2e-integration/composer.spec.ts` (new), `README.md`.

**Key code and tests.** This spec was **not** run during planning.

```ts
// e2e-integration/composer.spec.ts
import { randomUUID } from 'node:crypto';
import { expect, test } from '../e2e/support/fixtures';
import { orgIdBySlug, tokenFor } from './support/backend';
import { signInOnKeycloak } from './support/keycloak';

/**
 * CHT-04 and CHT-14 against the local stack: the real backend stores the Markdown exactly as the composer writes it, and
 * an edit with ↑ changes it. Each run adds one message to the seeded Mehmet–Ines DM.
 */
test('CHT-04 (integration): a formatted Persian message is stored as Markdown and edited with ↑', async ({
  page,
  request,
  t,
  expectNoA11yViolations,
}) => {
  const orgId = await orgIdBySlug(request, 'mehmet@acme.test', 'acme-design');
  await signInOnKeycloak(page, t, 'mehmet@acme.test');
  await page.goto(`/o/${orgId}/members`);
  await page.getByRole('button', { name: t('members.messageTo', { name: '@ines' }) }).click();
  await expect(page).toHaveURL(/\/c\/[0-9a-f-]{36}$/);
  const conversationId = page.url().slice(-36);

  const id = randomUUID().slice(0, 8);
  await page.getByRole('textbox', { name: t('composer.label', { name: '@ines' }) }).click();
  await page.keyboard.type(`**فوری** ${id}: \`release_plan.md\``);
  const created = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().endsWith('/messages') && r.status() === 201,
  );
  await page.keyboard.press('Enter');
  await created;

  const newest = async (): Promise<unknown> => {
    const response = await request.get(
      `http://127.0.0.1:8080/v1/orgs/${orgId}/conversations/${conversationId}/messages?limit=1`,
      { headers: { Authorization: `Bearer ${await tokenFor(request, 'mehmet@acme.test')}` } },
    );
    return response.json();
  };
  const markdown = `**فوری** ${id}: \`release_plan.md\``;
  expect(await newest()).toMatchObject({ items: [{ text: markdown, version: 1 }] });

  await expect(page.getByText(t('timeline.sending'))).toHaveCount(0); // ↑ waits for the confirmed message
  await page.keyboard.press('ArrowUp');
  const editor = page.getByRole('textbox', { name: t('composer.editLabel') });
  await expect(editor).toBeFocused();
  const edited = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.ok());
  await page.keyboard.type(' ✓');
  await page.keyboard.press('Enter');
  await edited;
  expect(await newest()).toMatchObject({ items: [{ text: `${markdown} ✓`, version: 2 }] });
  const row = page.getByTestId('timeline').locator('li[data-key]').last();
  await expect(row.locator('strong')).toHaveText('فوری');
  await expect(row).toContainText(t('timeline.edited'));
  await expectNoA11yViolations(page);
});
```

```diff
diff --git a/README.md b/README.md
--- a/README.md
+++ b/README.md
@@ -48,12 +48,17 @@ address. The account and accepted invitation record remain until the local stack
 
 Open Members and choose Message next to an active member. You can also open a conversation
 from the sidebar. Use Alt+Up or Alt+Down to move between conversations. Scroll up to load older
-messages. You can edit or delete your own messages. Failed sends stay in this tab until you retry,
+messages. Write with Markdown (`**bold**`, `_italic_`, `` `code` ``, a line with three backticks for a code block) or with the
+toolbar. Press Up in an empty box to edit your last message; Esc cancels. Unsent text stays in this tab, per conversation, until
+you send it, sign out or reload. You can edit or delete your own messages. Failed sends stay in this tab until you retry,
 discard them or leave the app. Messages and changes from other browsers appear live. If the connection drops, the app reconnects and checks for missed changes.
 
 Each of the direct message and live delivery tests adds one message to the seeded Mehmet–Ines conversation per run (two for the full suite).
 Run either flow with `npm run test:integration -- messages.spec.ts` or `npm run test:integration -- realtime.spec.ts`.
 
+The composer test adds one formatted message to the same conversation per run. Run it alone with
+`npm run test:integration -- composer.spec.ts`.
+
 The group test creates one group per run, `Release team <id>`, and leaves it with Mehmet as creator and Ahmed as a member.
 Sara can create 20 groups per hour. Run this flow alone with `npm run test:integration -- groups.spec.ts`.
 
```

**How to check it yourself.** With the local stack (`make up`, `make run`, `make seed`):
`npm run test:integration -- composer.spec.ts`, then the whole suite: `npm run test:integration`.

**Common mistakes.** Running it in a loop: each run adds one message to the Mehmet–Ines conversation.

**Review checklist.** The test compares the **stored** text with the Markdown, not only what the page shows.

#### Step 6.2 — Close the milestone

**Why.** The milestone is done when every row of section 7 passes, the TRD and the changelog reflect the answers, and
the guide says so.

**Concepts.** None new.

**Files.** `docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` ("At a glance": F7 **Done**; the F7 section: a
"Decisions" paragraph and the agent prompt link, as F5 and F6 have), `docs/TRD.md` 1.3 only if you want an F7 line
there, this plan (status line, section 9).

**Key code.** No code.

**Tests.** `npm run verify`; `npm run test:integration`.

**How to check it yourself.** Section 7, row by row.

**Common mistakes.** Marking the milestone done with a `fixme` test left.

**Review checklist.** Status lines match the result.

---

## 7. Deliverable → test

Commands: unit and component `npm test -- <name>`; mocked e2e
`npm run build && npx playwright test <spec> --project=chromium`; integration
`npm run test:integration -- composer.spec.ts`.

| # | Deliverable | File | Test name (start) |
| --- | --- | --- | --- |
| 1 | Round trip: corpus through the real editor, text and formatting | `src/features/composer/editor/message-nodes.test.ts` | `CHT-04: %j survives the editor` (24 texts); `CHT-14: loading and reading back an unchanged message…` |
| 2 | Round trip: reader, writer, rendered text | `src/shared/content/message-doc.test.ts` | `CHT-04: %j → editor document → Markdown reads the same` (24); `CHT-04: %j shows the same text as the editor` (23) |
| 3 | Property test | `src/shared/content/message-doc.test.ts` | `CHT-04: 2,000 random documents: the text a reader sees is always the text in the editor` |
| 4 | Text goes out as typed, or escaped when it looks like Markdown | `src/shared/content/message-doc.test.ts` | `CHT-04: plain text is sent as typed…`; `CHT-04: text that looks like Markdown is escaped…`; `CHT-04: bold on a quoted Persian word…` |
| 5 | Pasting HTML inserts only text | `e2e/composer/input.spec.ts` | `TRD 10.6: pasting HTML inserts only its plain text` |
| 6 | Pasted Markdown, pasted addresses, paste in a code block | `e2e/composer/input.spec.ts` | `TRD 8.5: pasted Markdown stays text…`; `TRD 8.5: pasted lines in a code block…` |
| 7 | IME through the DevTools Protocol | `e2e/composer/input.spec.ts` | `CHT-03: Enter during an IME composition does not send` |
| 8 | Persian and English lines keep their direction, editor and message | `e2e/composer/input.spec.ts` | `TRD 8.4: Persian and English lines keep their own direction…` |
| 9 | Counter from 9,000, Send off above 10,000 | `e2e/composer/input.spec.ts`; `src/features/composer/ui/Composer.test.tsx` | `CHT-03: the counter shows from 9,000…`; `CHT-03: Send is off for blank and for too long text…` |
| 10 | Enter on touch devices | `e2e/composer/input.spec.ts` | `TRD 8.5: Enter adds a line on a touch device and the button sends` |
| 11 | Shortcuts and the restricted list | `e2e/composer/formatting.spec.ts` | `CHT-04: Markdown shortcuts format the text…`; `CHT-04: headings, lists and quotes stay text…`; `CHT-04: a code block with \`\`\`…` |
| 12 | Keyboard shortcuts | `e2e/composer/formatting.spec.ts` | `CHT-04: keyboard shortcuts toggle formats; Ctrl+U does nothing` |
| 13 | Accessible toolbar | `e2e/composer/formatting.spec.ts` | `TRD 8.8: the toolbar is one Tab stop…` |
| 14 | Link dialog, unsafe addresses refused | `e2e/composer/formatting.spec.ts`; `src/shared/content/message-doc.test.ts` | `CHT-04: the link dialog adds, changes and removes…`; `toSafeHref (TRD 10.6) …` (12) |
| 15 | ↑ edits the last own message, Enter saves Markdown | `e2e/composer/edit.spec.ts`; `src/features/timeline/model/timeline-window.test.ts` | `CHT-14: ↑ in an empty composer edits…`; `CHT-14: the message that ↑ edits …` |
| 16 | Esc cancels; the draft comes back | `e2e/composer/edit.spec.ts`; `src/features/composer/ui/MessageComposer.test.tsx` | `CHT-14: Esc cancels the edit…`; `CHT-14: an edit and the draft of a new message…` |
| 17 | Edit from the row, rollback, deleted meanwhile | `e2e/timeline/edit-delete.spec.ts`; `e2e/composer/edit.spec.ts` | `CHT-14: an edit shows at once…`; `CHT-14: a refused edit rolls back`; `CHT-14: MESSAGE_DELETED…`; `CHT-15: an edit ends when…` |
| 18 | Drafts per conversation, memory only, cleared by a send | `e2e/composer/edit.spec.ts`; `src/shared/lib/drafts.test.ts` | `TRD 7.1: each conversation keeps its own draft…`; `TRD 7.1: a draft belongs to one conversation…` |
| 19 | Drafts and lost access; forced re-sign-in | `src/app/{conversation-exit,access-loss}.test.ts`; `e2e/composer/edit.spec.ts` | `TRD 7.9: a conversation that is gone…`; `ID-11: losing an organization forgets its drafts…`; `TRD 7.2.5: a forced re-sign-in keeps the draft…` |
| 20 | Visual polish: title, spaces, character order, wrapping | `src/shared/content/markdown.test.ts`; `e2e/timeline/message-body.spec.ts` | `F7: the title of a link…`; `F7: spaces at the start…`; `TRD 8.4: code and links in a Persian sentence…`; `F7: long words…` |
| 21 | Leaving a page asks for nothing that is gone (Q13) | `src/app/when-unobserved.test.ts`; `e2e/groups/*.spec.ts` | `TRD 7.9: waits until the old page has let go…`; the F6 `GRP-08`, `GRP-09` tests |
| 22 | Render isolation unchanged | `src/features/{timeline,realtime}/ui/render-isolation.test.tsx` | the F4 and F5 tests |
| 23 | Bundle budget | `npm run check:bundle` | composer chunk ≤ 170 KiB, total ≤ 450 KiB |
| 24 | Accessibility of every new state | the e2e specs above | `expectNoA11yViolations(page)`: toolbar, link dialog and its error, edit mode, too long |
| 25 | The real backend stores the Markdown as written | `e2e-integration/composer.spec.ts` | `CHT-04 (integration): a formatted Persian message…` |

---

## 8. Open questions

Please answer each question under it (**Answer:** A, B, … or your own text). "OK" is enough for Q15–Q17 when you agree
with every line. Labels: **TRD unclear** (silent or two readings), **Suggestion** (a design that differs from the TRD
or that it does not have), **Product**, **Legal**, **Scope**, **Process**. The code in section 6 implements option
**A** of each question.

There is **no guess about the backend contract**: F7 uses two operations that F4 already uses.

### Q1 — How the message becomes Markdown (Suggestion; TRD 8.5 says something else)

TRD 8.5: "Serialize with `$convertToMarkdownString(TRANSFORMERS)` on send. Edit = load the Markdown back with
`$convertFromMarkdownString`." Section 2.7 shows what happens: broken links for addresses with `_`, character codes in
Persian words, lost formatting after an edit, and backslashes in the stored text, which search (F8) and other apps
read.

- **A (recommended):** Lexical's transformers only for typing. For loading and sending, a reader and a writer of our
  own (`shared/content`, about 490 lines with comments, 3 KiB) that use the timeline's grammar. The writer reads its
  own output back, so the text is always right; plain text goes out exactly as typed.
- **B:** Lexical's functions as the TRD says, plus repairs: the markdown-it rule `entity` on, addresses as
  `AutoLinkNode`s, and a shorter corpus. Known gaps stay: an `&amp;` that somebody types shows as `&`; bold over two
  lines is lost in an edit; stored text has backslashes.
- **C:** no conversion: send the characters as typed (as today) and only show formatting. Then a pasted `*` can format
  text by accident, and the toolbar has to insert `**` characters.

**Effect:** A — as written; TRD 8.5, FE-ADR-005 and FE-ADR-006 change in Step 0.1. B — Steps 1.2 and 1.3 go (−490
lines, about −290 test lines); Step 2.1 calls Lexical's functions; `message-markdown.ts` enables `entity`; six corpus
texts and the property test go; the composer chunk grows by about 7 KiB. C — also Steps 2.1 and 2.2 change; not
compatible with "Markdown loaded back for editing".

**Answer:**

Applied: A (assumed). Use parseMessage and writeMessage with the same grammar as the timeline.

### Q2 — Where you edit a message (TRD unclear)

TRD 8.5: "F7 **may** move editing into the row with Lexical". The guide: "editing uses the same editor". The timeline
must not import the composer (TRD 6.2), and a row of the virtual list disappears from the page when you scroll away.

- **A (recommended):** the composer edits. A line on top says "You are editing a message.", the row is highlighted,
  Save and Cancel; the draft waits. One editor in one place; it works the same on a phone.
- **B:** a second editor inside the row (as Slack does). Closer to the message, but the list must keep that row
  mounted, the page must pass the editor into the timeline as a slot, and on a phone the row can be behind the
  keyboard.
- **C:** keep the F4 dialog and put the Lexical editor into it. Smallest change; ↑ then opens a dialog.

**Effect:** A — as written. B — `ConversationTimeline` gets a `renderEditor` slot, `Timeline` a `rangeExtractor` that
keeps the edited row, focus rules and two more e2e tests (+150 lines); `MessageComposer` keeps only drafts. C —
`EditMessageDialog` gets the slot; the `editing` state stays in the timeline; ↑ calls it (−40 lines).

**Answer:**

Applied: A (assumed). Edit in the composer and highlight the row.

### Q3 — Spaces at the start and end of a line (Suggestion)

Our renderer treats a message like a document. It removes spaces at the start of a line, so a list that somebody
indents by hand looks flat. And two spaces (or a backslash) before a line end show an extra empty line, which nobody
typed. The deliverable says "text equals the original text".

- **A (recommended):** show every line exactly as written. Old messages can look slightly different: their indentation
  appears, and those extra empty lines go. The stored text does not change.
- **B:** leave the renderer. The round-trip test then ignores spaces at line edges.

**Effect:** A — as written (`message-markdown.ts`, two rules and one hook). B — remove them from Step 1.1; the corpus
loses three texts; edits of indented messages lose their indentation.

**Answer:**

Applied: A (assumed). Keep line edges and line breaks exactly.

### Q4 — What pasted text and addresses become (TRD unclear)

TRD 8.5 says plain text only. It is silent about Markdown **in** that text. The guide says "links typed or pasted
become Markdown links", but a bare address in a message is already a link for every reader.

- **A (recommended):** pasted text stays text: `**bold**` arrives and is sent as `**bold**` with visible asterisks, and
  `__init__` or `a * b` in pasted code or logs stays right. A typed `[text](address)` becomes a link. An address pasted
  **over selected text** makes that text a link. A bare address stays as it is (no `[…](…)` around it).
- **B:** Markdown in pasted text becomes formatting (after your paste you see the result and can undo it).
- **C:** A, plus a "Paste as Markdown" shortcut (Ctrl/Cmd+Shift+V).

**Effect:** A — as written. B — the `text/plain` function in Step 2.2 parses with `parseMessage()` and inserts nodes
(+15 lines, one test changes). C — +25 lines and one more shortcut to explain.

**Answer:**

Applied: A (assumed). Paste literal text and link a selection when an address is pasted over it.

### Q5 — "A touch device without a hardware keyboard" (TRD unclear)

Browsers do not tell a page whether a keyboard is connected.

- **A (recommended):** the main pointer is a finger (`(pointer: coarse)`): Enter adds a line and the button sends.
  Ctrl/Cmd+Enter sends on every device, so a tablet with a keyboard has a way too.
- **B:** A, but not when a mouse or trackpad is also there (`any-pointer: fine`). Better for a tablet with a keyboard
  cover; wrong for phones with a stylus, which also report a fine pointer: there Enter would send.
- **C:** a setting for the person. More UI, and a new storage key.

**Effect:** A — as written. B — one query in `use-coarse-pointer.ts`. C — a new setting, a `StorageKeys` entry and TRD
10.7.

**Answer:**

Applied: A (assumed). Use the primary coarse pointer to detect touch.

### Q6 — Enter inside a code block (TRD unclear)

- **A (recommended):** a new line. Code has many lines, and a half-finished query is easy to send by accident.
  Ctrl/Cmd+Enter or the button sends; a line with ```` ``` ```` or two empty lines and Enter leave the block, and then
  Enter sends again.
- **B:** Enter sends everywhere; Shift+Enter adds a line, also in code.

**Effect:** A — as written. B — remove one condition in `composer-keys.ts`; change `CHT-04: a code block with…`.

**Answer:**

Applied: A (assumed). Enter adds a line inside code.

### Q7 — Copy and paste inside the composer (Suggestion)

"Plain text only" also hits your own text: cut a bold word and paste it two lines higher, and the bold is gone.

- **A (recommended):** keep the rule of TRD 8.5: one simple rule, nothing private on the clipboard is trusted.
- **B:** accept Lexical's own clipboard type. The type can come from any page, so the nodes must be filtered: only our
  node types, and links only through `toSafeHref()`.

**Effect:** A — as written. B — a filter function for that type in Step 2.2 (+40 lines, two security tests).

**Answer:**

Applied: A (assumed). Import only plain text, including internal copies.

### Q8 — Which spellings format while you type (Suggestion)

TRD 8.5 names the formats. Lexical has more than one spelling for some of them.

- **A (recommended):** `**bold**`, `*italic*`, `_italic_`, `***both***`, `~~strike~~`, `` `code` ``, ```` ``` ````,
  `[text](address)`. **Not** `__bold__`: developers type `__init__` and `__tests__`. The reader still shows `__x__` as
  bold when another app sends it.
- **B:** also `__bold__`.
- **C:** A without `_italic_`: `_private_name` turns "private" italic while you type (Ctrl/Cmd+Z brings it back).

**Effect:** one line of the list in Step 2.2, and one line in `CHT-04: headings, lists and quotes stay text…`.

**Answer:**

Applied: A (assumed). Exclude double underscores from typing shortcuts.

### Q9 — Drafts: how long, and the re-sign-in (Product: FQ-11)

You asked for drafts in memory. FQ-11 asks product whether they should survive a reload. TRD 7.2.5 also promises that a
forced re-sign-in keeps the draft of the open conversation; F1 built that, but no code calls it.

- **A (recommended):** memory only: a reload loses drafts. Sign-out, a change of user and lost access clear them. F7
  connects the re-sign-in draft. FQ-11 becomes "answered for Phase 1: no".
- **B:** A without the re-sign-in part.
- **C:** drafts in session storage: they survive a reload in the same tab. Message text then sits in the browser's
  storage all the time; TRD 10.7 and the security review (FQ-06) must cover it.

**Effect:** A — as written. B — remove the `callback-loader.ts` diff, the `setDraftSource` effect and one e2e test. C —
a storage adapter, a new key, TRD 10.7 (+60 lines).

**Answer:**

Applied: A (assumed). Keep drafts in memory and restore the open one on forced re-sign-in.

### Q10 — "The last own message" (TRD unclear)

- **A (recommended):** my newest **confirmed**, not deleted message among the loaded messages. ↑ does nothing while a
  send of mine waits or failed (you mean that message, and it has no ID yet), and nothing while you look at old history
  (the newest messages are not loaded).
- **B:** skip waiting messages and edit the one before. Risk: you press ↑ quickly after a typing mistake and change the
  wrong message.
- **C:** at old history, first jump to the newest messages, then edit.

**Effect:** A — as written (`lastOwnMessage()`). B — one condition less. C — +15 lines in `ConversationPage`, one more
test.

**Answer:**

Applied: A (assumed). Use the newest confirmed own message at the live end when no send is pending or failed.

### Q11 — The toolbar (Suggestion)

- **A (recommended):** one row under the text, always visible, on phones too: Bold, Italic, Strikethrough, Code, Code
  block, Link. Extra shortcut Ctrl/Cmd+Shift+X for strikethrough. One Tab stop; Alt+F10 goes to it (W3C pattern).
- **B:** hidden behind an "Aa" button; saves 40 px on phones, one more tap.
- **C:** shown only while the text has the focus. The composer then changes its height, and the timeline moves.

**Effect:** A — as written. B — a toggle in `ComposerBody` and its state (+15 lines). C — CSS only, but the timeline's
"stay at the end" runs on every focus.

**Answer:**

Applied: A (assumed). Show one toolbar below the enabled editor.

### Q12 — The Vazirmatn font (Legal: FQ-05)

The guide puts FQ-05 into the scope of F7. Legal has not answered, and OFL-1.1 is not in the license policy.

- **A (recommended):** not in F7. System fonts show Persian well enough on current systems, and `app.css` already names
  Vazirmatn for people who have it. FQ-05 moves to F10.
- **B:** Legal says yes now: add the font files (self-hosted, about 100 KiB), the policy entry "OFL-1.1 for fonts only"
  and `font-display: swap`.

**Effect:** A — TRD 12.2, "Needed by F10". B — one more step in PR 01, a budget line for fonts, TRD 10.9.

**Answer:**

Applied: A (assumed). Keep system fonts pending legal approval.

### Q13 — A race when a conversation or organization goes away (Scope; found while planning)

Not a part of F7. On a slower machine, today's `main` asks the server for a conversation right after you left it,
because the old page is still mounted (Step 0.4). In my runs 9 of 24 tests failed for conversations and 4 of 24 for
organizations; with the fix 0 of 24 for organizations and 1 of 24 for conversations (that last one is a "mark as read"
request that was already on its way). In a later full run `ID-11` failed once more for a similar reason: the test
removes the person while the app's first list request after the connection is still on its way, and its `403` counts as
a console error. That is the test's timing, not the exit.

- **A (recommended):** fix it in F7, Step 0.4 (32 lines and a test). F7 needs it anyway: `npm run verify` is the gate
  of every PR.
- **B:** a separate fix before F7. Tell me, and I take Step 0.4 out.
- **C:** leave it for F10. `verify` stays unreliable on slow machines and in CI.

**Effect:** A — as written. B, C — remove Step 0.4; the exit files get only their draft lines (Step 4.1).

Two tests of F4 are also unreliable on my machine, on `main` and with F7 alike, and F7 leaves them alone. In
`e2e/timeline/history.spec.ts`, `CHT-08: a failed edge…` failed in 2 of 12 runs on `main`, because the test expects
exactly two requests at a moment when the third may have started. `CHT-09: ?seq=1234 of 5,000…` failed in 5 of 12 runs
on `main`, because "Jump to latest" does not always end at the newest message. The second one may be a real defect of
the timeline on slow devices, so it needs its own look (F10).

**Answer:**

Applied: A (assumed). Wait for the old page to release its queries before removing data.

### Q14 — Markdown in the sidebar preview (TRD unclear)

TRD 7.5 calls it a "plain-text preview", but it shows the source: `**Deploy done.** See …`. With a toolbar, more
messages have markers.

- **A (recommended):** leave it in F7. Plain text has no needless escapes (Q1 A), so most previews read well.
- **B:** show the text without markers, with `parseMessage()`. The parser is in a 51 KiB chunk that today loads with
  the first conversation; the sidebar would load it at the start (FQA-02).
- **C:** remove the markers with a few regular expressions. Small, but wrong in some cases.

**Effect:** A — nothing. B — +10 lines in `conversations`, one more chunk at the start. C — +20 lines and a test table.

**Answer:**

Applied: A (assumed). Keep Markdown in sidebar previews.

### Q15 — The JavaScript budget (Process; answer "OK")

The app's JavaScript grows from 368.5 to 406.3 of 450 KiB, almost all of it Lexical's rich text packages in the
composer chunk (74.6 → 109.4 of 170 KiB). The limits stay as they are. F8 (search) and F9 (admin screens) have about 44
KiB left together; F6 needed 10. F10 can look for savings (for example load the composer after the timeline).

**Effect:** none on the code. If you want a higher total now, say the number: one number in `config/bundle-budget.json`
and FQA-01 in the TRD.

**Answer:**

Applied: OK (assumed). Keep the existing chunk and total limits.

### Q16 — Small defaults (Suggestion; answer "OK" or change a line)

1. The counter counts the **Markdown**, because the server counts the stored text: a bold word costs four more
   characters.
2. An edit that changes nothing: Save is off, and Enter closes the edit without a request.
3. Undo does not bring back a sent message.
4. Esc in a new message does nothing (Lexical's default would take the focus out of the text).
5. An unsaved edit is not a draft: it is lost when you open another conversation, as with the F4 dialog.
6. After an edit the caret goes to the new message. Opening a conversation does not move the focus.
7. The toolbar is hidden while the composer is off (CHT-12); editing old messages is still possible.
8. A code block keeps its language word (```` ```sql ````), but there is no syntax coloring.
9. A link's `title` is always its real address, also when the sender wrote another title.
10. The link dialog adds `https://` to `example.com`.
11. New folder `features/composer/editor/` for Lexical code without React (TRD 6.3 gets "an optional folder for a
    library's code").
12. `npm run test:e2e:all`: the project `mobile-chromium` is a touch device, so tests that send with Enter need the
    Send button there. 17 of its 151 tests already fail on `main` (the sidebar is hidden on a phone). F10 owns that
    matrix; F7 does not change it.

**Effect:** each line is one constant or a few lines of code in section 6.

**Answer:**

Applied: OK (assumed). Use all twelve defaults above, including the stored Markdown count and unchanged edit rule.

### Q17 — Document drift (Process; answer "OK")

Doc fixes in Step 0.1: `AGENTS.md` names `PlainTextExtension` for Lexical; TRD 8.5 "Level 2 (F7)" becomes the present
design; TRD 7.7 still describes the edit dialog; TRD 8.8 says "`↑` … (F7)"; the guide's "At a glance" text "F7 needs
only F4" is right, but F5 and F6 are done first; TRD 5 lists the Lexical packages.

**Effect:** documents only.

**Answer:**

Applied: OK (assumed). Update the project rules, package list, editing notes and guide.

---

## 9. Reports

An agent can implement F7 in one **unattended** run with the prompt
[`prompts/milestone_f7.md`](prompts/milestone_f7.md): five work packages ([section
5.1](#51-work-packages-for-one-agent)) on the branch `mf7/agent`, one commit each. Nobody answers questions during the
run. Where the plan, the TRD, the contracts, the code or a tool do not fit together, the agent decides, records the
decision in 9.2 with its effects on later steps, tests and documents, and carries those effects through. The owner
reads 9.1 first, then the decisions marked **review: high**.

A person who implements PR by PR adds one report per PR to 9.3 instead, and leaves 9.1 and 9.2 empty.

### 9.1 Milestone summary

The agent writes this last. Form: **Status** · **Read first** (every "review: high" decision, most important first) ·
**Answers** · **Open items** · **Deliverable → test** (the rows of section 7 with the result) · **Documents** ·
**Integration** (what was found, started and stopped) · **Commits** · **Backend requests**.

**Status.** Done on `mf7/agent`, 2026-12-22. Local commits only.

**Review follow-up.** All seven findings are resolved. [Section 9.4](#94-review-follow-up) records the fixes, the 782 unit and component tests, 180 Chromium tests and focused integration result.

**Read first.** 24 decisions, 22 marked high for review.

- D-18, D-21, D-20 and D-24 cover clipboard reads, link safety and keeping storage and message text out of failure reports.
- D-22 keeps a literal closing fence when Enter is pressed earlier in code.
- D-01, D-03, D-04, D-07 and D-08 cover exact text, Markdown and paste.
- D-09 and D-13 cover draft privacy, re-sign-in and page exit.
- D-02, D-05, D-06, D-10, D-11 and D-16 cover editing, keys, toolbar and the twelve small defaults.
- D-12, D-14, D-15 and D-17 keep system fonts, Markdown previews and budgets and update the guidance.

**Answers.** All 17 fields were blank. Q1–Q14 use A and Q15–Q17 use the listed defaults (OK), all assumed under prompt §2.2.

**Open items.** No outstanding F7 failures. Review the assumptions above. CHT-09 failed once in WP3 and passed in isolation and on rerun (D-19). The optional font still needs legal approval. F10 owns the mobile matrix.

**Deliverable → test.** Every row in section 7 passed. No skips or changed corpus expectations.

| Rows | Evidence | Result |
| --- | --- | --- |
| 1–4 | Editor and Markdown corpus including Persian, rendered text, escaping and all 2,000 generated documents | Passed |
| 5–10 | HTML and plain paste, drop reads, IME, line direction, counter and touch in input.spec.ts | Passed |
| 11–14 | Formatting, keys, toolbar, link dialog and address validation | Passed |
| 15–19 | Edit, cancel, rollback, remote deletion, drafts, access loss and forced sign-in | Passed |
| 20–22 | Message wrapping and direction, page exit and both render isolation suites | Passed |
| 23 | See WP5 for measured gzip sizes against the unchanged 170/450 KiB limits | Passed |
| 24 | Accessibility scans of toolbar, link dialogs, invalid address, edit mode and over-limit state | Passed |
| 25 | Real POST and PATCH, exact stored Markdown and versions 1 and 2 | Passed |

**Documents.** TRD 0.8.1 and changelog, AGENTS.md, guide and README updated. Fresh review led to D-21 through D-24. The contract copies match the backend.

**Integration.** All five local services were already running. The backend was absent. Started it with `make run`, waited for 401, ran `make seed`, then the new spec alone and the full F1–F7 suite (18 passed). Rechecked the focused spec after review. Each of the three composer runs added one sample message and edited it. Stopped only the backend process started here. Containers and data volumes stayed in place.

**Commits.** WP1 `ad56a48`, WP2 `0ce0b52`, WP3 `e6f30ed`, WP4 `a188572`. WP5 `1399edb`. The review fixes follow WP5 in a separate commit.

**Backend requests.** None.

### 9.2 Decision log

One entry per decision, added while the work happens (not at the end), above the marker at the end of this section.
Small fixes that keep the planned behavior and the planned names (a compile error in the plan's code, a missing import,
a lint fix, a selector that needed `exact: true`) are not decisions; the WP report lists them in one line each.

Kinds:

| Kind | When |
| --- | --- |
| `interface` | A name, type, export, file path, command, constant or `en.json` key that other steps use differs from the plan. |
| `behavior` | Something the person sees, or the network receives, differs from the plan's key code. |
| `test` | A test that the plan names gets another expectation, another file or another name, or an existing test changes. |
| `design change` | The code no longer matches the TRD (0.8.0 after Step 0.1), so the TRD and its changelog change in the same commit. |
| `answer deviation` | A recorded answer of section 8 cannot work as written; the closest behavior was built. |
| `assumed answer` | A question of section 8 had no answer when the run started; the agent applied option A. |
| `deferred` | A part is left unfinished (a `fixme` test, a missing step or an unchecked deliverable). |
| `environment` | A tool, the baseline, the local stack or the machine forced a choice. |

**review: high** for `design change`, `answer deviation`, `assumed answer`, `deferred`, anything that touches the
security rules (HTML sink, paste types, link addresses, logs, storage, message text), anything that changes the
Markdown that is sent, and any `behavior` or `test` entry that changes what a section 7 test checks. Otherwise
**review: normal**.

```markdown
#### D-<nn> · WP<n> · Step <x.y> · <kind> · review: high | normal

- **Context.** What did not fit, and where (plan step, TRD section, contract file, file, tool output).
- **Options.** At least two; one of them is the plan's text when the plan had one.
- **Choice and reason.** The option taken, and the rule of the decision order (prompt section 3) that decided it.
- **Downstream.** Every later step, test, document and earlier commit the choice touches, found by searching the plan
  and the code for the changed names; for each one, what changes.
- **Accounted for.** Where each downstream item was handled (file, test, TRD row, WP), or "open" with the reason and an
  item in 9.1.
- **Undo.** How the owner reverts it: which commit, file or TRD row.
```

#### D-01 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q1 was blank at the start of the run.
- **Options.** Use parseMessage and writeMessage with the same grammar as the timeline. Alternative — lexical conversion.
- **Choice and reason.** Use parseMessage and writeMessage with the same grammar as the timeline. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §8.5 and WP1 (content/message-doc.test.ts). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done (content/message-doc.test.ts).
- **Undo.** Revisit Q1, TRD §8.5 and the WP1 change above.

#### D-02 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q2 was blank at the start of the run.
- **Options.** Edit in the composer and highlight the row. Alternative — edit in the row.
- **Choice and reason.** Edit in the composer and highlight the row. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §7.7 and WP3 (composer/edit.spec.ts). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done in WP3 (MessageComposer.tsx and timeline/edit-delete.spec.ts), checked in WP4 (composer/edit.spec.ts).
- **Undo.** Revisit Q2, TRD §7.7 and the WP3 change above.

#### D-03 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q3 was blank at the start of the run.
- **Options.** Keep line edges and line breaks exactly. Alternative — ignore edge spaces.
- **Choice and reason.** Keep line edges and line breaks exactly. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §8.5 and WP1 (content/markdown.test.ts). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done (content/markdown.test.ts).
- **Undo.** Revisit Q3, TRD §8.5 and the WP1 change above.

#### D-04 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q4 was blank at the start of the run.
- **Options.** Paste literal text and link a selection when an address is pasted over it. Alternative — interpret pasted markdown.
- **Choice and reason.** Paste literal text and link a selection when an address is pasted over it. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §8.5 and WP4 (composer/input.spec.ts). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done in WP4 (composer/input.spec.ts).
- **Undo.** Revisit Q4, TRD §8.5 and the WP4 change above.

#### D-05 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q5 was blank at the start of the run.
- **Options.** Use the primary coarse pointer to detect touch. Alternative — check all pointers.
- **Choice and reason.** Use the primary coarse pointer to detect touch. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §8.5 and WP4 (composer/input.spec.ts). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done in WP4 (composer/input.spec.ts).
- **Undo.** Revisit Q5, TRD §8.5 and the WP4 change above.

#### D-06 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q6 was blank at the start of the run.
- **Options.** Enter adds a line inside code. Alternative — enter sends inside code.
- **Choice and reason.** Enter adds a line inside code. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §8.5 and WP2 (composer/editor). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done in WP2 (composer/editor).
- **Undo.** Revisit Q6, TRD §8.5 and the WP2 change above.

#### D-07 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q7 was blank at the start of the run.
- **Options.** Import only plain text, including internal copies. Alternative — accept lexical clipboard data.
- **Choice and reason.** Import only plain text, including internal copies. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §10.6 and WP4 (composer/input.spec.ts). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done in WP4 (composer/input.spec.ts).
- **Undo.** Revisit Q7, TRD §10.6 and the WP4 change above.

#### D-08 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q8 was blank at the start of the run.
- **Options.** Exclude double underscores from typing shortcuts. Alternative — include double underscores.
- **Choice and reason.** Exclude double underscores from typing shortcuts. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §8.5 and WP4 (composer/formatting.spec.ts). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done in WP4 (composer/formatting.spec.ts).
- **Undo.** Revisit Q8, TRD §8.5 and the WP4 change above.

#### D-09 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q9 was blank at the start of the run.
- **Options.** Keep drafts in memory and restore the open one on forced re-sign-in. Alternative — drop drafts on re-sign-in.
- **Choice and reason.** Keep drafts in memory and restore the open one on forced re-sign-in. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §7.1 and WP3 (shared/lib/drafts.test.ts). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done in WP3 (shared/lib/drafts.test.ts).
- **Undo.** Revisit Q9, TRD §7.1 and the WP3 change above.

#### D-10 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q10 was blank at the start of the run.
- **Options.** Use the newest confirmed own message at the live end when no send is pending or failed. Alternative — skip pending messages.
- **Choice and reason.** Use the newest confirmed own message at the live end when no send is pending or failed. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §8.8 and WP3 (timeline-window.test.ts). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done in WP3 (timeline-window.test.ts).
- **Undo.** Revisit Q10, TRD §8.8 and the WP3 change above.

#### D-11 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q11 was blank at the start of the run.
- **Options.** Show one toolbar below the enabled editor. Alternative — collapse the toolbar.
- **Choice and reason.** Show one toolbar below the enabled editor. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §8.8 and WP4 (composer/formatting.spec.ts). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done in WP4 (composer/formatting.spec.ts).
- **Undo.** Revisit Q11, TRD §8.8 and the WP4 change above.

#### D-12 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q12 was blank at the start of the run.
- **Options.** Keep system fonts pending legal approval. Alternative — ship vazirmatn.
- **Choice and reason.** Keep system fonts pending legal approval. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §12.2 and WP1 (TRD FQ-05). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done (TRD FQ-05).
- **Undo.** Revisit Q12, TRD §12.2 and the WP1 change above.

#### D-13 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q13 was blank at the start of the run.
- **Options.** Wait for the old page to release its queries before removing data. Alternative — leave the race for f10.
- **Choice and reason.** Wait for the old page to release its queries before removing data. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §7.9 and WP1 (app/when-unobserved.test.ts). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done (app/when-unobserved.test.ts).
- **Undo.** Revisit Q13, TRD §7.9 and the WP1 change above.

#### D-14 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q14 was blank at the start of the run.
- **Options.** Keep Markdown in sidebar previews. Alternative — parse previews.
- **Choice and reason.** Keep Markdown in sidebar previews. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §8.5 and WP1 (unchanged sidebar). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done (unchanged sidebar).
- **Undo.** Revisit Q14, TRD §8.5 and the WP1 change above.

#### D-15 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q15 was blank at the start of the run.
- **Options.** Keep the existing chunk and total limits. Alternative — increase budgets.
- **Choice and reason.** Keep the existing chunk and total limits. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §8.5 and WP5 (check:bundle). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done in WP5 (check:bundle).
- **Undo.** Revisit Q15, TRD §8.5 and the WP5 change above.

#### D-16 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q16 was blank at the start of the run.
- **Options.** Use all twelve defaults above, including the stored Markdown count and unchanged edit rule. Alternative — count visible text only.
- **Choice and reason.** Use all twelve defaults above, including the stored Markdown count and unchanged edit rule. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §8.5 and WP4 (composer/input.spec.ts and edit.spec.ts). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done in WP4 (composer/input.spec.ts and edit.spec.ts).
- **Undo.** Revisit Q16, TRD §8.5 and the WP4 change above.

#### D-17 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q17 was blank at the start of the run.
- **Options.** Update the project rules, package list, editing notes and guide. Alternative — retain the f4 guidance.
- **Choice and reason.** Update the project rules, package list, editing notes and guide. The unattended prompt §2.2 specifies the recommended default.
- **Downstream.** TRD §5–8 and WP1 (AGENTS.md and guide). The planned steps and tests apply unchanged.
- **Accounted for.** TRD updated in WP1. done (AGENTS.md and guide).
- **Undo.** Revisit Q17, TRD §5–8 and the WP1 change above.

#### D-18 · WP2 · Step 2.2 · behavior · review: high

- **Context.** Lexical 0.54 reads every registered format before middleware runs (ClipboardImportExtension.ts, $runImport). Returning false discards the value too late and leaves the URI list fallback active.
- **Options.** Reject rich formats after reading as planned, or register only the plain importer.
- **Choice and reason.** Limit the local extension to plain text. The hard clipboard rule and Q7 take priority. Preserve the built-in plain handler and the code block override.
- **Downstream.** Step 2.2, J11 and Step 5.2. Keep row 5 and add a browser check of actual reads for paste and drop, including absent plain text. No change to TRD 10.6.
- **Accounted for.** done (composer-extension.ts and J11). Browser regression done in WP4 (e2e/composer/input.spec.ts).
- **Undo.** Revisit the local extension in WP2 and input.spec.ts in WP4 if Lexical changes its import API.

#### D-19 · WP3 · Step 4.3 · environment · review: normal

- **Context.** CHT-09 failed its viewport assertion during WP3 verification. The plan records intermittent failures of this same 5,000-message jump on main.
- **Options.** Change the history test or isolate the file and leave the test intact.
- **Choice and reason.** Follow prompt §3.5. Run the file alone and repeat the full gate on the same code.
- **Downstream.** No timeline or test changes. Keep the viewport assertion in WP4 and WP5 verification.
- **Accounted for.** done (all eight tests in e2e/timeline/history.spec.ts passed in isolation).
- **Undo.** No code to undo. See the WP3 report for the repeated check.

#### D-20 · WP4 · Steps 5.1 and 5.3 · test · review: high

- **Context.** The planned storage check could print all storage on failure. The link error had an accessibility scan but the initial and edit dialogs did not.
- **Options.** Keep the planned assertions alone or check storage inside the browser and scan each dialog state.
- **Choice and reason.** Return only whether the draft was present. Check accessibility before the error and when editing too. This follows the log rule and section 7 row 24.
- **Downstream.** Rows 14, 18 and 24 retain their checks. No change to app code or integration.
- **Accounted for.** done (e2e/composer/edit.spec.ts and formatting.spec.ts).
- **Undo.** Revisit the WP4 browser assertions while keeping storage values out of failure output.

#### D-21 · WP5 · Step 1.2 · behavior · review: high

- **Context.** Fresh review found that existing Markdown could load relative or telephone destinations as active editor links even though the timeline removes those addresses.
- **Options.** Accept all parsed addresses or keep only explicit safe destinations.
- **Choice and reason.** Use toSafeHref on explicit schemes and retain just the label for other destinations. This enforces the link rule on load.
- **Downstream.** WP5 corrects src/shared/content/message-doc.ts from an earlier package. Recheck rows 1, 2, 14 and 15 without changing the corpus or expected results. No contract or TRD change.
- **Accounted for.** done (src/shared/content/message-doc.ts and composer/editor/message-nodes.test.ts).
- **Undo.** Revisit the WP5 change in those two files together.

#### D-22 · WP5 · Step 2.1 · behavior · review: high

- **Context.** Fresh review found that a final literal fence could disappear when Enter was pressed earlier in a code block or over a selection.
- **Options.** Check only the last line or also check the caret.
- **Choice and reason.** Require a collapsed caret at the end of the block to close it. Preserve code elsewhere as required by Q6.
- **Downstream.** WP5 corrects src/features/composer/editor/code-block.ts from an earlier package. Recheck rows 1 and 11 without changing the corpus or expected results. No contract or TRD change.
- **Accounted for.** done (src/features/composer/editor/code-block.ts and composer/editor/message-nodes.test.ts).
- **Undo.** Revisit the WP5 change in those two files together.

#### D-23 · WP5 · Step 1.3 · interface · review: normal

- **Context.** Review found repeated scans for the same adjacent words when an editor line contains many tabs.
- **Options.** Search from every tab or reuse the next word until the end of each group.
- **Choice and reason.** Advance a single index for the next word and remember the previous word. This keeps the scan linear without changing the format rule.
- **Downstream.** Replace the WP1 neighbour helper inside moveEdgesOut. Rows 2–4 and all existing corpus expectations stay unchanged.
- **Accounted for.** done (write-message.ts and a long tab sequence in message-doc.test.ts).
- **Undo.** Restore the Step 1.3 neighbour helper and its two calls.

#### D-24 · WP5 · Step 6.1 · test · review: high

- **Context.** A failed object comparison could print the newest server message. An unrelated PATCH could release the wait.
- **Options.** Compare complete objects or compare a private equality result and version for the created ID.
- **Choice and reason.** Use the created ID in the wait and both stored-message checks. Expose only booleans and version to assertions. The log rule takes priority.
- **Downstream.** Row 25 still requires exact stored Markdown before and after the edit. Repeat the focused integration check on the final build.
- **Accounted for.** done (e2e-integration/composer.spec.ts).
- **Undo.** Revisit the comparison helper and response predicate together. Keep text out of diagnostics.

<!-- Next decision goes above this line. -->

### 9.3 Work package reports

The agent appends one report per work package, in order, at the end of the file.

```markdown
#### WP<n> — <title> · done | done with open items | partly done · <date> · commit "F7 WP<n>: <title>"

**What changed.** The behavior and the main files, in a few bullets. Plan steps covered.

**How it was done.** The order of work and the approach where it was not obvious. Small fixes to the plan's code in one
line each. Decisions by ID only (D-<nn>).

**Downstream check.** Decisions from earlier work packages that this one applied, and code from earlier commits that
this one changed (with the decision that caused it).

**Verification.** Targeted commands and results; new test files and the number of tests; the summary table of the last
`npm run verify`.

**Open points.** Known limits and follow-ups, each with its step. Anything the owner must do is also in 9.1.
```

**Milestone done when:** every row of section 7 passes (no `fixme`); `npm run verify` passes on the last commit;
`npm run test:integration` passes against a seeded local stack (the agent never runs `make reset`); the TRD and the
changelog reflect the answers and every `design change` decision; the guide's "At a glance" row for F7 says **Done**.

<!-- Work package reports start below this line. -->

#### WP1 — Foundations and the message format · done · 2026-12-22 · commit "F7 WP1: Foundations and the message format"

**What changed.** Steps 0.1, 0.2, 0.3, 0.4, 1.1, 1.2, 1.3, 1.4. Added the shared Markdown reader and writer, message styles, English strings and a bounded wait on page exit.

**How it was done.** Recorded the defaults in TRD 0.8.0 first. Applied the dependency diffs and ran npm ci. Answers applied — Q1–Q14=A, Q15–Q17=OK (all assumed).

**Downstream check.** D-01 through D-17. The staged plan retains blank diff context lines for extraction. Both license checks counted 483 packages on this machine.

**Verification.** Baseline verify:fast passed 660 tests. Focused Vitest passed 86 including message-doc.test.ts and when-unobserved.test.ts. Chromium groups and realtime passed 102 across three repetitions. Full verification passed with 728 unit and component tests and 151 Chromium tests.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '5.6'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.5'   │
│ 2       │ 'lint'        │ 'passed' │ '11.5'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.1'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.5'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '11.9'  │
│ 7       │ 'build'       │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '35.1'  │
└─────────┴───────────────┴──────────┴─────────┘
```

**Open points.** No outstanding failures. The defaults in section 9.2 await owner review.

#### WP2 — The editor and the composer · done · 2026-12-22 · commit "F7 WP2: The editor and the composer"

**What changed.** Steps 2.1, 2.2, 2.3, 3.1, 3.2. Added the editor, keyboard shortcuts, toolbar, link dialog and counter.

**How it was done.** Connected Lexical to the shared reader and writer. Limited the importer to plain text before it asks the browser for data. Answers applied — Q1, Q3–Q8, Q11, Q16 (defaults).

**Downstream check.** D-01, D-03 through D-08, D-11, D-16, D-18. The two existing browser selectors now target the app live region and open dialog. WP4 checks clipboard reads.

**Verification.** TypeScript and 35 focused composer tests passed, including message-nodes.test.ts and Composer.test.tsx. Repeated full verification after D-18. Full verification passed with 760 unit and component tests and 151 Chromium tests.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '2.3'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.3'   │
│ 2       │ 'lint'        │ 'passed' │ '11.5'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.5'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '11.8'  │
│ 7       │ 'build'       │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '35.0'  │
└─────────┴───────────────┴──────────┴─────────┘
```

**Open points.** No outstanding failures. The defaults in section 9.2 await owner review.

#### WP3 — Drafts and editing · done · 2026-12-22 · commit "F7 WP3: Drafts and editing"

**What changed.** Steps 4.1, 4.2, 4.3. Added conversation drafts and moved editing from the dialog into the composer.

**How it was done.** Separated the draft and edit editors so undo cannot mix their contents. Connected sign-in and access loss to the draft store. Answers applied — Q2, Q9, Q10, Q13, Q16 (defaults).

**Downstream check.** D-02, D-09, D-10, D-13, D-16, D-19. Kept the F4 save mutation, both render counts and the sign-in teardown order. Entry 158.9 KiB, composer 109.4 KiB.

**Verification.** Focused Vitest passed 44 tests across nine files including drafts.test.ts and MessageComposer.test.tsx. CHT-09 failed once, all eight history tests passed alone and the full rerun passed. Full verification passed with 768 unit and component tests and 151 Chromium tests.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '2.3'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.5'   │
│ 2       │ 'lint'        │ 'passed' │ '11.3'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.1'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.5'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '11.9'  │
│ 7       │ 'build'       │ 'passed' │ '0.6'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '35.2'  │
└─────────┴───────────────┴──────────┴─────────┘
```

**Open points.** No outstanding failures. The defaults in section 9.2 await owner review.

#### WP4 — End-to-end specs · done · 2026-12-22 · commit "F7 WP4: End-to-end specs"

**What changed.** Steps 5.1, 5.2, 5.3. Added formatting, input, edit and message-body specs plus shared helpers.

**How it was done.** Used real clipboard operations, the Chromium IME protocol and a separate check of requested clipboard formats. Answers applied — Q1–Q11, Q13, Q16 (defaults).

**Downstream check.** D-01 through D-11, D-13, D-16, D-18, D-20. Confirmed the WP2 importer and WP3 edit and draft flows. The browser checks storage in place and returns only a boolean.

**Verification.** All 21 new tests passed in the targeted Chromium run. ESLint and TypeScript passed after expanding accessibility coverage. Full verification passed with 768 unit and component tests and 172 Chromium tests.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '2.4'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.3'   │
│ 2       │ 'lint'        │ 'passed' │ '11.0'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.5'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '14.7'  │
│ 7       │ 'build'       │ 'passed' │ '0.8'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '39.7'  │
└─────────┴───────────────┴──────────┴─────────┘
```

**Open points.** No outstanding failures. The defaults in section 9.2 await owner review.

#### WP5 — Integration test and milestone close · done · 2026-12-22 · commit "F7 WP5: Integration test and milestone close"

**What changed.** Steps 6.1, 6.2. Added the backend composer spec, updated README and closed the milestone in the guide, plan and TRD.

**How it was done.** Compared both contract trees, checked the existing containers and started only the backend. Addressed all four fresh review findings. Answers applied — Q15, Q17 (defaults).

**Downstream check.** D-15, D-17, D-21 through D-24. Corrected WP1 link loading and repeated scans of tabs, WP2 fence handling and WP5 integration checks. Added six unit cases and kept all existing expectations.

**Verification.** The focused integration test passed, then all 18 integration tests passed. After review, 127 focused unit tests, TypeScript, ESLint and the tightened integration test passed. Gzip sizes were 109.5 KiB for the composer, 158.9 KiB for the entry and 406.3 KiB total. Full verification passed with 774 unit and component tests and 172 Chromium tests.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '2.5'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.5'   │
│ 2       │ 'lint'        │ 'passed' │ '11.7'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.1'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.5'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '11.5'  │
│ 7       │ 'build'       │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '37.7'  │
└─────────┴───────────────┴──────────┴─────────┘
```

**Open points.** No outstanding failures. The defaults in section 9.2 await owner review.

### 9.4 Review follow-up

**Done on `mf7/agent` · 2026-12-22.** All seven findings from the review against main are closed. The five original reports above record the milestone run. This section records the checks after the fixes.

| Finding | What changed | Regression coverage |
| --- | --- | --- |
| H1 · Unfinished composition | Send and Save check whether the input method is still composing before reading or clearing the text. The same check blocks disabled submissions. | `input.spec.ts` and `edit.spec.ts` click each button during composition and after commit. |
| H2 · URL paste in code | The link handler leaves code selections to the plain-text importer. Outside code, a pasted address can still wrap selected text. | `input.spec.ts` checks the literal replacement, absence of links and resulting sent code. |
| M1 · Empty code | The editor checks visible content for blanks and counts normalized Markdown for the server limit. | `Composer.test.tsx` checks five initial documents. `input.spec.ts` checks the button and keyboard shortcut. |
| M2 · Narrow screens | The counter and action button wrap together below the toolbar when space runs out. | `input.spec.ts` checks 320 and 360 px at 9,000, 10,000 and 10,001 characters. `edit.spec.ts` checks Save at 320 px. |
| M3 · Blank lines | The renderer restores gaps between source blocks before sanitizing. Each gap uses one paragraph with preserved whitespace. Removed the fixed paragraph gap. | Both corpus comparisons now include blank lines. `message-doc.test.ts` checks leading, trailing, repeated and whitespace-only lines. `message-body.spec.ts` measures the gap between Persian and English text. |
| L1 · Touch edit hint | The accessible description explains Enter and Save on touch devices. | `edit.spec.ts` checks the hint, Enter, Save and accessibility. |
| L2 · Answer placement | Moved the 17 assumed defaults to their own questions in section 8. | A document check confirmed one matching Applied line after each blank answer, with A for Q1–Q14 and OK for Q15–Q17. |

**Design and scope.** TRD 0.8.1 §§8.5 and 8.8 and the changelog record the clarifications. No new dependencies, storage keys, endpoints, budget changes or owner answers.

**Verification.** Added eight unit and component cases and eight Chromium cases. Focused runs passed 135 unit and component tests and 29 browser tests. `npm run verify:fast` and `npm run verify` passed. The full gate ran 782 unit and component tests and 180 Chromium tests. Gzip sizes were 109.5 KiB for the composer, 159 KiB for the entry and 406.5 KiB in total.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '6.5'   │
│ 1       │ 'typecheck'   │ 'passed' │ '7.2'   │
│ 2       │ 'lint'        │ 'passed' │ '11.5'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.5'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '11.8'  │
│ 7       │ 'build'       │ 'passed' │ '0.6'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '38.6'  │
└─────────┴───────────────┴──────────┴─────────┘
```

**Integration.** `npm run test:integration -- composer.spec.ts` passed (1/1). The existing local backend was ready. The test created and edited one seeded conversation message, checking stored Markdown and versions. No services were started or stopped manually. This follow-up ran only the requested composer integration spec.

**Open points.** None from this review.
