import React, { useRef, useState } from "react";
import {
  Upload,
  FileJson,
  Check,
  MessageSquareText,
  FolderOpen,
  LockKeyhole,
} from "lucide-react";
import { Modal, Alert, Busy } from "./Shared.jsx";
import { api } from "../client.js";

export default function ImportDialog({ ideas, onClose, onComplete }) {
  const fileRef = useRef(null);
  const [tab, setTab] = useState("file"),
    [text, setText] = useState(""),
    [batch, setBatch] = useState(null),
    [selected, setSelected] = useState(new Set()),
    [titles, setTitles] = useState({});
  const [reviewAll, setReviewAll] = useState(false),
    [limit, setLimit] = useState(20),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [drag, setDrag] = useState(false);
  const existing = new Set(ideas.map((i) => i.sourceKey));
  async function scan(files) {
    if (busy) return;
    setBusy("Reading your chats…");
    setError("");
    try {
      const { readFiles, readPasted } = await import("../importer.js");
      const result = files ? await readFiles(files) : await readPasted(text);
      setBatch(result);
      setLimit(20);
      const picks = result.candidates.filter(
        (c) => c.suggested && !existing.has(c.sourceKey),
      );
      setSelected(new Set(picks.map((c) => c.sourceKey)));
      setReviewAll(!picks.length);
      setText("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  function toggle(id) {
    setSelected((old) => {
      const next = new Set(old);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }
  async function save() {
    setError("");
    let count = 0;
    try {
      const records = batch.candidates
        .filter((c) => selected.has(c.sourceKey))
        .map((c) => ({
          id: c.sourceKey,
          sourceKey: c.sourceKey,
          sourceType: c.sourceType,
          sourceTitle: c.sourceTitle,
          title: titles[c.sourceKey]?.trim() || c.title,
          description: c.description,
          stage: "New",
        }));
      for (let i = 0; i < records.length; i += 60) {
        setBusy(
          "Saving " +
            Math.min(i + 60, records.length) +
            " of " +
            records.length +
            "…",
        );
        const r = await api("/api/ideas", {
          method: "POST",
          body: { ideas: records.slice(i, i + 60) },
        });
        count += r.added;
      }
      onComplete(count);
    } catch (e) {
      setError(e.message + " You can retry this selection safely.");
    } finally {
      setBusy("");
    }
  }
  const rows = batch?.candidates.filter((c) => reviewAll || c.suggested) || [];
  return (
    <Modal
      wide
      title={batch ? "Review ideas" : "Import chats"}
      onClose={() => !busy && onClose()}
    >
      {!batch ? (
        <div className="form">
          <p className="muted">
            Find project ideas in your ChatGPT or Claude conversations. Choose
            which ones belong in your library.
          </p>
          <div className="segmented">
            <button
              className={tab === "file" ? "selected" : ""}
              onClick={() => setTab("file")}
            >
              <FileJson size={15} /> Upload export
            </button>
            <button
              className={tab === "text" ? "selected" : ""}
              onClick={() => setTab("text")}
            >
              <MessageSquareText size={15} /> Paste chat
            </button>
          </div>
          {tab === "file" ? (
            <>
              <input
                ref={fileRef}
                type="file"
                accept=".json,.zip"
                multiple
                hidden
                onChange={(e) => {
                  if (e.target.files.length) scan([...e.target.files]);
                  e.target.value = "";
                }}
              />
              <button
                className={"dropzone " + (drag ? "drag" : "")}
                disabled={!!busy}
                onClick={() => fileRef.current.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDrag(true);
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDrag(false);
                  if (e.dataTransfer.files.length)
                    scan([...e.dataTransfer.files]);
                }}
              >
                <span className="upload-icon">
                  <Upload size={25} />
                </span>
                <strong>Choose a chat export</strong>
                <span>or drop a ZIP or conversations.json here</span>
              </button>
            </>
          ) : (
            <>
              <label>
                Conversation
                <textarea
                  rows={7}
                  placeholder={"You: I want to build an AI tool that…"}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
              <button
                className="button dark"
                disabled={!text.trim() || !!busy}
                onClick={() => scan()}
              >
                Find ideas
              </button>
            </>
          )}
          <p className="privacy-note">
            <LockKeyhole size={15} />
            Files are read in your browser. Only the ideas you select are saved.
          </p>
        </div>
      ) : (
        <div className="form">
          <p className="muted">
            Read {batch.userTurnCount} user{" "}
            {batch.userTurnCount === 1 ? "message" : "messages"} across{" "}
            {batch.chatCount}{" "}
            {batch.chatCount === 1 ? "conversation" : "conversations"}. Review
            and rename the entries you want to keep.
          </p>
          <div className="import-bar">
            <select
              aria-label="Candidate filter"
              value={reviewAll ? "all" : "suggested"}
              onChange={(e) => {
                setReviewAll(e.target.value === "all");
                setLimit(20);
              }}
            >
              <option value="suggested">
                Suggested ideas (
                {batch.candidates.filter((c) => c.suggested).length})
              </option>
              <option value="all">
                All excerpts ({batch.candidates.length})
              </option>
            </select>
            {selected.size > 0 && (
              <button
                className="text-button"
                onClick={() => setSelected(new Set())}
              >
                Clear selection
              </button>
            )}
          </div>
          <div className="candidates">
            {rows.slice(0, limit).map((c) => (
              <div
                className={
                  "candidate " + (selected.has(c.sourceKey) ? "checked" : "")
                }
                key={c.sourceKey}
              >
                <input
                  type="checkbox"
                  aria-label={"Select " + c.title}
                  checked={selected.has(c.sourceKey)}
                  disabled={existing.has(c.sourceKey) || !!busy}
                  onChange={() => toggle(c.sourceKey)}
                />
                <div>
                  <span className="meta">
                    {existing.has(c.sourceKey) ? "Already saved · " : ""}
                    {c.sourceType} · {c.sourceTitle}
                  </span>
                  <input
                    aria-label={"Title for " + c.title}
                    maxLength={140}
                    value={titles[c.sourceKey] ?? c.title}
                    onChange={(e) =>
                      setTitles((v) => ({
                        ...v,
                        [c.sourceKey]: e.target.value,
                      }))
                    }
                  />
                  <p>{c.description}</p>
                </div>
              </div>
            ))}
            {!rows.length && (
              <p className="empty-mini">
                No matching project ideas. Choose “All excerpts” to review other
                user messages.
              </p>
            )}
          </div>
          {rows.length > limit && (
            <button
              className="button light"
              onClick={() => setLimit((v) => v + 30)}
            >
              Show more excerpts
            </button>
          )}
          <div className="form-actions">
            <button
              className="button light"
              disabled={!!busy}
              onClick={() => {
                setBatch(null);
                setError("");
              }}
            >
              <FolderOpen size={16} /> Start over
            </button>
            <button
              className="button dark"
              disabled={!selected.size || !!busy}
              onClick={save}
            >
              <Check size={16} /> Save {selected.size}{" "}
              {selected.size === 1 ? "idea" : "ideas"}
            </button>
          </div>
        </div>
      )}
      {busy && <Busy>{busy}</Busy>}
      <Alert>{error}</Alert>
    </Modal>
  );
}
