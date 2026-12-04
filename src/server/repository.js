import { modes, projectBrief, providers, stages } from "../model.js";

export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function field(value, label, max, required = false) {
  if (value == null && !required) return "";
  if (
    typeof value !== "string" ||
    value.trim().length > max ||
    (required && !value.trim())
  ) {
    throw new Problem(
      400,
      "Check " + label + " (up to " + max + " characters).",
    );
  }
  return value.trim();
}
function oneOf(value, allowed, label) {
  if (!allowed.includes(value))
    throw new Problem(400, "Choose a valid " + label + ".");
  return value;
}
export function checkId(id) {
  if (typeof id !== "string" || !/^[\w-]{1,100}$/.test(id))
    throw new Problem(400, "Invalid record ID.");
  return id;
}

const ideaFields =
  "id, title, description, stage, sourceType, sourceTitle, sourceUrl, sourceKey, createdAt, updatedAt, version, archive";
const reviewFields = "id, ideaId, provider, mode, focus, body, createdAt";
const types = [
  "Project brief",
  "Notebook",
  "ChatGPT",
  "Claude",
  "Chat",
  "Show HN",
];

function ideaInput(input) {
  return {
    title: field(input.title, "the title", 140, true),
    description: field(input.description, "the description", 12000),
    stage: oneOf(input.stage || "New", stages, "stage"),
  };
}

function insert(db, owner, input) {
  const v = ideaInput(input);
  const type = oneOf(input.sourceType || "Notebook", types, "source");
  const sourceUrl = field(input.sourceUrl, "the source link", 600);
  if (
    sourceUrl &&
    !/^https:\/\/news\.ycombinator\.com\/item\?id=\d+$/.test(sourceUrl)
  )
    throw new Problem(400, "Invalid source link.");
  const now = new Date().toISOString();
  return db
    .prepare(
      "INSERT OR IGNORE INTO ideas (owner,id,title,description,stage,sourceType,sourceTitle,sourceUrl,sourceKey,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
    )
    .bind(
      owner,
      checkId(input.id),
      v.title,
      v.description,
      v.stage,
      type,
      field(input.sourceTitle, "the source title", 300),
      sourceUrl,
      field(input.sourceKey, "the source identifier", 200) || null,
      now,
      now,
    );
}

function decodeIdea(row) {
  return { ...row, archive: row.archive ? JSON.parse(row.archive) : null };
}

export async function listIdeas(db, owner) {
  await insert(db, owner, projectBrief).run();
  const result = await db
    .prepare(
      "SELECT " +
        ideaFields +
        " FROM ideas WHERE owner=? ORDER BY updatedAt DESC, id",
    )
    .bind(owner)
    .all();
  return result.results.map(decodeIdea);
}

export async function saveIdeas(db, owner, items) {
  if (!Array.isArray(items) || !items.length || items.length > 60)
    throw new Problem(400, "Choose between 1 and 60 ideas per batch.");
  const result = await db.batch(
    items.map((item) => {
      if (!item || typeof item !== "object")
        throw new Problem(400, "Invalid idea.");
      return insert(db, owner, item);
    }),
  );
  return { added: result.reduce((n, r) => n + Number(r.meta.changes), 0) };
}

export async function getIdea(db, owner, id) {
  if (id === projectBrief.id) await insert(db, owner, projectBrief).run();
  const idea = await db
    .prepare("SELECT " + ideaFields + " FROM ideas WHERE owner=? AND id=?")
    .bind(owner, checkId(id))
    .first();
  if (!idea) throw new Problem(404, "This idea could not be found.");
  const feedback = await db
    .prepare(
      "SELECT " +
        reviewFields +
        " FROM reviews WHERE owner=? AND ideaId=? ORDER BY createdAt,id",
    )
    .bind(owner, id)
    .all();
  return { idea: decodeIdea(idea), feedback: feedback.results };
}

export async function editIdea(db, owner, id, input) {
  const v = ideaInput(input);
  const r = await db
    .prepare(
      "UPDATE ideas SET title=?,description=?,stage=?,updatedAt=?,version=version+1 WHERE owner=? AND id=? AND version=?",
    )
    .bind(
      v.title,
      v.description,
      v.stage,
      new Date().toISOString(),
      owner,
      checkId(id),
      Number(input.version) || -1,
    )
    .run();
  if (!r.meta.changes)
    throw new Problem(
      409,
      "This idea changed in another session. Reopen it to see the latest version.",
    );
  return getIdea(db, owner, id);
}

export function reviewInput(input) {
  return {
    provider: oneOf(input.provider, providers, "assistant"),
    mode: oneOf(input.mode, Object.keys(modes), "planning mode"),
    focus: field(input.focus, "the focus", 2000),
  };
}
export async function saveReview(db, owner, ideaId, input) {
  await getIdea(db, owner, ideaId);
  const v = reviewInput(input);
  const now = new Date().toISOString();
  const body = field(input.body, "the feedback", 24000, true);
  const id = checkId(input.id);
  await db.batch([
    db
      .prepare(
        "INSERT OR IGNORE INTO reviews (owner,id,ideaId,provider,mode,focus,body,createdAt) VALUES (?,?,?,?,?,?,?,?)",
      )
      .bind(owner, id, ideaId, v.provider, v.mode, v.focus, body, now),
    db
      .prepare(
        "UPDATE ideas SET updatedAt=MAX(updatedAt,COALESCE((SELECT createdAt FROM reviews WHERE owner=? AND id=? AND ideaId=?),updatedAt)) WHERE owner=? AND id=?",
      )
      .bind(owner, id, ideaId, owner, ideaId),
  ]);
  return getIdea(db, owner, ideaId);
}
