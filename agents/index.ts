import { genkit, z, InMemorySessionStore } from "genkit/beta";
import { deepSeek } from "@genkit-ai/compat-oai/deepseek";
import { a2ui } from "@genkit-ai/a2ui";
import { expressHandler } from "@genkit-ai/express";
import express from "express";
import { randomUUID } from "node:crypto";

// Reads DEEPSEEK_API_KEY from the environment (or pass { apiKey } explicitly).
const ai = genkit({ plugins: [deepSeek()] });

// Business logic lives in a tool; zod rejects bad or injected values.
const tickets = new Map(); // swap for a real datastore

const TicketSchema = z.object({
  id: z.string(),
  summary: z.string(),
  priority: z.enum(["normal", "urgent"]),
});

const createTicket = ai.defineTool(
  {
    name: "createTicket",
    description: "Creates a support ticket from the submitted form values.",
    inputSchema: z.object({
      summary: z.string().trim().min(1).max(200),
      urgent: z.boolean().default(false),
    }),
    outputSchema: TicketSchema,
  },
  async ({ summary, urgent }) => {
    const ticket: z.infer<typeof TicketSchema> = {
      id: `T-${randomUUID().slice(0, 8)}`,
      summary,
      priority: urgent ? "urgent" : "normal",
    };
    tickets.set(ticket.id, { ...ticket, createdAt: new Date().toISOString() });
    return ticket;
  },
);

export const supportAgent = ai.defineAgent({
  name: "supportAgent",
  model: deepSeek.model("deepseek-v4-flash"),
  system: `You are a support-desk assistant that renders A2UI surfaces.

When the user wants to submit a support request, render ONE surface containing a Card with:
- a Text (variant h3) titled "Submit Support Request"
- a TextField labelled "Issue Summary" bound to the data-model path /ticket/summary
- a CheckBox labelled "Urgent" bound to the data-model path /ticket/urgent (default false)
- a Button labelled "Create Ticket" whose action.event is named "submit_ticket" and whose
  context maps summary to { "path": "/ticket/summary" } and urgent to { "path": "/ticket/urgent" }

When you receive a "submit_ticket" action, call the createTicket tool with exactly the
summary and urgent values from the action context. If the summary is empty, render the form
again with a short error Text instead of calling the tool. After the tool succeeds, render a
Card confirming the ticket id, summary and priority. Never invent ticket ids.
Keep prose to one short sentence; put the information in the UI.`,
  tools: [createTicket],
  use: [a2ui()], // invalid envelopes are dropped with a warning (validate: 'warn')
  store: new InMemorySessionStore(),
});

const app = express();
app.use(express.json({ limit: "100kb" }));
app.post("/api/supportAgent", expressHandler(supportAgent));

app.listen(8080, () => {
  console.log("Genkit A2UI support agent listening on http://localhost:8080");
  console.log("   POST /api/supportAgent");
  console.log("   POST /api/supportAgent/getSnapshot");
});
