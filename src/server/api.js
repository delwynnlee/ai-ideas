import { splitCapture } from "../capture.js";
import { provisionArchive } from "./archive-seed.js";
import { makePrompt } from "../model.js";
import {
  checkId,
  editIdea,
  getIdea,
  listIdeas,
  Problem,
  reviewInput,
  saveIdeas,
  saveReview,
} from "./repository.js";
import { getFeed } from "./feed.js";
import { askClaude } from "./claude.js";
import { mcp } from "./mcp.js";

const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
export async function handleApi(request, env) {
  const url = new URL(request.url);
  const owner = request.headers.get("oai-authenticated-user-id");
  const { method } = request;
  try {
    if (
      method !== "GET" &&
      request.headers.get("origin") &&
      request.headers.get("origin") !== url.origin
    )
      throw new Problem(403, "This request must come from Sparkfile.");
    if (
      method !== "GET" &&
      !request.headers.get("content-type")?.includes("application/json")
    )
      throw new Problem(415, "Send JSON data.");
    if (+request.headers.get("content-length") > 1200000)
      throw new Problem(413, "This batch is too large.");
    if (url.pathname === "/mcp" && method === "POST")
      return await mcp(request, env, owner);
    if (url.pathname === "/api/feed/latest" && method === "GET")
      return json(await getFeed("latest"));
    if (url.pathname === "/api/feed" && method === "GET")
      return json(await getFeed(url.searchParams.get("sort")));
    if (!owner)
      throw new Problem(401, "Sign in to access your private workspace.");
    const db = env.DB;
    if (!db) throw new Problem(503, "Workspace storage is unavailable.");
    if (url.pathname === "/api/workspace" && method === "GET") {
      await provisionArchive(env, owner);
      return json({
        ideas: await listIdeas(db, owner),
        claudeReady: Boolean(env.ANTHROPIC_API_KEY),
      });
    }
    if (url.pathname === "/api/ideas" && method === "POST") {
      const input = await request.json();
      // Preserve requests from previously open versions of the notebook.
      if (Array.isArray(input.ideas))
        return json(await saveIdeas(db, owner, input.ideas), 201);
      if (
        typeof input.text !== "string" ||
        !input.text.trim() ||
        input.text.length > 12000
      )
        throw new Problem(400, "Write an idea using up to 12,000 characters.");
      const idea = {
        ...splitCapture(input.text),
        id: input.id,
        stage: "New",
        sourceType: input.sourceUrl ? "Show HN" : "Notebook",
        sourceTitle: input.sourceTitle,
        sourceUrl: input.sourceUrl,
      };
      return json(await saveIdeas(db, owner, [idea]), 201);
    }
    const match = url.pathname.match(
      /^\/api\/ideas\/([\w-]+)(?:\/(feedback|analyse))?$/,
    );
    if (!match) throw new Problem(404, "This route could not be found.");
    const [, id, action] = match;
    if (!action && method === "GET") return json(await getIdea(db, owner, id));
    if (!action && method === "PATCH")
      return json(await editIdea(db, owner, id, await request.json()));
    if (method === "POST" && action === "feedback")
      return json(await saveReview(db, owner, id, await request.json()), 201);
    if (method === "POST" && action === "analyse") {
      const input = await request.json();
      checkId(input.id);
      const round = reviewInput({ ...input, provider: "Claude" });
      const { idea, feedback } = await getIdea(db, owner, id);
      if (feedback.some((f) => f.id === input.id))
        return json({ idea, feedback });
      const key =
        env.ANTHROPIC_API_KEY || request.headers.get("x-sparkfile-claude-key");
      if (!key)
        throw new Problem(
          400,
          "A Claude API key is needed for in-site feedback.",
        );
      const answer = await askClaude(
        makePrompt(idea, feedback, round.mode, round.focus),
        key,
        env.CLAUDE_MODEL,
      );
      return json(
        await saveReview(db, owner, id, {
          ...round,
          id: input.id,
          body: answer,
        }),
        201,
      );
    }
    throw new Problem(405, "This method is unavailable.");
  } catch (e) {
    if (e instanceof SyntaxError) return json({ error: "Invalid JSON." }, 400);
    if (e.name === "TimeoutError" || e.name === "AbortError")
      return json(
        {
          error:
            "The assistant timed out. Your idea is saved. Try this round again.",
        },
        504,
      );
    return json(
      {
        error:
          e instanceof Problem
            ? e.message
            : "Sparkfile could not complete the request. Please retry.",
      },
      e instanceof Problem ? e.status : 500,
    );
  }
}
