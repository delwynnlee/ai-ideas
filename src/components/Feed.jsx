import React, { useEffect, useState } from "react";
import {
  ChevronUp,
  MessageSquare,
  Plus,
  Radio,
  Search,
  RefreshCw,
  Globe2,
  Clock3,
} from "lucide-react";
import { api, relativeTime, storyLink } from "../client.js";
import snapshot from "../hn-snapshot.json";
import { Alert } from "./Shared.jsx";

function useFeed(sort) {
  const [feed, setFeed] = useState({
    stories: snapshot[sort],
    fetchedAt: snapshot.fetchedAt,
    stale: true,
  });
  const [loading, setLoading] = useState(false),
    [revision, setRevision] = useState(0),
    [error, setError] = useState("");
  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setError("");
    setFeed({
      stories: snapshot[sort],
      fetchedAt: snapshot.fetchedAt,
      stale: true,
    });
    api(sort === "latest" ? "/api/feed/latest" : "/api/feed", {
      signal: c.signal,
    })
      .then((data) => {
        if (!c.signal.aborted) setFeed(data);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [sort, revision]);
  return { feed, loading, error, refresh: () => setRevision((n) => n + 1) };
}
function StoryMeta({ story }) {
  return (
    <div className="story-meta">
      <span title="Hacker News points">
        <ChevronUp size={15} />
        {story.points}
        <span className="sr-only"> points</span>
      </span>
      <a
        href={storyLink(story.id)}
        target="_blank"
        rel="noreferrer"
        aria-label={"Read " + story.comments + " comments on " + story.title}
      >
        <MessageSquare size={13} />
        {story.comments}
      </a>
      <span className="meta-dot">·</span>
      <span>{relativeTime(story.posted)}</span>
    </div>
  );
}
function FeedStatus({ state }) {
  return (
    <span className="feed-status" role="status">
      {state.loading
        ? "Updating…"
        : state.feed.stale
          ? "Saved feed · " +
            new Date(state.feed.fetchedAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })
          : "Updated " + relativeTime(state.feed.fetchedAt)}
    </span>
  );
}
export function FeedRail() {
  const state = useFeed("top");
  return (
    <aside className="feed-panel" aria-label="Show HN inspiration">
      <header className="feed-heading">
        <span className="hn-logo">Y</span>
        <div>
          <div className="eyebrow">HACKER NEWS</div>
          <h2>Show HN</h2>
        </div>
        <Radio size={20} className="feed-radio" />
      </header>
      <div className="feed-inner">
        <div className="feed-label">
          <span className="eyebrow">TRENDING THIS WEEK</span>
          <span
            className="live-dot"
            title={state.feed.stale ? "Saved feed" : "Live feed"}
            data-stale={state.feed.stale}
          />
        </div>
        {state.feed.stories.slice(0, 3).map((s) => (
          <article className="rail-story" key={s.id}>
            <a
              className="story-title"
              href={storyLink(s.id)}
              target="_blank"
              rel="noreferrer"
            >
              {s.title}
            </a>
            <StoryMeta story={s} />
          </article>
        ))}
        {!state.feed.stories.length && (
          <p className="muted">No stories this week yet.</p>
        )}
        <a className="button feed-link" href="#show-hn">
          <Radio size={16} /> Browse the feed
        </a>
        {state.feed.stale && !state.loading && <FeedStatus state={state} />}
      </div>
    </aside>
  );
}
function host(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
export function FeedPage({ onSave }) {
  const [sort, setSort] = useState("top"),
    [search, setSearch] = useState("");
  const state = useFeed(sort),
    matches = state.feed.stories.filter((s) =>
      (s.title + " " + s.author).toLowerCase().includes(search.toLowerCase()),
    );
  return (
    <section className="page-body">
      <div className="section-hero hn-hero">
        <div>
          <div className="eyebrow">
            <Radio size={15} /> HACKER NEWS
          </div>
          <h1>Show HN</h1>
          <p>
            Find a project that sparks something. Save your own take alongside
            the original story.
          </p>
        </div>
        <span className="giant-y" aria-hidden="true">
          Y
        </span>
      </div>
      <div className="feed-toolbar">
        <div className="segmented">
          <button
            className={sort === "top" ? "selected" : ""}
            onClick={() => setSort("top")}
          >
            <ChevronUp size={16} /> Top this week
          </button>
          <button
            className={sort === "latest" ? "selected" : ""}
            onClick={() => setSort("latest")}
          >
            <Clock3 size={15} /> Latest
          </button>
        </div>
        <div className="toolbar-end">
          <FeedStatus state={state} />
          <button
            className="icon-button border"
            aria-label="Refresh Show HN"
            disabled={state.loading}
            onClick={state.refresh}
          >
            <RefreshCw size={16} className={state.loading ? "spin" : ""} />
          </button>
        </div>
      </div>
      <label className="search-field wide-search">
        <Search size={17} />
        <input
          aria-label="Search loaded stories"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search these stories…"
        />
      </label>
      <Alert>{state.error}</Alert>
      <div className="story-grid">
        {matches.map((s) => (
          <article className="story-card" key={s.id}>
            <div className="domain">
              <Globe2 size={14} />
              {host(s.url) || "news.ycombinator.com"}
            </div>
            <h2>
              <a
                href={s.url || storyLink(s.id)}
                target="_blank"
                rel="noreferrer"
              >
                {s.title}
              </a>
            </h2>
            <StoryMeta story={s} />
            <div className="story-actions">
              <a href={storyLink(s.id)} target="_blank" rel="noreferrer">
                Discussion
              </a>
              <button className="button light small" onClick={() => onSave(s)}>
                <Plus size={15} /> Start an idea
              </button>
            </div>
          </article>
        ))}
      </div>
      {!matches.length && (
        <div className="empty-mini">No stories match this search.</div>
      )}
    </section>
  );
}
