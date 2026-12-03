import React, { useState } from "react";
import {
  Plus,
  Upload,
  NotebookPen,
  Search,
  Layers3,
  SlidersHorizontal,
  Sparkles,
  ScanSearch,
  MessagesSquare,
  ListChecks,
  BookOpen,
  ChevronDown,
} from "lucide-react";
import { NoteArt, Source, Stage, Busy, Alert } from "./Shared.jsx";
import { stages, modes } from "../model.js";
import { FeedRail } from "./Feed.jsx";

const modeIcons = {
  clarify: MessagesSquare,
  critique: ScanSearch,
  plan: ListChecks,
};
export { modeIcons };
function IdeaCard({ idea }) {
  return (
    <article className="idea-card">
      <div className="idea-card-body">
        <a
          href={"#idea/" + idea.id}
          className="art-link"
          tabIndex="-1"
          aria-hidden="true"
        >
          <NoteArt type={idea.sourceType} />
        </a>
        <div className="idea-main">
          <Stage value={idea.stage} />
          <h3>
            <a href={"#idea/" + idea.id}>{idea.title}</a>
          </h3>
          <p>{idea.description || "Open this idea to add project notes."}</p>
        </div>
      </div>
      <div className="idea-foot">
        <Source idea={idea} />
        <a href={"#studio/" + idea.id + "/clarify"}>
          <Sparkles size={15} /> Refine idea
        </a>
      </div>
    </article>
  );
}
export function Workbench({ ideas, busy, error, reload, onNew, onImport }) {
  const [search, setSearch] = useState(""),
    [stage, setStage] = useState("All stages");
  const matches = ideas.filter(
    (i) =>
      (stage === "All stages" || i.stage === stage) &&
      (i.title + " " + i.description + " " + i.sourceTitle)
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <>
      <section className="hero">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-content">
          <div className="eyebrow hero-eyebrow">
            <NotebookPen size={15} /> PROJECT NOTEBOOK
          </div>
          <h1>
            Idea workbench<span>.</span>
          </h1>
          <p>
            Collect your AI project ideas, refine them with a planning partner,
            and find your next spark on Show HN.
          </p>
          <div className="hero-actions">
            <button className="button dark" onClick={onNew}>
              <Plus size={19} /> New idea
            </button>
            <button className="button hero-secondary" onClick={onImport}>
              <Upload size={16} /> Import chats
            </button>
          </div>
        </div>
        <img
          className="hero-art"
          src="/art/hero.webp"
          fetchPriority="high"
          alt=""
        />
      </section>
      <div className="desk-grid">
        <section className="library">
          <div className="section-title">
            <div className="title-line">
              <Layers3 size={24} />
              <h2>My ideas</h2>
              <span className="count" aria-label={ideas.length + " ideas"}>
                {ideas.length}
              </span>
            </div>
          </div>
          <div className="library-toolbar">
            <label className="search-field">
              <Search size={17} />
              <input
                type="search"
                aria-label="Search ideas"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ideas…"
              />
            </label>
            <div className="filter">
              <SlidersHorizontal size={15} />
              <select
                aria-label="Filter by stage"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
              >
                {["All stages", ...stages].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <ChevronDown size={13} />
            </div>
          </div>
          {busy && !ideas.length ? (
            <Busy>Opening your library…</Busy>
          ) : error ? (
            <>
              <Alert>{error}</Alert>
              <button className="button light" onClick={reload}>
                Retry library
              </button>
            </>
          ) : matches.length ? (
            <div className="idea-list">
              {matches.map((i) => (
                <IdeaCard key={i.id} idea={i} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <BookOpen />
              <h3>
                {ideas.length ? "No matching ideas" : "Your notebook is ready"}
              </h3>
              <p>
                {ideas.length
                  ? "Try another search or stage."
                  : "Capture a thought or import a chat to start your collection."}
              </p>
              <button
                className="button light"
                onClick={() => {
                  if (ideas.length) {
                    setSearch("");
                    setStage("All stages");
                  } else onNew();
                }}
              >
                {ideas.length ? "Clear filters" : "New idea"}
              </button>
            </div>
          )}
          <section className="studio-strip">
            <div className="strip-heading">
              <span className="purple-icon">
                <Sparkles size={19} />
              </span>
              <h3>Plan studio</h3>
            </div>
            <p>Pick a starting point for your next planning session.</p>
            <div className="prompt-chips">
              {Object.entries(modes).map(([key, m]) => {
                const Icon = modeIcons[key];
                return (
                  <a
                    key={key}
                    href={
                      "#studio/" +
                      (matches[0]?.id || ideas[0]?.id || "") +
                      "/" +
                      key
                    }
                  >
                    <Icon size={15} />
                    {m.label}
                  </a>
                );
              })}
            </div>
          </section>
        </section>
        <FeedRail />
      </div>
    </>
  );
}
