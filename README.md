# A2UI Support Desk

A support-desk app where the agent generates the interface at runtime. Instead of shipping a hand-written form, the browser sends a chat message, and the agent replies with prose and an A2UI surface, a live component tree that the user interacts with. Clicking the button sends a structured action back to the agent, which calls a tool and streams a new confirmation surface.

- **Frontend:** Next.js 16 (App Router, React 19, Tailwind CSS 4) + `@a2ui/lit` renderer
- **Agent:** Genkit 1.44 + `@genkit-ai/a2ui` middleware, DeepSeek model, Express HTTP handler
- **Protocol:** A2UI v0.9, basic catalog

[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black.svg)](https://nextjs.org/)
[![A2UI](https://img.shields.io/badge/protocol-A2UI%20v0.9-4f46e5.svg)](https://a2ui.org/)

---

## Architecture

```mermaid
flowchart LR
    B["Browser: Next.js page with Lit renderer"]
    N["Next.js server :3000, proxy"]
    A["Genkit agent :8080"]
    M["DeepSeek"]

    B -- "chat message / UI action" --> N
    N -- "same-origin proxy" --> A
    A -- "model turn" --> M
    M -- "prose + A2UI blocks" --> A
    A -- "text chunks + a2ui data parts" --> N
    N -- "streamed chunks" --> B
```

The browser never talks to the agent directly: Next rewrites `/api/supportAgent` to `AGENT_URL` (default `http://localhost:8080`), so there is no CORS and the stream stays same-origin. `compress: false` in `next.config.ts` keeps streamed responses unbuffered.

## Project structure

```
.
├── README.md             Overview, architecture, protocol walkthrough, setup, scope
├── CONTRIBUTING.md       Workflow, quality bar, scope, review process
├── LICENSE               MIT
├── agents/
│   ├── index.ts          Genkit agent: system prompt, createTicket tool, routes
│   └── .env              DEEPSEEK_API_KEY (not committed)
└── frontend/
    ├── app/
    │   ├── layout.tsx    Inter font, metadata, viewport
    │   ├── page.tsx      chat transport, stream parsing, surface mounting, app shell
    │   └── globals.css   Tailwind theme, animations, A2UI design tokens
    ├── public/fonts/     Material Symbols (used by the A2UI Icon component)
    ├── next.config.ts    agent proxy, compression
    └── package.json
```
## Demo
<img width="2285" height="705" alt="image" src="https://github.com/user-attachments/assets/95e35a92-2d27-446a-a8e0-48ea087845a1" />
<img width="2285" height="705" alt="image" src="https://github.com/user-attachments/assets/2898d8eb-3358-470d-9f82-836b7a39eedb" />

## Requirements

- Node.js **20.9+**
- A DeepSeek API key — the agent reads `DEEPSEEK_API_KEY` from `agents/.env`

## Getting started

Run the agent and the frontend in two terminals.

```bash
# 1. Agent (http://localhost:8080)
cd agents
npm install
printf 'DEEPSEEK_API_KEY=<your-key>\n' > .env
npm run dev
```

```bash
# 2. Frontend (http://localhost:3000)
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000>. The page automatically sends `"I want to submit a support request."` and renders whatever UI the agent streams back.

To point the frontend at a different agent host:

```bash
cd frontend
AGENT_URL=http://localhost:8080 npm run dev
```

## How a turn works

### 1. The client sends a message

The UI sends only conversation input — never a form schema:

```json
{
  "data": {
    "message": {
      "role": "user",
      "content": [{ "text": "I want to submit a support request." }]
    }
  },
  "init": {}
}
```

### 2. The agent streams back parts

The agent's `a2ui()` middleware injects the basic catalog into the system prompt, extracts fences marked `a2ui` from the model output, validates them, and rewrites them into canonical A2UI data parts. The browser receives a stream in which three kinds of chunks matter:

| Chunk                                                    | Client handling              |
| -------------------------------------------------------- | ---------------------------- |
| `reasoning`                                              | Ignored                      |
| `text`                                                   | Appended to the prose bubble |
| `data` with `metadata.mimeType: "application/a2ui+json"` | Passed to `MessageProcessor` |

```jsonc
data: {"message":{"modelChunk":{"content":[{"text":"Here's the form:"}]}}}
data: {"message":{"modelChunk":{"content":[
  { "data": { "envelopes": [ /* createSurface, updateComponents, updateDataModel */ ] },
    "metadata": { "mimeType": "application/a2ui+json" } }
]}}}
```

### 3. The surface is rendered

The three envelope types build a surface without any hand-written JSX:

```jsonc
{ "createSurface": { "surfaceId": "…", "catalogId": "https://a2ui.org/specification/v0_9/catalogs/basic/catalog.json" } }
{ "updateComponents": { "surfaceId": "…", "components": [
    { "id": "root",         "component": "Card",     "child": "body" },
    { "id": "body",         "component": "Column",   "children": ["title", "summaryField", "urgentCheck", "submitBtn"] },
    { "id": "title",        "component": "Text",     "text": "Submit Support Request", "variant": "h3" },
    { "id": "summaryField", "component": "TextField","label": "Issue Summary", "value": { "path": "/ticket/summary" } },
    { "id": "urgentCheck",  "component": "CheckBox", "label": "Urgent", "value": { "path": "/ticket/urgent" } },
    { "id": "submitBtn",    "component": "Button",   "variant": "primary", "child": "submitLabel",
      "action": { "event": { "name": "submit_ticket",
        "context": { "summary": { "path": "/ticket/summary" },
                     "urgent":  { "path": "/ticket/urgent" } } } } },
    { "id": "submitLabel",  "component": "Text",     "text": "Create Ticket" }
  ] } }
{ "updateDataModel": { "surfaceId": "…", "path": "/ticket/urgent", "value": false } }
```

- Components refer to children **by id**.
- `{ "path": ... }` binds a prop to the surface data model (two-way for inputs).
- The button's action carries **paths**, not values.

`MessageProcessor` validates the envelopes against the catalog and builds a `SurfaceModel`; `onSurfaceCreated` mounts an `<a2ui-surface>` and the Lit basic-catalog components render in light DOM.

### 4. The user interacts, and the loop closes

On click, the surface resolves the action context against the current data model, so the browser sends concrete values:

```json
{
  "data": {
    "message": {
      "role": "user",
      "content": [
        {
          "text": "User interacted with the UI (surface \"…\"): action \"submit_ticket\" with context {\"summary\":\"My printer keeps going offline every morning.\",\"urgent\":true}."
        },
        {
          "data": {
            "envelopes": [
              {
                "action": {
                  "name": "submit_ticket",
                  "surfaceId": "…",
                  "sourceComponentId": "submitBtn",
                  "context": {
                    "summary": "My printer keeps going offline every morning.",
                    "urgent": true
                  }
                }
              }
            ]
          },
          "metadata": { "mimeType": "application/a2ui+json" }
        }
      ]
    }
  },
  "init": { "snapshotId": "…" }
}
```

The agent calls `createTicket` (input validated with Zod), stores the ticket in memory, and streams a **new surface** with the ticket id, summary, and priority. A new `surfaceId` causes the page to replace the form with the confirmation.

## Frontend

`app/page.tsx` owns the whole runtime:

- Loads the Lit renderer, markdown context, and `MessageProcessor` in the browser only.
- Splits each streamed chunk into prose state and A2UI envelopes.
- Tracks a UI phase: `connecting → thinking → streaming → idle`, or `error`.
- Shows a skeleton on the first turn, a progress bar while busy, and dims the surface during action turns.
- **New request** remounts the conversation with a fresh chat and disposes the old processor.

The shell is responsive: a single conversation card on mobile, plus a session/how-it-works rail on large screens. Styling is Tailwind, with a light-only `color-scheme` for predictable native controls.

## Theming A2UI

The basic catalog exposes CSS variables that pierce component styles. They are set on the `.a2ui-theme` wrapper in `app/globals.css`:

```css
.a2ui-theme {
  --a2ui-color-primary: #4f46e5;
  --a2ui-border-radius: 0.75rem;
  --a2ui-textfield-border: 1px solid #dbe3ec;
  --a2ui-card-background: transparent;
  --a2ui-button-background: var(--a2ui-color-primary);
  /* … */
}
```

Two details worth knowing:

- Tokens derived at `:root` (e.g. `--a2ui-font-size-l`, `--a2ui-spacing-m`) are resolved where the default stylesheet defines them. Override the **derived** variables too, not only the base ones.
- Catalog components render in light DOM, so form controls are also styled directly (`a2ui-basic-textfield input:focus`, `a2ui-checkbox input`, …).

The A2UI `Icon` component renders Material Symbols ligatures. `public/fonts/material-symbols-outlined.woff2` is self-hosted via `@font-face`; without it, icons appear as their literal names (e.g. `check`). Material Symbols is licensed under Apache 2.0.

## HTTP endpoints

| Method | Path                            | Purpose                        |
| ------ | ------------------------------- | ------------------------------ |
| `POST` | `/api/supportAgent`             | Agent turn (streamed)          |
| `POST` | `/api/supportAgent/getSnapshot` | Read a stored session snapshot |

The agent mounts both, but `next.config.ts` currently proxies only the base path. To call snapshots from the browser, add a subpath rewrite:

```ts
async rewrites() {
  return [
    { source: "/api/supportAgent", destination: `${AGENT_URL}/api/supportAgent` },
    { source: "/api/supportAgent/:path*", destination: `${AGENT_URL}/api/supportAgent/:path*` },
  ];
}
```

### Session snapshots

`remoteAgent()` defaults its snapshot URL to `${url}/getSnapshot`, so once the route is proxied no extra config is needed:

```ts
import { remoteAgent } from "genkit/beta/client";

const agent = remoteAgent({ url: "/api/supportAgent" });

const chat = await agent.loadChat({ sessionId }); // resume with history restored
const snapshot = await agent.getSnapshot({ sessionId }); // read only
```

- Use `sessionId` (stable across turns), not `snapshotId` (new every turn).
- A snapshot's `state.messages` includes the model's `application/a2ui+json` parts, so replaying them through `MessageProcessor` rebuilds the last rendered surface after a reload.
- In-progress form values live only in the browser and are **not** in the snapshot.
- The agent uses `InMemorySessionStore`: snapshots disappear when it restarts.

## Scripts

```bash
# frontend
npm run dev     # next dev
npm run build   # next build
npm run start   # next start
npm run lint    # eslint

# agents
npm run dev     # tsx watch --env-file=.env index.ts
```

There is no agent build step; `tsx` runs the TypeScript directly.

## Scope

This repository is **reference infrastructure**. It shows how the pieces connect — request, stream, translation, rendering — and does that part end to end. Everything past that point is intentionally left to you.

### Handled here

- Two-process wiring between a Genkit agent and a Next.js client, with a same-origin proxy.
- Streaming turn handling: prose and A2UI envelopes split and rendered live.
- A2UI integration: envelope processing, basic-catalog components, data-model bindings, and full surface replacement (form → confirmation).
- The complete generated-UI loop: the agent chooses the components, the user acts, the resolved action returns, a tool runs, and a new surface streams back.
- A complete UI shell: loading, streaming, error, and reset states; responsive layout; focus and screen-reader affordances.
- Session snapshot support on the agent, with the client API documented (a proxy rewrite is required to enable it).

### Left to you

- **Security.** No authentication, authorization, CSRF protection, rate limiting, CSP, or secret rotation. `/api/supportAgent` is unauthenticated; enabling the snapshot route exposes session reads. Securing it is your responsibility.
- **Persistence.** Tickets live in a `Map` and sessions in `InMemorySessionStore`; a restart drops everything. No database, migrations, or history retention.
- **Multi-user and concurrency.** Single process, no tenant isolation, no per-user state, no queue or backpressure.
- **Deployment.** No container, reverse proxy, TLS, or platform configuration. Local development only.
- **Observability and cost control.** No tracing, metrics, or alerting; token usage is neither surfaced nor enforced.
- **Protocol robustness.** No automated tests. `a2ui()` validates envelope structure and component type names, not prop values, and agent output can vary between runs.
- **Beyond the basic catalog.** Custom catalogs, component libraries, theme switching, internationalization, and offline behavior are not wired.

Treat this as a reference for the wiring, not as something to expose unchanged.

## Troubleshooting

- **Red "Offline" panel** — the agent isn't reachable. Confirm it is listening on `:8080`, `DEEPSEEK_API_KEY` is set, and `AGENT_URL` matches.
- **`getSnapshot` returns 404** — the Next proxy only forwards the base path; add the subpath rewrite above.
- **Stale styles after editing `globals.css`** — restart the frontend dev server; CSS HMR can miss updates in this setup.
- **Icons show words like `check`** — the Material Symbols font didn't load; verify `public/fonts/material-symbols-outlined.woff2` exists.

## Contributing

Contributions are welcome. Setup, the quality bar, scope expectations, and the review process are in [CONTRIBUTING.md](CONTRIBUTING.md).

See [Scope](#scope) for what is intentionally left out; production concerns (auth, persistence, deployment) should be discussed in an issue before being implemented.

## License

[MIT](LICENSE) © 2026 Md Jamil Kashem Porosh
