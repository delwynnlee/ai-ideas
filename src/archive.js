export function archiveIndex(ideas) {
  const projects = ideas
    .filter((i) => i.archive)
    .sort((a, b) => a.archive.number - b.archive.number);
  const areas = new Map();
  const collections = new Map();
  for (const idea of projects) {
    const { area, collection, icon } = idea.archive;
    if (!areas.has(area))
      areas.set(area, {
        name: area,
        icon,
        projects: [],
        collections: new Set(),
      });
    areas.get(area).projects.push(idea);
    areas.get(area).collections.add(collection);
    if (!collections.has(collection))
      collections.set(collection, { name: collection, area, count: 0 });
    collections.get(collection).count++;
  }
  return {
    projects,
    areas: [...areas.values()].sort(
      (a, b) =>
        b.projects.length - a.projects.length || a.name.localeCompare(b.name),
    ),
    collections: [...collections.values()],
    notebook: ideas.filter((i) => !i.archive),
    progress: projects.filter((i) => i.archive.progress),
    themes: projects
      .filter((i) => i.archive.theme)
      .sort((a, b) => a.archive.theme.order - b.archive.theme.order),
  };
}
const fold = (value) =>
  String(value || "")
    .toLocaleLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-");
export function visibleIdeas(index, { view, area, collection, query, stage }) {
  const pool =
    view === "notebook"
      ? index.notebook
      : view === "progress"
        ? index.progress
        : index.projects;
  const phrase = fold(query).trim();
  const number = phrase.match(/^#?(\d+)$/)?.[1];
  return pool.filter((idea) => {
    const a = idea.archive;
    if (
      (area && a?.area !== area) ||
      (collection && a?.collection !== collection) ||
      (stage && idea.stage !== stage)
    )
      return false;
    if (!phrase) return true;
    if (number && a?.number === Number(number)) return true;
    const hay = fold(
      [
        idea.title,
        idea.description,
        a?.area,
        a?.collection,
        a?.progress,
        idea.sourceTitle,
      ]
        .filter(Boolean)
        .join(" "),
    );
    return phrase.split(/\s+/).every((term) => hay.includes(term));
  });
}
export const pageSize = 12;
export function archiveLink({
  view = "overview",
  area = "",
  collection = "",
  q = "",
  page = 1,
  stage = "",
} = {}) {
  const p = new URLSearchParams();
  if (view !== "overview") p.set("view", view);
  if (area) p.set("area", area);
  if (collection) p.set("collection", collection);
  if (q) p.set("q", q);
  if (stage) p.set("stage", stage);
  if (page > 1) p.set("page", String(page));
  return "#workbench" + (p.size ? "?" + p.toString() : "");
}
