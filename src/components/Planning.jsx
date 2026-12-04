import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ChevronRight,
  Pencil,
  Sparkles,
  MessageCircle,
  Copy,
  Check,
  History,
  Save,
  RefreshCw,
  KeyRound,
  NotebookPen,
  ExternalLink,
  FolderOpen,
} from "lucide-react";
import { api } from "../client.js";
import { archiveLink } from "../archive.js";
import { modes, providers, makePrompt } from "../model.js";
import { Alert, Busy, Source, Stage } from "./Shared.jsx";
import { modeIcons } from "./Workbench.jsx";

function useRecord(id, revision = 0) {
  const [record, setRecord] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [retry, setRetry] = useState(0);
  const reload = useCallback(() => setRetry((v) => v + 1), []);
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    setBusy(true);
    setError("");
    api("/api/ideas/" + encodeURIComponent(id), { signal: controller.signal })
      .then((r) => {
        if (!controller.signal.aborted) setRecord(r);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [id, revision, retry]);
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") reload();
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [reload]);
  return { record, setRecord, error, reload, busy };
}
function HistoryList({ feedback }) {
  if (!feedback.length)
    return (
      <p className="muted">
        Saved feedback and follow-up questions will appear here.
      </p>
    );
  return (
    <div className="history-list">
      {[...feedback].reverse().map((r, i) => (
        <details key={r.id} open={i === 0}>
          <summary>
            <span
              className={
                "provider-mark " + (r.provider === "Claude" ? "claude" : "gpt")
              }
            >
              {r.provider === "Claude" ? "C" : "G"}
            </span>
            <span>
              <strong>
                {r.provider} · {modes[r.mode].name}
              </strong>
              <small>
                {new Date(r.createdAt).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </small>
            </span>
          </summary>
          {r.focus && (
            <p className="round-focus">
              <strong>Your focus</strong> {r.focus}
            </p>
          )}
          <div className="round-text">{r.body}</div>
        </details>
      ))}
    </div>
  );
}
function MissingRecord({ state }) {
  return state.error ? (
    <>
      <Alert>{state.error}</Alert>
      <button className="button light" onClick={state.reload}>
        Retry
      </button>
    </>
  ) : (
    <Busy>Opening idea…</Busy>
  );
}
export function Detail({ id, revision, onEdit }) {
  const state = useRecord(id, revision);
  if (!state.record) return <MissingRecord state={state} />;
  const { idea, feedback } = state.record;
  return (
    <div className="page-body">
      <div className="crumb">
        <a href="#workbench">Archive</a>
        <ChevronRight size={14} />
        {idea.archive ? (
          <a href={archiveLink({ view: "projects", area: idea.archive.area })}>
            {idea.archive.area}
          </a>
        ) : (
          <a href={archiveLink({ view: "notebook" })}>My notebook</a>
        )}
      </div>
      <div className="detail-layout">
        <article className="detail-card">
          <div className="split">
            {idea.archive && idea.stage === "Unassessed" ? (
              <span className="entry-id">Archive #{idea.archive.number}</span>
            ) : (
              <Stage value={idea.stage} />
            )}
            <button className="button light small" onClick={() => onEdit(idea)}>
              <Pencil size={14} /> Edit idea
            </button>
          </div>
          <h1>{idea.title}</h1>
          <div className="source-line">
            <Source idea={idea} />
            {idea.sourceTitle && idea.sourceType !== "Project brief" && (
              <span>· {idea.sourceTitle}</span>
            )}
          </div>
          <h2>Project notes</h2>
          <p className="long-text">
            {idea.description ||
              "Add a description to give your planning partner more context."}
          </p>
          {idea.sourceUrl && (
            <a
              className="text-button"
              href={idea.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              Original discussion <ExternalLink size={13} />
            </a>
          )}
          {idea.archive?.progress && (
            <section className="detail-progress">
              <div className="eyebrow">LAST REPORTED PROGRESS</div>
              <p>{idea.archive.progress}</p>
            </section>
          )}
          {idea.archive ? (
            <div className="detail-date">
              Collection ·{" "}
              <a
                href={archiveLink({
                  view: "projects",
                  area: idea.archive.area,
                  collection: idea.archive.collection,
                })}
              >
                {idea.archive.collection}
              </a>
            </div>
          ) : (
            <div className="detail-date">
              Captured{" "}
              {new Date(idea.createdAt).toLocaleDateString(undefined, {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </div>
          )}
        </article>
        <aside className="detail-side">
          <span className="purple-icon">
            <Sparkles />
          </span>
          <h2>Refine this idea</h2>
          <p>Work through the brief with ChatGPT or Claude.</p>
          {Object.entries(modes).map(([key, m]) => {
            const Icon = modeIcons[key];
            return (
              <a
                className="mode-link"
                key={key}
                href={"#studio/" + id + "/" + key}
              >
                <Icon size={17} />
                {m.label}
              </a>
            );
          })}
        </aside>
      </div>
      <section className="history-panel">
        <div className="title-line">
          <History size={21} />
          <h2>Planning history</h2>
          <span className="count">{feedback.length}</span>
        </div>
        <HistoryList feedback={feedback} />
      </section>
      <Alert>{state.error}</Alert>
    </div>
  );
}

function ProjectOptions({ ideas }) {
  const groups = new Map();
  for (const idea of ideas) {
    const group = idea.archive?.collection || "My notebook";
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(idea);
  }
  return [...groups].map(([label, entries]) => (
    <optgroup key={label} label={label}>
      {entries
        .slice()
        .sort((a, b) => (a.archive?.number || 0) - (b.archive?.number || 0))
        .map((i) => (
          <option key={i.id} value={i.id}>
            {i.archive ? "#" + i.archive.number + " · " : ""}
            {i.title}
          </option>
        ))}
    </optgroup>
  ));
}
export function Studio({
  id,
  initialMode,
  ideas,
  claudeReady,
  onMutated,
  onNew,
  onToast,
}) {
  const state = useRecord(id);
  const [provider, setProvider] = useState("ChatGPT"),
    [mode, setMode] = useState(modes[initialMode] ? initialMode : "clarify"),
    [focus, setFocus] = useState("");
  const [reply, setReply] = useState(""),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [copied, setCopied] = useState(false),
    [showPrompt, setShowPrompt] = useState(false),
    [inline, setInline] = useState(claudeReady),
    [key, setKey] = useState("");
  const roundId = useRef(crypto.randomUUID());
  useEffect(() => {
    setMode(modes[initialMode] ? initialMode : "clarify");
  }, [initialMode]);
  useEffect(() => {
    roundId.current = crypto.randomUUID();
    setCopied(false);
  }, [mode, focus, provider, reply]);
  const r = state.record;
  const prompt = r
    ? makePrompt(r.idea, r.feedback, mode, focus, provider === "ChatGPT")
    : "";
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
    } catch {
      setShowPrompt(true);
      setError(
        "Clipboard access is unavailable. Select and copy the planning brief below.",
      );
    }
  }
  async function save(generate) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const data = await api(
        "/api/ideas/" + id + (generate ? "/analyse" : "/feedback"),
        {
          method: "POST",
          headers:
            generate && !claudeReady && key
              ? { "x-sparkfile-claude-key": key }
              : {},
          body: { id: roundId.current, provider, mode, focus, body: reply },
        },
      );
      state.setRecord(data);
      setReply("");
      setFocus("");
      roundId.current = crypto.randomUUID();
      setCopied(false);
      onMutated();
      onToast("Planning round saved.");
    } catch (e) {
      setError(e.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="page-body">
      <div className="section-hero studio-hero">
        <div>
          <div className="eyebrow">
            <Sparkles size={15} /> PROJECT PLANNING
          </div>
          <h1>Plan studio</h1>
          <p>
            Ask better questions, pressure-test assumptions, and work toward a
            first build.
          </p>
        </div>
        <span className="studio-art" aria-hidden="true">
          ✳
        </span>
      </div>
      {!id ? (
        <div className="empty-state">
          <FolderOpen />
          <h3>Choose an idea to plan</h3>
          <button className="button dark" onClick={onNew}>
            Capture an idea
          </button>
        </div>
      ) : !r ? (
        <MissingRecord state={state} />
      ) : (
        <div className="planning-grid">
          <section className="plan-form panel">
            <div className="panel-heading">
              <span className="purple-icon">
                <NotebookPen size={18} />
              </span>
              <h2>Planning session</h2>
            </div>
            <label>
              Project
              <select
                value={id}
                onChange={(e) => {
                  location.hash = "studio/" + e.target.value + "/" + mode;
                }}
              >
                <ProjectOptions ideas={ideas} />
              </select>
            </label>
            <fieldset>
              <legend>What would you like to do?</legend>
              <div className="mode-grid">
                {Object.entries(modes).map(([k, m]) => {
                  const Icon = modeIcons[k];
                  return (
                    <button
                      key={k}
                      className={"mode-box " + (k === mode ? "active" : "")}
                      aria-pressed={k === mode}
                      onClick={() => setMode(k)}
                    >
                      <Icon size={20} />
                      {m.name}
                    </button>
                  );
                })}
              </div>
              <p className="field-hint">{modes[mode].description}</p>
            </fieldset>
            <label>
              Focus or follow-up <span className="optional">optional</span>
              <textarea
                maxLength={2000}
                rows={3}
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
                placeholder="What should your planning partner explore?"
              />
            </label>
            <fieldset>
              <legend>Planning partner</legend>
              <div className="segmented">
                {providers.map((p) => (
                  <button
                    key={p}
                    className={p === provider ? "selected" : ""}
                    aria-pressed={p === provider}
                    onClick={() => {
                      setProvider(p);
                      setError("");
                    }}
                  >
                    <span
                      className={
                        "partner-dot " + (p === "Claude" ? "cl" : "cg")
                      }
                    />
                    {p}
                  </button>
                ))}
              </div>
            </fieldset>
            {provider === "Claude" && (
              <label className="checkbox-line">
                <input
                  type="checkbox"
                  checked={inline}
                  onChange={(e) => setInline(e.target.checked)}
                />{" "}
                Get feedback inside Sparkfile
              </label>
            )}
            {provider === "Claude" && inline ? (
              <div className="handoff">
                {!claudeReady && (
                  <label>
                    <span>
                      <KeyRound size={14} /> Anthropic API key
                    </span>
                    <input
                      type="password"
                      autoComplete="off"
                      value={key}
                      onChange={(e) => setKey(e.target.value)}
                      placeholder="Session-only key"
                    />
                    <small>
                      Your private site forwards the key to Anthropic for this
                      request. Sparkfile keeps it in memory only.
                    </small>
                  </label>
                )}
                <button
                  className="button dark"
                  disabled={pending || (!claudeReady && !key.trim())}
                  onClick={() => save(true)}
                >
                  <Sparkles size={16} />
                  {pending ? "Claude is thinking…" : "Ask Claude"}
                </button>
              </div>
            ) : (
              <div className="handoff">
                <p>
                  Copy the brief and paste it into {provider}. It includes your
                  idea and previous planning rounds.
                </p>
                <div className="inline-actions">
                  <button className="button dark" onClick={copy}>
                    {copied ? <Check size={16} /> : <Copy size={16} />}{" "}
                    {copied ? "Brief copied" : "Copy brief"}
                  </button>
                  <a
                    className="button light"
                    href={
                      provider === "Claude"
                        ? "https://claude.ai/new"
                        : "https://chatgpt.com/"
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open {provider}
                    <ExternalLink size={14} />
                  </a>
                </div>
                {provider === "ChatGPT" && (
                  <p className="field-hint">
                    With the Sparkfile plugin connected, ChatGPT can also save
                    its response directly to this idea.
                  </p>
                )}
              </div>
            )}
            <button
              className="text-button"
              onClick={() => setShowPrompt((v) => !v)}
            >
              {showPrompt ? "Hide planning brief" : "Preview planning brief"}
            </button>
            {showPrompt && (
              <textarea
                className="prompt-preview"
                aria-label="Planning brief"
                value={prompt}
                readOnly
                rows={8}
              />
            )}
            <Alert>{error || state.error}</Alert>
          </section>
          <div className="studio-aside">
            <section className="panel brief-panel">
              <div className="eyebrow">
                <BookOpen size={14} /> CURRENT BRIEF
              </div>
              <h2>{r.idea.title}</h2>
              <p>{r.idea.description || "No project notes yet."}</p>
              <a className="text-button" href={"#idea/" + id}>
                View idea
              </a>
            </section>
            <section className="panel feedback-panel">
              <div className="panel-heading">
                <MessageCircle size={20} />
                <h2>Save a response</h2>
              </div>
              <p className="muted">
                Bring feedback from your chat back to this project.
              </p>
              <label className="sr-only" htmlFor="feedback">
                Feedback from {provider}
              </label>
              <textarea
                id="feedback"
                rows={5}
                maxLength={24000}
                placeholder={"Paste " + provider + "’s response…"}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
              />
              <button
                className="button light"
                disabled={!reply.trim() || pending}
                onClick={() => save(false)}
              >
                <Save size={15} /> Save feedback
              </button>
            </section>
          </div>
          <section className="history-panel full">
            <div className="split">
              <div className="title-line">
                <History size={20} />
                <h2>Planning history</h2>
                <span className="count">{r.feedback.length}</span>
              </div>
              <button
                className="icon-button"
                aria-label="Refresh planning history"
                disabled={state.busy}
                onClick={state.reload}
              >
                <RefreshCw className={state.busy ? "spin" : ""} size={16} />
              </button>
            </div>
            <HistoryList feedback={r.feedback} />
          </section>
        </div>
      )}
    </section>
  );
}
