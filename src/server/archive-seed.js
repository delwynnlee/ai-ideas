// A release may provide a private, owner-bound seed through temporary Sites secrets.
// Normal use reads D1. There is no HTTP upload endpoint.
export async function provisionArchive(env, owner) {
  if (!owner || env.SPARKFILE_ARCHIVE_OWNER !== owner) return;
  let encoded = "";
  for (let part = 1; env["SPARKFILE_ARCHIVE_PART_" + part]; part++) {
    encoded += env["SPARKFILE_ARCHIVE_PART_" + part];
  }
  if (!encoded) return;

  const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  const { source, ideas } = await new Response(stream).json();
  if (
    !source ||
    !Array.isArray(ideas) ||
    !ideas.length ||
    ideas.some(
      (idea, index) =>
        !idea.title ||
        !idea.description ||
        !idea.archive?.area ||
        !idea.archive?.collection ||
        idea.archive.number !== index + 1 ||
        !/^[\w-]{1,100}$/.test(idea.id),
    )
  ) {
    throw new Error("Invalid project archive seed");
  }
  const now = new Date().toISOString();
  // One atomic insert. Replaying a release preserves edits and planning history.
  await env.DB.prepare(
    `INSERT INTO ideas
    (owner, id, title, description, stage, sourceType, sourceTitle, sourceUrl, sourceKey, createdAt, updatedAt, archive)
    SELECT ?1, value->>'$.id', value->>'$.title', value->>'$.description', 'Unassessed',
      'Project archive', ?2, '', 'archive:' || (value->>'$.id'), ?3, ?3, value->'$.archive'
    FROM json_each(?4) WHERE true
    ON CONFLICT (owner, id) DO NOTHING`,
  )
    .bind(owner, source, now, JSON.stringify(ideas))
    .run();
}
