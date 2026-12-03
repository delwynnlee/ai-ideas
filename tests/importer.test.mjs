import test from "node:test";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import { extractChats, readFiles, readPasted } from "../src/importer.js";
import { makePrompt } from "../src/model.js";

const text = "I want to build an AI study planner for students.";
const msg = (parent, role, text) => ({
  parent,
  message: { author: { role }, content: { parts: [text] } },
});
const gpt = {
  title: "Study tools",
  current_node: "a",
  mapping: {
    u: msg(null, "user", text),
    a: msg("u", "assistant", "Build an AI stock picker instead."),
    old: msg("u", "user", "Build an AI for a previous discarded branch."),
  },
};
const claude = {
  name: "Library",
  chat_messages: [
    {
      sender: "human",
      content: [
        { type: "text", text: "Build an AI reading guide for book clubs." },
      ],
    },
    { sender: "assistant", text: "Make an AI app I suggested." },
  ],
};
test("imports active ChatGPT user branches, Claude content, provenance, multiple projects and duplicates", async () => {
  const r = await extractChats([
    gpt,
    claude,
    {
      title: "List",
      messages: [
        {
          role: "user",
          content:
            "1. Build an AI sketch tutor.\n2. Prototype an LLM writing coach.",
        },
      ],
    },
    gpt,
  ]);
  assert.equal(r.candidates.length, 4);
  assert.equal(r.candidates.filter((c) => c.suggested).length, 4);
  assert.ok(r.candidates.every((c) => c.sourceKey.length === 69));
  assert.equal(
    r.candidates.find((c) => c.sourceType === "Claude").sourceTitle,
    "Library",
  );
  assert.ok(!JSON.stringify(r.candidates).includes("discarded"));
});
test("real ZIP shape ignores unrelated private files and reads split exports", async () => {
  const zip = zipSync({
    "nested/conversations-000.json": strToU8(JSON.stringify([gpt])),
    "nested/conversations-001.json": strToU8(JSON.stringify([claude])),
    "account.json": strToU8('{"private":"ignored"}'),
  });
  const r = await readFiles([new File([zip], "export.zip")]);
  assert.equal(r.chatCount, 2);
  assert.equal(r.candidates.length, 2);
  await assert.rejects(readFiles([new File(["no"], "bad.json")]), /valid JSON/);
});
test("pasted roles and reviewable non-suggested excerpts", async () => {
  const result = await readPasted(
    "You: " +
      text +
      "\nAssistant: Build an AI loan product.\nMe: What is a useful customer interview question?",
  );
  assert.equal(result.candidates.length, 2);
  assert.equal(result.candidates.filter((c) => c.suggested).length, 1);
  assert.ok(!JSON.stringify(result).includes("loan"));
  assert.equal(
    result.candidates[0].sourceKey,
    (await extractChats([gpt])).candidates[0].sourceKey,
  );
});
test("brief preserves focus, past rounds, planning mode and optional write-back", () => {
  const p = makePrompt(
    {
      id: "abc",
      title: "Idea",
      stage: "New",
      description: "Example",
      sourceType: "Notebook",
    },
    [
      {
        provider: "Claude",
        mode: "critique",
        focus: "User?",
        body: "Teachers.",
      },
    ],
    "plan",
    "One weekend",
    true,
  );
  for (const value of [
    "Teachers.",
    "One weekend",
    "smallest useful release",
    "save_feedback",
    "abc",
  ])
    assert.ok(p.includes(value));
});
