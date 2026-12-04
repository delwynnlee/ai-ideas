import React, { useMemo } from "react";
import {
  Plus,
  NotebookPen,
  Search,
  Sparkles,
  ScanSearch,
  MessagesSquare,
  ListChecks,
  BookOpen,
  LibraryBig,
  LayoutGrid,
  List,
  Activity,
  Orbit,
  Cpu,
  Gamepad2,
  Trees,
  House,
  Wrench,
  FlaskConical,
  Telescope,
  HeartHandshake,
  ChartNoAxesCombined,
  Layers3,
  CheckCheck,
  Info,
  X,
} from "lucide-react";
import { Alert, Busy, Source, Stage } from "./Shared.jsx";
import { FeedRail } from "./Feed.jsx";
import {
  archiveIndex,
  archiveLink,
  pageSize,
  visibleIdeas,
} from "../archive.js";
import { stages } from "../model.js";

export const modeIcons = {
  clarify: MessagesSquare,
  critique: ScanSearch,
  plan: ListChecks,
};
const icons = {
  infrastructure: Cpu,
  games: Gamepad2,
  family: Trees,
  home: House,
  hardware: Wrench,
  models: FlaskConical,
  knowledge: Telescope,
  community: HeartHandshake,
  analytics: ChartNoAxesCombined,
};
const sections = [
  ["overview", "Overview", LayoutGrid],
  ["projects", "Projects", List],
  ["progress", "Progress", Activity],
  ["themes", "Themes", Orbit],
  ["notebook", "Notebook", NotebookPen],
];
function AreaGrid({ areas }) {
  return (
    <div className="area-grid">
      {areas.map((area) => {
        const Icon = icons[area.icon] || Layers3;
        return (
          <a
            className={"area-card tint-" + area.icon}
            href={archiveLink({ view: "projects", area: area.name })}
            key={area.name}
          >
            <div className="area-top">
              <span className="area-icon">
                <Icon size={21} />
              </span>
              <span className="area-total">
                {area.projects.length} <span>projects</span>
              </span>
            </div>
            <h3>{area.name}</h3>
            <p>
              {area.projects
                .slice(0, 2)
                .map((i) => i.title)
                .join(" · ")}
            </p>
            <span className="area-foot">
              {area.collections.size}{" "}
              {area.collections.size === 1 ? "collection" : "collections"}
            </span>
          </a>
        );
      })}
    </div>
  );
}
function ThemeCards({ themes }) {
  return (
    <div className="theme-cards">
      {themes.map((idea) => {
        const t = idea.archive.theme;
        return (
          <article
            key={idea.id}
            className={"theme-card tint-" + idea.archive.icon}
          >
            <div className="theme-focus">
              <Orbit size={15} />
              {t.focus}
            </div>
            <h3>{t.name}</h3>
            <p>{t.note}</p>
            {t.relatedArea ? (
              <a
                className="text-button"
                href={archiveLink({ view: "projects", area: t.relatedArea })}
              >
                Browse related projects
              </a>
            ) : (
              <a className="text-button" href={"#idea/" + idea.id}>
                Open project
              </a>
            )}
          </article>
        );
      })}
    </div>
  );
}
function Row({ idea, withProgress }) {
  const a = idea.archive;
  return (
    <article className="project-row">
      <div
        className="record-number"
        aria-label={a ? "Archive number " + a.number : "Notebook entry"}
      >
        {a ? String(a.number).padStart(3, "0") : <NotebookPen size={18} />}
      </div>
      <div className="record-info">
        <h3>
          <a href={"#idea/" + idea.id}>{idea.title}</a>
        </h3>
        <p>{idea.description}</p>
        <div className="record-labels">
          {a ? (
            <>
              <span className={"collection-label tint-" + a.icon}>
                {a.collection}
              </span>
              {a.progress && !withProgress && (
                <span className="progress-tag">
                  <Activity size={13} /> Progress noted
                </span>
              )}
            </>
          ) : (
            <>
              <Source idea={idea} />
              <Stage value={idea.stage} />
            </>
          )}
        </div>
        {withProgress && a?.progress && (
          <div className="progress-excerpt">
            <CheckCheck size={16} />
            <span>{a.progress}</span>
          </div>
        )}
      </div>
      <a
        className="row-refine"
        href={"#studio/" + idea.id + "/clarify"}
        aria-label={"Plan " + idea.title}
        title="Open in Plan studio"
      >
        <Sparkles size={16} />
      </a>
    </article>
  );
}
function FilterSelect({ label, value, onChange, choices, any }) {
  return (
    <label className="archive-select">
      <span>{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{any}</option>
        {choices.map(({ name, count }) => (
          <option key={name} value={name}>
            {name}
            {count == null ? "" : " (" + count + ")"}
          </option>
        ))}
      </select>
    </label>
  );
}
function Paging({ page, total, href }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="paging">
      <span>
        {total ? (page - 1) * pageSize + 1 : 0}–
        {Math.min(page * pageSize, total)} of {total}
      </span>
      {pages > 1 && (
        <div>
          {page > 1 ? (
            <a href={href(page - 1)} aria-label="Previous page">
              Previous
            </a>
          ) : (
            <span aria-disabled="true">Previous</span>
          )}
          <span className="page-marker">
            {page} / {pages}
          </span>
          {page < pages ? (
            <a href={href(page + 1)} aria-label="Next page">
              Next
            </a>
          ) : (
            <span aria-disabled="true">Next</span>
          )}
        </div>
      )}
    </div>
  );
}
export function Workbench({
  ideas,
  busy,
  error,
  reload,
  onNew,
  queryString = "",
}) {
  const ix = useMemo(() => archiveIndex(ideas), [ideas]);
  const params = new URLSearchParams(queryString);
  const requested = params.get("view");
  const view = sections.some((s) => s[0] === requested)
    ? requested
    : ix.projects.length || busy
      ? "overview"
      : "notebook";
  const scope = {
    view,
    area: params.get("area") || "",
    collection: params.get("collection") || "",
    q: params.get("q") || "",
    stage: params.get("stage") || "",
  };
  const projectView =
    view === "projects" || view === "progress" || view === "notebook";
  const matches = visibleIdeas(ix, { ...scope, query: scope.q });
  const totalPages = Math.max(1, Math.ceil(matches.length / pageSize));
  const page = Math.min(
    totalPages,
    Math.max(1, Number.parseInt(params.get("page"), 10) || 1),
  );
  const counts = {
    projects: ix.projects.length,
    progress: ix.progress.length,
    themes: ix.themes.length,
    notebook: ix.notebook.length,
  };
  const coverage = ix.projects[0]?.sourceTitle?.split(" · ").at(-1);
  const follow = (changes) => {
    location.hash = archiveLink({ ...scope, ...changes });
  };
  function search(value) {
    const hash = archiveLink({
      ...scope,
      q: value,
      view: projectView ? view : "projects",
    });
    // Replace while typing so the browser's Back button returns to the archive view.
    if (!projectView) {
      location.hash = hash;
      return;
    }
    window.history.replaceState(null, "", hash);
    window.dispatchEvent(new Event("hashchange"));
  }
  return (
    <>
      <section className="hero archive-hero">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-content">
          <div className="eyebrow hero-eyebrow">
            <LibraryBig size={16} /> {coverage || "PERSONAL NOTEBOOK"}
          </div>
          <h1>
            Project archive<span>.</span>
          </h1>
          <p>
            {ix.projects.length ? (
              <>
                Explore {ix.projects.length} AI project ideas across{" "}
                {ix.collections.length} collections, from first concepts to
                working prototypes.
              </>
            ) : (
              "Collect your AI projects and shape the next one in Plan studio."
            )}
          </p>
          <div className="hero-actions">
            <button className="button dark" onClick={onNew}>
              <Plus size={18} /> New idea
            </button>
            {ix.projects.length > 0 && (
              <a
                className="button hero-secondary"
                href={archiveLink({ view: "projects" })}
              >
                <List size={16} /> Browse projects
              </a>
            )}
          </div>
        </div>
        <img
          className="hero-art"
          src="/art/hero.webp"
          alt=""
          fetchPriority="high"
        />
      </section>
      <div className="archive-navigation" role="navigation" aria-label="Archive views">
        {sections.map(([key, label, Icon]) => (
          <a
            key={key}
            href={archiveLink({ view: key })}
            aria-current={view === key ? "page" : undefined}
            className={view === key ? "active" : ""}
          >
            <Icon size={16} />
            {label}
            {counts[key] != null && <span>{counts[key]}</span>}
          </a>
        ))}
      </div>
      <div className="desk-grid archive-desk">
        <section className="library">
          <div className="section-title">
            <div className="title-line">
              <h2>
                {
                  {
                    overview: "Portfolio at a glance",
                    projects: "Project index",
                    progress: "Reported progress",
                    themes: "Umbrella projects",
                    notebook: "My notebook",
                  }[view]
                }
              </h2>
            </div>
          </div>
          {view === "overview" && ix.areas.length > 0 && (
            <p className="archive-intro">
              Choose an area to browse its collections and projects.
            </p>
          )}
          {view === "themes" && (
            <p className="archive-intro">
              Many of these projects build tools for making other projects.
              These five ambitions recur across the archive, from delegating a
              build to testing and improving it.
            </p>
          )}
          {view === "progress" && (
            <p className="archive-intro">
              Last-known milestones from the conversation archive
              {coverage ? " (" + coverage + ")" : ""}.
            </p>
          )}
          {view === "notebook" && (
            <p className="archive-intro">
              Ideas you’ve captured here, including projects inspired by Show
              HN.
            </p>
          )}
          {view !== "themes" && (
            <div className="archive-search">
              <label className="search-field">
                <Search size={17} />
                <input
                  type="search"
                  aria-label={
                    view === "notebook" ? "Search notebook" : "Search archive"
                  }
                  value={scope.q}
                  onChange={(e) => search(e.target.value)}
                  placeholder={
                    view === "notebook"
                      ? "Search your notebook…"
                      : "Search titles, concepts or project numbers…"
                  }
                />
              </label>
            </div>
          )}
          {busy && !ideas.length ? (
            <Busy>Opening your archive…</Busy>
          ) : error ? (
            <>
              <Alert>{error}</Alert>
              <button className="button light" onClick={reload}>
                Retry
              </button>
            </>
          ) : view === "overview" ? (
            <>
              {ix.areas.length ? (
                <AreaGrid areas={ix.areas} />
              ) : (
                <div className="empty-mini">
                  Your captured ideas are in{" "}
                  <a href={archiveLink({ view: "notebook" })}>My notebook</a>.
                </div>
              )}
              {ix.areas.length > 0 && (
                <details className="archive-about">
                  <summary>
                    <Info size={16} /> About this archive
                  </summary>
                  <p>
                    This backlog reconstructs available conversations from{" "}
                    {coverage}. It includes original applications, research,
                    components of larger projects and curated collections. Some
                    project names are descriptive. The progress view records the
                    milestones reported in that account.
                  </p>
                </details>
              )}
            </>
          ) : view === "themes" ? (
            <ThemeCards themes={ix.themes} />
          ) : (
            <>
              <div className="archive-filters">
                {view === "notebook" ? (
                  <FilterSelect
                    label="Stage"
                    any="All stages"
                    value={scope.stage}
                    choices={stages.map((name) => ({ name }))}
                    onChange={(stage) => follow({ stage })}
                  />
                ) : (
                  <>
                    <FilterSelect
                      label="Area"
                      any="All portfolio areas"
                      value={scope.area}
                      choices={ix.areas.map((a) => ({
                        name: a.name,
                        count: a.projects.length,
                      }))}
                      onChange={(area) => follow({ area, collection: "" })}
                    />
                    <FilterSelect
                      label="Collection"
                      any="All collections"
                      value={scope.collection}
                      choices={ix.collections.filter(
                        (c) => !scope.area || c.area === scope.area,
                      )}
                      onChange={(collection) => follow({ collection })}
                    />
                  </>
                )}
                {(scope.area || scope.collection || scope.q || scope.stage) && (
                  <a className="clear-link" href={archiveLink({ view })}>
                    <X size={14} /> Clear
                  </a>
                )}
              </div>
              {matches.length ? (
                <>
                  <div className="project-list">
                    {matches
                      .slice((page - 1) * pageSize, page * pageSize)
                      .map((i) => (
                        <Row
                          key={i.id}
                          idea={i}
                          withProgress={view === "progress"}
                        />
                      ))}
                  </div>
                  <Paging
                    page={page}
                    total={matches.length}
                    href={(page) => archiveLink({ ...scope, page })}
                  />
                </>
              ) : (
                <div className="empty-state">
                  <BookOpen />
                  <h3>No matching ideas</h3>
                  <a className="button light" href={archiveLink({ view })}>
                    Clear filters
                  </a>
                </div>
              )}
            </>
          )}
        </section>
        <FeedRail />
      </div>
    </>
  );
}
