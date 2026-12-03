import snapshot from "../hn-snapshot.json" with { type: "json" };

const cache = new Map();
const age = 5 * 60 * 1000;
export async function getFeed(sort, load = fetch) {
  const key = sort === "latest" ? "latest" : "top";
  const now = Date.now();
  const cached = cache.get(key);
  if (cached && now - cached.time < age) return cached.feed;
  const url = new URL(
    "https://hn.algolia.com/api/v1/" +
      (key === "top" ? "search" : "search_by_date"),
  );
  url.searchParams.set("tags", "show_hn");
  url.searchParams.set("hitsPerPage", "24");
  if (key === "top")
    url.searchParams.set(
      "numericFilters",
      "created_at_i>" + (Math.floor(now / 1000) - 604800),
    );
  try {
    const response = await load(url, { signal: AbortSignal.timeout(6500) });
    if (!response.ok) throw new Error("Feed unavailable");
    const { hits } = await response.json();
    if (!Array.isArray(hits)) throw new Error("Invalid feed");
    const stories = hits
      .filter((h) => /^Show HN\s*:/i.test(h.title) && /^\d+$/.test(h.objectID))
      .map((h) => ({
        id: Number(h.objectID),
        title: h.title.replace(/^Show HN\s*:\s*/i, ""),
        url: /^https?:\/\//i.test(h.url || "") ? h.url : null,
        points: Number(h.points) || 0,
        comments: Number(h.num_comments) || 0,
        author: String(h.author || ""),
        posted: h.created_at,
      }));
    const feed = {
      stories,
      fetchedAt: new Date(now).toISOString(),
      stale: false,
    };
    cache.set(key, { time: now, feed });
    return feed;
  } catch {
    return {
      ...(cached?.feed || {
        stories: snapshot[key],
        fetchedAt: snapshot.fetchedAt,
      }),
      stale: true,
    };
  }
}
