import test from "node:test";
import assert from "node:assert/strict";
import { localDatabase } from "../scripts/local-api.mjs";
import { handleApi } from "../src/server/api.js";
import { askClaude } from "../src/server/claude.js";
import { getFeed } from "../src/server/feed.js";

function workspace(t) {
  const db = localDatabase();
  t.after(() => db.close());
  return async (path, method = "GET", body, user = "owner-a", extra = {}) => {
    const req = new Request("https://sparkfile.test" + path, {
      method,
      headers: {
        "content-type": "application/json",
        ...(user ? { "oai-authenticated-user-id": user } : {}),
        ...extra,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const r = await handleApi(req, { DB: db });
    return { status: r.status, body: await r.json() };
  };
}
const idea = {
  id: "a-note",
  title: "Audio index",
  description: "Search recordings by topic.",
  stage: "New",
  sourceKey: "chat-fingerprint",
};
test("new workspaces, deep links, private records, atomic import and retry", async (t) => {
  const call = workspace(t);
  assert.equal((await call("/api/workspace", "GET", null, null)).status, 401);
  assert.equal((await call("/api/ideas/sparkfile-project-brief")).status, 200);
  assert.equal((await call("/api/workspace")).body.ideas.length, 1);
  const a = await call("/api/ideas", "POST", { ideas: [idea] });
  assert.equal(a.body.added, 1);
  assert.equal(
    (await call("/api/ideas", "POST", { ideas: [{ ...idea, id: "other-id" }] }))
      .body.added,
    0,
  );
  assert.equal(
    (await call("/api/ideas/a-note", "GET", null, "owner-b")).status,
    404,
  );
  assert.equal(
    (
      await call("/api/ideas", "POST", {
        ideas: [
          { ...idea, id: "x", sourceKey: "new" },
          { id: "bad", title: "" },
        ],
      })
    ).status,
    400,
  );
  assert.equal((await call("/api/ideas/x")).status, 404);
  assert.equal(
    (
      await call("/api/ideas", "POST", { ideas: [idea] }, "owner-a", {
        origin: "https://unrelated.example",
      })
    ).status,
    403,
  );
});
test("editing is versioned and feedback is private and idempotent", async (t) => {
  const call = workspace(t);
  await call("/api/ideas", "POST", { ideas: [idea] });
  const edit = {
    title: "Audio search",
    description: "An index of recordings.",
    stage: "Exploring",
    version: 1,
  };
  assert.equal(
    (await call("/api/ideas/a-note", "PATCH", edit)).body.idea.version,
    2,
  );
  assert.equal((await call("/api/ideas/a-note", "PATCH", edit)).status, 409);
  const feedback = {
    id: "round-one",
    provider: "Claude",
    mode: "critique",
    focus: "Who benefits?",
    body: "Interview three people who regularly review recordings.",
  };
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await call("/api/ideas/a-note/feedback", "POST", feedback)).body.feedback
        .length,
      1,
    );
  assert.equal(
    (await call("/api/ideas/a-note/feedback", "POST", feedback, "owner-b"))
      .status,
    404,
  );
  assert.equal(
    (
      await call("/api/ideas/a-note/analyse", "POST", {
        id: "round-two",
        mode: "plan",
      })
    ).status,
    400,
  );
});
test("ChatGPT tool discovery, read and feedback write-back", async (t) => {
  const call = workspace(t);
  const rpc = (method, params, user) =>
    call("/mcp", "POST", { jsonrpc: "2.0", id: 3, method, params }, user);
  assert.deepEqual(
    (await rpc("server/discover", {}, null)).body.result.supportedVersions,
    ["2026-07-28"],
  );
  assert.equal((await rpc("tools/list", {}, null)).body.result.tools.length, 3);
  assert.equal(
    (await rpc("tools/call", { name: "list_ideas" }, null)).status,
    401,
  );
  await call("/api/ideas", "POST", { ideas: [idea] });
  const args = {
    ideaId: idea.id,
    mode: "plan",
    body: "Start with two audio samples.",
  };
  for (let i = 0; i < 2; i++) {
    const r = await rpc("tools/call", {
      name: "save_feedback",
      arguments: args,
    });
    assert.equal(r.body.result.isError, undefined);
  }
  const r = await rpc("tools/call", {
    name: "read_idea",
    arguments: { ideaId: idea.id },
  });
  const saved = JSON.parse(r.body.result.content[0].text);
  assert.equal(saved.feedback.length, 1);
  assert.equal(saved.feedback[0].provider, "ChatGPT");
  assert.equal(saved.feedback[0].body, args.body);
});
test("Claude provider sends a real Messages API request and maps failures", async () => {
  let data;
  const body = await askClaude(
    "Test prompt",
    "test-only",
    "test-model",
    async (url, opts) => {
      assert.equal(url, "https://api.anthropic.com/v1/messages");
      data = JSON.parse(opts.body);
      assert.equal(opts.headers["x-api-key"], "test-only");
      return Response.json({
        content: [{ type: "text", text: "First answer." }],
      });
    },
  );
  assert.equal(data.messages[0].content, "Test prompt");
  assert.equal(body, "First answer.");
  await assert.rejects(
    askClaude(
      "focus",
      "test-only",
      null,
      async () => new Response("", { status: 401 }),
    ),
    { status: 403 },
  );
});
test("Show HN uses its tag and time range, validates links, and distinguishes a saved feed", async () => {
  const fail = await getFeed("latest", async () => {
    throw Error("offline");
  });
  assert.equal(fail.stale, true);
  assert.ok(fail.stories.length);
  assert.ok(fail.fetchedAt);
  const feed = await getFeed("top", async (url) => {
    assert.equal(url.searchParams.get("tags"), "show_hn");
    assert.match(url.searchParams.get("numericFilters"), /created_at_i>/);
    return Response.json({
      hits: [
        {
          objectID: "42",
          title: "Show HN: Planning tool",
          url: "javascript:alert(1)",
          author: "example",
          points: 9,
          num_comments: 3,
          created_at: new Date().toISOString(),
        },
      ],
    });
  });
  assert.equal(feed.stale, false);
  assert.equal(feed.stories[0].title, "Planning tool");
  assert.equal(feed.stories[0].url, null);
});

test("the latest feed has a first-class route", async (t) => {
  await getFeed("latest", async (url) => {
    assert.match(url.pathname, /search_by_date$/);
    return Response.json({
      hits: [
        {
          objectID: "984",
          title: "Show HN: New launch",
          created_at: new Date().toISOString(),
        },
      ],
    });
  });
  const call = workspace(t);
  const feed = await call("/api/feed/latest", "GET", null, null);
  assert.equal(feed.status, 200);
  assert.equal(feed.body.stories[0].title, "New launch");
});
