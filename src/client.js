export async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "content-type": "application/json", ...options.headers },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw new Error(
      "The workspace is unavailable. Reload the page or sign in again.",
    );
  const data = await response.json();
  if (!response.ok) {
    const e = new Error(data.error || "The request failed.");
    e.status = response.status;
    throw e;
  }
  return data;
}

export const storyLink = (id) =>
  "https://news.ycombinator.com/item?id=" + Number(id);
export function relativeTime(value) {
  const seconds = (Date.now() - new Date(value).getTime()) / 1000;
  if (!Number.isFinite(seconds)) return "";
  if (seconds < 90) return "just now";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m ago";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "h ago";
  return Math.floor(seconds / 86400) + "d ago";
}
