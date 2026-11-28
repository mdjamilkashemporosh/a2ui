"use client";

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  type SVGProps,
} from "react";
import type { ContextProvider } from "@lit/context";
import { remoteAgent } from "genkit/beta/client";
import {
  a2uiEnvelopesFromParts,
  actionToMessage,
  type A2uiClientAction,
} from "@genkit-ai/a2ui/client";

// The host type Lit's ContextProvider expects, derived from the library itself.
type ProviderHost = ConstructorParameters<typeof ContextProvider>[0];

type Phase = "connecting" | "thinking" | "streaming" | "idle" | "error";

const INITIAL_MESSAGE = "I want to submit a support request.";

const STATUS: Record<Phase, { label: string; dot: string }> = {
  connecting: { label: "Connecting", dot: "bg-amber-400" },
  thinking: { label: "Thinking", dot: "bg-amber-400 animate-pulse" },
  streaming: { label: "Responding", dot: "bg-indigo-500 animate-pulse" },
  idle: { label: "Online", dot: "bg-emerald-500" },
  error: { label: "Offline", dot: "bg-rose-500" },
};

// Runtime check instead of an unchecked cast: the renderer hands us an action
// object and we only forward it if it looks like a client action.
function isClientAction(value: unknown): value is A2uiClientAction {
  return (
    typeof value === "object" &&
    value !== null &&
    "name" in value &&
    typeof value.name === "string"
  );
}

// The markdown renderer is a document-wide Lit context provider. Install it
// exactly once, even if React Strict Mode or a session reset re-runs effects.
let markdownContext: Promise<void> | null = null;

function ensureMarkdownContext(): Promise<void> {
  markdownContext ??= (async () => {
    const [{ Context }, { renderMarkdown }, { ContextProvider }] =
      await Promise.all([
        import("@a2ui/lit/v0_9"),
        import("@a2ui/markdown-it"),
        import("@lit/context"),
      ]);

    // The one type boundary: Lit wants a Lit host, document.body works at runtime.
    const host = document.body as unknown as ProviderHost;
    new ContextProvider(host, {
      context: Context.markdown,
      initialValue: renderMarkdown,
    });
  })();

  return markdownContext;
}

