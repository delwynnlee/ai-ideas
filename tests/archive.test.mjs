import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { archiveIndex, visibleIdeas, archiveLink } from "../src/archive.js";
import { splitCapture } from "../src/capture.js";
import { handleApi } from "../src/server/api.js";
import { localDatabase } from "../scripts/local-api.mjs";
import { provisionArchive } from "../src/server/archive-seed.js";
import { getIdea, listIdeas, editIdea } from "../src/server/repository.js";
import { makePrompt } from "../src/model.js";

const fixture = [
  {
    id: "example-one",
    title: "Garden sensor",
    description: "Track moisture trends.",
    archive: {
      number: 1,
      area: "Science",
      collection: "Experiments",
      icon: "models",
      progress: "Sensor prototype tested.",
      theme: { order: 1, name: "Science lab" },
    },
  },
  {
    id: "example-two",
    title: "Reader’s atlas",
    description: "Map favourite books.",
    archive: {
      number: 2,
      area: "Culture",
      collection: "Reading",
      icon: "knowledge",
    },
  },
];
function bindings(db, data = fixture) {
  const compressed = gzipSync(
    JSON.stringify({ source: "Example archive", ideas: data }),
  ).toString("base64");
  return {
    DB: db,
    SPARKFILE_ARCHIVE_OWNER: "test-owner",
    SPARKFILE_ARCHIVE_PART_1: compressed.slice(0, 160),
    SPARKFILE_ARCHIVE_PART_2: compressed.slice(160),
  };
}
test("owner-scoped private archive is atomic, persistent, and replay preserves edits", async (t) => {
  const db = localDatabase();
  t.after(() => db.close());
  const env = bindings(db);
  await provisionArchive(env, "other-owner");
  assert.equal((await listIdeas(db, "other-owner")).length, 1);
  await provisionArchive(env, "test-owner");
  const first = await getIdea(db, "test-owner", "example-one");
  assert.equal(first.idea.archive.progress, fixture[0].archive.progress);
  await editIdea(db, "test-owner", "example-one", {
    ...first.idea,
    title: "Changed title",
    description: "New note",
  });
  await provisionArchive(env, "test-owner");
  assert.equal(
    (await getIdea(db, "test-owner", "example-one")).idea.title,
    "Changed title",
  );
  assert.equal((await listIdeas(db, "test-owner")).length, 3);
  await assert.rejects(getIdea(db, "other-owner", "example-one"), {
    status: 404,
  });
  await assert.rejects(
    provisionArchive(
      bindings(db, [{ ...fixture[0], id: "invalid?" }]),
      "test-owner",
    ),
  );
  const p = makePrompt(first.idea, [], "plan", "One week");
  assert.ok(p.includes("Sensor prototype tested."));
  assert.ok(p.includes("Experiments"));
});
test("portfolio counts and note, progress, collection and number filters", () => {
  const one = {
    id: "personal",
    title: "Quick note",
    stage: "New",
    archive: null,
  };
  const ix = archiveIndex([fixture[1], one, fixture[0]]);
  assert.equal(ix.notebook.length, 1);
  assert.equal(ix.projects.length, 2);
  assert.equal(ix.themes.length, 1);
  assert.deepEqual(
    ix.projects.map((x) => x.archive.number),
    [1, 2],
  );
  assert.deepEqual(visibleIdeas(ix, { view: "projects", query: "#002" }), [
    fixture[1],
  ]);
  assert.deepEqual(
    visibleIdeas(ix, { view: "projects", area: "Culture", query: "reader's" }),
    [fixture[1]],
  );
  assert.deepEqual(visibleIdeas(ix, { view: "progress" }), [fixture[0]]);
  assert.deepEqual(
    visibleIdeas(ix, {
      view: "projects",
      collection: "Reading",
      query: "not in collection",
    }),
    [],
  );
  assert.deepEqual(visibleIdeas(ix, { view: "notebook", stage: "New" }), [one]);
  assert.match(
    archiveLink({ view: "projects", collection: "A & B", page: 2 }),
    /collection=A\+%26\+B&page=2/,
  );
});
test("one-box entry preserves titled notes, long prose and Show HN provenance", async (t) => {
  assert.deepEqual(splitCapture("  Pocket notes  "), {
    title: "Pocket notes",
    description: "",
  });
  assert.deepEqual(
    splitCapture("Pocket map\n\nOffline notes.\nKeep the route."),
    { title: "Pocket map", description: "Offline notes.\nKeep the route." },
  );
  const prose = "Build a tiny recorder. It should run offline.";
  assert.deepEqual(splitCapture(prose), {
    title: "Build a tiny recorder.",
    description: prose,
  });
  const long = "A single long sentence about books and ideas "
    .repeat(15)
    .trim();
  assert.ok(splitCapture(long).title.length <= 140);
  assert.equal(splitCapture(long).description, long);
  const db = localDatabase();
  t.after(() => db.close());
  const post = (body) =>
    handleApi(
      new Request("https://example.test/api/ideas", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "oai-authenticated-user-id": "tester",
        },
        body: JSON.stringify(body),
      }),
      { DB: db },
    );
  assert.equal((await post({ text: "  ", id: "empty" })).status, 400);
  const payload = {
    text: "Field map\nUse local notes.",
    id: "my-new-idea",
    sourceTitle: "Example HN story",
    sourceUrl: "https://news.ycombinator.com/item?id=123",
  };
  assert.equal((await post(payload)).status, 201);
  assert.equal((await (await post(payload)).json()).added, 0);
  const { idea } = await getIdea(db, "tester", payload.id);
  assert.equal(idea.title, "Field map");
  assert.equal(idea.description, "Use local notes.");
  assert.equal(idea.stage, "New");
  assert.equal(idea.sourceUrl, payload.sourceUrl);
});
