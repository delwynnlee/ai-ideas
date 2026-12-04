import { provisionArchive } from "./archive-seed.js";
import { getIdea, listIdeas, Problem, saveReview } from "./repository.js";

const properties = {
  ideaId: {
    type: "string",
    description: "The idea's exact id from list_ideas.",
  },
  mode: { type: "string", enum: ["clarify", "critique", "plan"] },
  body: {
    type: "string",
    maxLength: 24000,
    description: "Your feedback, clarifying questions, or proposed plan.",
  },
  focus: {
    type: "string",
    maxLength: 2000,
    description: "The user's focus or answer in this round.",
  },
};
const schema = (props, required = []) => ({
  type: "object",
  properties: props,
  required,
  additionalProperties: false,
});
const tools = [
  {
    name: "list_ideas",
    description: "List the signed-in user's Sparkfile project ideas.",
    inputSchema: schema({}),
    annotations: { readOnlyHint: true },
  },
  {
    name: "read_idea",
    description:
      "Read one idea and its planning history before giving feedback.",
    inputSchema: schema({ ideaId: properties.ideaId }, ["ideaId"]),
    annotations: { readOnlyHint: true },
  },
  {
    name: "save_feedback",
    description:
      "Save a ChatGPT planning round to the selected idea when the user asks. Repeating the same round is safe.",
    inputSchema: schema(properties, ["ideaId", "mode", "body"]),
    annotations: { destructiveHint: false, idempotentHint: true },
  },
];
export async function mcp(request, env, owner) {
  const rpc = await request.json();
  const reply = (result, error) =>
    Response.json(
      error
        ? { jsonrpc: "2.0", id: rpc.id ?? null, error }
        : { jsonrpc: "2.0", id: rpc.id ?? null, result },
    );
  if (rpc.method === "server/discover")
    return reply({
      supportedVersions: ["2026-07-28"],
      capabilities: { tools: {} },
    });
  if (rpc.method === "initialize")
    return reply({
      protocolVersion: rpc.params?.protocolVersion || "2025-11-25",
      capabilities: { tools: {} },
      serverInfo: { name: "Sparkfile", version: "1.0.0" },
    });
  if (rpc.method?.startsWith("notifications/"))
    return new Response(null, { status: 202 });
  if (rpc.method === "ping") return reply({});
  if (rpc.method === "tools/list") return reply({ tools });
  if (rpc.method !== "tools/call")
    return reply(null, { code: -32601, message: "Method not found" });
  if (!owner) throw new Problem(401, "Sign in to use your idea library.");
  const args = rpc.params?.arguments || {};
  try {
    let result;
    switch (rpc.params?.name) {
      case "list_ideas":
        await provisionArchive(env, owner);
        result = (await listIdeas(env.DB, owner)).map(
          ({ id, title, description, stage }) => ({
            id,
            title,
            description,
            stage,
          }),
        );
        break;
      case "read_idea":
        result = await getIdea(env.DB, owner, args.ideaId);
        break;
      case "save_feedback": {
        const bytes = await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(
            JSON.stringify([
              args.ideaId,
              args.mode,
              args.focus || "",
              args.body,
            ]),
          ),
        );
        const id = Array.from(new Uint8Array(bytes), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join("");
        await saveReview(env.DB, owner, args.ideaId, {
          ...args,
          id,
          provider: "ChatGPT",
        });
        result = { saved: true, ideaId: args.ideaId };
        break;
      }
      default:
        throw new Problem(404, "Unknown tool.");
    }
    return reply({ content: [{ type: "text", text: JSON.stringify(result) }] });
  } catch (e) {
    return reply({
      isError: true,
      content: [
        {
          type: "text",
          text:
            e instanceof Problem
              ? e.message
              : "Unable to access the idea library.",
        },
      ],
    });
  }
}
