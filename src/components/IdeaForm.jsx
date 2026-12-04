import React, { useState } from "react";
import { Save } from "lucide-react";
import { Alert, Modal } from "./Shared.jsx";
import { stages } from "../model.js";
import { api, storyLink } from "../client.js";

export default function IdeaForm({ idea, story, onClose, onSaved }) {
  const [text, setText] = useState("");
  const [title, setTitle] = useState(idea?.title || ""),
    [description, setDescription] = useState(idea?.description || ""),
    [stage, setStage] = useState(idea?.stage || "New");
  const [id] = useState(() => crypto.randomUUID()),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const ready = Boolean((idea ? title : text).trim());
  async function save(e) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    try {
      if (idea) {
        await api("/api/ideas/" + idea.id, {
          method: "PATCH",
          body: { title, description, stage, version: idea.version },
        });
      } else {
        await api("/api/ideas", {
          method: "POST",
          body: {
            id,
            text,
            sourceTitle: story?.title || "",
            sourceUrl: story ? storyLink(story.id) : "",
          },
        });
      }
      onSaved(idea?.id || id);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={
        idea ? "Edit idea" : story ? "Build on this story" : "Capture an idea"
      }
      onClose={() => !busy && onClose()}
    >
      <form className="form" onSubmit={save}>
        {story && (
          <div className="story-source">
            <span className="hn-logo small">Y</span>
            <div>
              <span className="eyebrow">INSPIRED BY SHOW HN</span>
              <a href={storyLink(story.id)} target="_blank" rel="noreferrer">
                {story.title}
              </a>
            </div>
          </div>
        )}
        {idea ? (
          <>
            <label>
              Idea title
              <input
                autoFocus
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              Project notes
              <textarea
                rows={5}
                maxLength={12000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <label>
              Stage
              <select value={stage} onChange={(e) => setStage(e.target.value)}>
                {stages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </>
        ) : (
          <label>
            Your idea
            <textarea
              autoFocus
              required
              rows={7}
              maxLength={12000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                story
                  ? "What would you build from this?"
                  : "What would you like to build?"
              }
              aria-describedby="capture-hint"
            />
            <small id="capture-hint" className="field-hint">
              Write freely, or put a title on the first line and your notes
              underneath.
            </small>
          </label>
        )}
        <Alert>{error}</Alert>
        <div className="form-actions">
          <button
            type="button"
            className="button light"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="button dark" disabled={busy || !ready}>
            <Save size={16} />
            {busy ? "Saving…" : "Save idea"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