export default function Page() {
  const [session, setSession] = useState(0);
  const [phase, setPhase] = useState<Phase>("connecting");

  const busy =
    phase === "connecting" || phase === "thinking" || phase === "streaming";
  const status = STATUS[phase];
  const avatarDot =
    phase === "error"
      ? "bg-rose-500"
      : busy
        ? "bg-amber-400"
        : "bg-emerald-500";

  function handleNewRequest() {
    if (busy) return;
    setPhase("connecting");
    setSession((current) => current + 1);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/40">
              <Icon className="h-[18px] w-[18px]">
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="12" r="3.5" />
                <path d="m5.6 5.6 3.9 3.9" />
                <path d="m14.5 9.5 3.9-3.9" />
                <path d="m14.5 14.5 3.9 3.9" />
                <path d="m9.5 14.5-3.9 3.9" />
              </Icon>
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-[15px] leading-5 font-semibold tracking-tight text-slate-900">
                Support Desk
              </h1>
              <p className="truncate text-xs leading-4 text-slate-500">
                Concierge for your requests
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] leading-4 font-medium text-slate-600 sm:inline-flex">
              <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
              {status.label}
            </span>
            <button
              type="button"
              onClick={handleNewRequest}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-indigo-500/40 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:px-3"
            >
              <Icon className="h-3.5 w-3.5">
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </Icon>
              New request
            </button>
            <span role="status" aria-live="polite" className="sr-only">
              Assistant status: {status.label}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 gap-6 px-4 pt-6 pb-10 sm:px-6 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="flex min-w-0 flex-col">
          <section
            aria-label="Conversation with the support assistant"
            className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 shadow-panel backdrop-blur-sm"
          >
            {busy && (
              <div
                className="absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-indigo-100"
                aria-hidden="true"
              >
                <div className="animate-progress h-full w-1/3 rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-500" />
              </div>
            )}

            <div className="flex items-start gap-3 p-4 sm:gap-4 sm:p-6">
              <div className="relative shrink-0">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-500/30">
                  <Icon className="h-4 w-4">
                    <path d="M12 3.5l1.6 4.4 4.4 1.6-4.4 1.6L12 15.5l-1.6-4.4L6 9.5l4.4-1.6z" />
                    <path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
                  </Icon>
                </span>
                <span
                  className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${avatarDot}`}
                />
              </div>

              <Conversation
                key={session}
                phase={phase}
                setPhase={setPhase}
                onRestart={handleNewRequest}
              />
            </div>
          </section>
        </div>

        <aside
          className="hidden flex-col gap-4 lg:flex"
          aria-label="Session information"
        >
          <section className="rounded-xl border border-slate-200/80 bg-white/70 p-4 shadow-sm backdrop-blur-sm">
            <h2 className="text-[11px] font-semibold tracking-[0.14em] text-slate-400 uppercase">
              Session
            </h2>
            <dl className="mt-3 space-y-2.5 text-xs leading-4">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Assistant</dt>
                <dd className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                  {status.label}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Renderer</dt>
                <dd className="font-medium text-slate-700">A2UI v0.9</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Storage</dt>
                <dd className="font-medium text-slate-700">In-memory</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-slate-200/80 bg-white/70 p-4 shadow-sm backdrop-blur-sm">
            <h2 className="text-[11px] font-semibold tracking-[0.14em] text-slate-400 uppercase">
              How it works
            </h2>
            <ol className="mt-3 space-y-3 text-xs leading-5 text-slate-600">
              <li className="flex gap-2.5">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-indigo-50 text-[10px] font-semibold text-indigo-600 ring-1 ring-indigo-100 ring-inset">
                  1
                </span>
                The assistant opens a support request.
              </li>
              <li className="flex gap-2.5">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-indigo-50 text-[10px] font-semibold text-indigo-600 ring-1 ring-indigo-100 ring-inset">
                  2
                </span>
                It streams an interactive A2UI form.
              </li>
              <li className="flex gap-2.5">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-indigo-50 text-[10px] font-semibold text-indigo-600 ring-1 ring-indigo-100 ring-inset">
                  3
                </span>
                Submit it to create a ticket.
              </li>
            </ol>
          </section>
        </aside>
      </main>

      <footer className="border-t border-slate-200/60 bg-white/50 py-4">
        <p className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-center gap-x-1.5 gap-y-1 px-4 text-[11px] leading-4 text-slate-400">
          <Icon className="h-3.5 w-3.5 shrink-0">
            <path d="M12 3l7 3v5.5c0 4.3-3 7.3-7 9-4-1.7-7-4.7-7-9V6z" />
            <path d="m9.2 11.8 2 2 3.6-3.6" />
          </Icon>
          <span>Interface rendered live by the agent with A2UI</span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span>Tickets are kept in memory only</span>
        </p>
      </footer>
    </div>
  );
}

function ConversationHeader({
  phase,
  showIndicator,
}: {
  phase: Phase;
  showIndicator: boolean;
}) {
  const busy =
    phase === "connecting" || phase === "thinking" || phase === "streaming";

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="text-sm leading-5 font-semibold tracking-tight text-slate-900">
        Support Assistant
      </span>
      <span className="rounded-md bg-indigo-50 px-1.5 py-px text-[10px] leading-4 font-semibold tracking-[0.08em] text-indigo-600 uppercase ring-1 ring-indigo-100 ring-inset">
        AI
      </span>
      {busy && showIndicator && (
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] leading-4 font-medium text-slate-500">
          <span className="flex items-center gap-0.5" aria-hidden="true">
            <span className="typing-dot h-1 w-1 rounded-full bg-slate-400" />
            <span className="typing-dot h-1 w-1 rounded-full bg-slate-400" />
            <span className="typing-dot h-1 w-1 rounded-full bg-slate-400" />
          </span>
          {phase === "streaming" ? "Responding" : "Working"}
        </span>
      )}
    </div>
  );
}

function Conversation({
  phase,
  setPhase,
  onRestart,
}: {
  phase: Phase;
  setPhase: Dispatch<SetStateAction<Phase>>;
  onRestart: () => void;
}) {
  const surfaceHost = useRef<HTMLDivElement>(null);
  const [prose, setProse] = useState("");
  const [hasSurface, setHasSurface] = useState(false);

  const busy =
    phase === "connecting" || phase === "thinking" || phase === "streaming";
  const showSkeleton =
    !hasSurface && !prose && (phase === "connecting" || phase === "thinking");

  useEffect(() => {
    const host = surfaceHost.current;
    let cancelled = false;
    let teardown: (() => void) | undefined;

    void (async () => {
      await ensureMarkdownContext();
      if (cancelled) return;

      // The Lit renderer is made of custom elements: load it in the browser only.
      const [
        { basicCatalog },
        { MessageProcessor },
        { injectBasicCatalogStyles },
      ] = await Promise.all([
        import("@a2ui/lit/v0_9"), // also registers <a2ui-surface> and the basic catalog elements
        import("@a2ui/web_core/v0_9"),
        import("@a2ui/web_core/v0_9/basic_catalog"),
      ]);

      if (cancelled) return;

      injectBasicCatalogStyles();

      const chat = remoteAgent({ url: "/api/supportAgent" }).chat();
      let streaming = false;

      // Streams one turn: prose goes to React state, A2UI envelopes to the renderer.
      async function run(
        turn: ReturnType<typeof chat.sendStream>,
      ): Promise<void> {
        if (streaming) return; // ignore double-clicks while a turn is streaming
        streaming = true;
        setProse("");
        setPhase("thinking");
        try {
          for await (const chunk of turn.stream) {
            if (cancelled) return;
            if (chunk.text) {
              const text = chunk.text;
              setProse((prev) => prev + text);
              setPhase("streaming");
            }
            const envelopes = a2uiEnvelopesFromParts(
              chunk.raw.modelChunk?.content,
            );
            if (envelopes.length > 0) {
              processor.processMessages(envelopes);
              setPhase("streaming");
            }
          }
          await turn.response;
          if (!cancelled) setPhase("idle");
        } catch (err: unknown) {
          console.error(err);
          if (!cancelled) setPhase("error");
        } finally {
          streaming = false;
        }
      }

      // Button clicks go back to the agent as the next conversational turn.
      const processor = new MessageProcessor([basicCatalog], (action) => {
        if (!isClientAction(action)) {
          console.error("Ignoring unexpected action payload", action);
          return;
        }
        void run(chat.sendStream({ message: actionToMessage(action) }));
      });

      // Each new surface replaces the previous one (form -> confirmation).
      processor.onSurfaceCreated((surface) => {
        if (cancelled) return;
        const el = Object.assign(document.createElement("a2ui-surface"), {
          surface,
        });
        host?.replaceChildren(el);
        setHasSurface(true);
      });

      teardown = () => processor.dispose();

      void run(chat.sendStream(INITIAL_MESSAGE));
    })();

    return () => {
      cancelled = true;
      teardown?.();
      host?.replaceChildren();
    };
    // A new conversation remounts this component, so the effect runs once.
  }, [setPhase]);

  return (
    <div className="min-w-0 flex-1">
      <ConversationHeader phase={phase} showIndicator={!showSkeleton} />

      <div aria-live="polite" className={prose ? "mt-2" : undefined}>
        {prose && (
          <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-slate-600">
            {prose}
            {phase === "streaming" && (
              <span className="streaming-caret" aria-hidden="true" />
            )}
          </p>
        )}
      </div>

      {showSkeleton && (
        <div
          role="status"
          aria-label="Assistant is preparing a response"
          className="mt-3"
        >
          <div className="space-y-2.5" aria-hidden="true">
            <div className="skeleton h-2.5 w-4/5 rounded-full" />
            <div className="skeleton h-2.5 w-3/5 rounded-full" />
            <div className="skeleton h-2.5 w-2/5 rounded-full" />
          </div>
        </div>
      )}

      <div
        ref={surfaceHost}
        className={`a2ui-theme a2ui-host transition-opacity duration-300 ${
          hasSurface ? "mt-4" : ""
        } ${busy && hasSurface ? "pointer-events-none opacity-60" : ""}`}
      />

      {phase === "error" && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-3 text-[13px] leading-5 text-rose-700"
        >
          <Icon className="h-4 w-4 shrink-0">
            <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </Icon>
          <span className="min-w-0 flex-1">
            The support agent couldn&apos;t complete that request.
          </span>
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 transition ring-inset hover:bg-rose-100/60 focus-visible:ring-2 focus-visible:ring-rose-400/50 focus-visible:outline-none"
          >
            <Icon className="h-3.5 w-3.5">
              <path d="M21 12a9 9 0 1 1-2.6-6.4" />
              <path d="M21 3v6h-6" />
            </Icon>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}

function Icon({
  children,
  ...props
}: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}
