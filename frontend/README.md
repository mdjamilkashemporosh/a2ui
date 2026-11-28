# Support Desk frontend

The Next.js host for the A2UI support desk. It streams turns from the Genkit agent, renders agent-generated A2UI surfaces with `@a2ui/lit`, and sends UI actions back as the next conversation turn.

For architecture, protocol details, and setup for both apps, see the [project README](../README.md).

## Run

The agent must be reachable (defaults to `http://localhost:8080`):

```bash
npm install
npm run dev          # http://localhost:3000
```

Point the proxy at another agent:

```bash
AGENT_URL=http://localhost:8080 npm run dev
```

## Scripts

| Command         | Description                |
| --------------- | -------------------------- |
| `npm run dev`   | Start the dev server       |
| `npm run build` | Production build           |
| `npm run start` | Serve the production build |
| `npm run lint`  | Run ESLint                 |

## Key files

| File              | Role                                                                |
| ----------------- | ------------------------------------------------------------------- |
| `app/page.tsx`    | Chat transport, stream parsing, surface mounting, app shell         |
| `app/globals.css` | Tailwind theme, animations, A2UI design tokens, form control polish |
| `app/layout.tsx`  | Inter font, metadata, viewport                                      |
| `next.config.ts`  | `/api/supportAgent` rewrite, compression disabled for streaming     |
| `public/fonts/`   | Self-hosted Material Symbols for the A2UI `Icon` component          |

`/api/supportAgent` is proxied to the agent to keep requests same-origin. Subpaths (such as `/api/supportAgent/getSnapshot`) need their own rewrite; see the root README.
