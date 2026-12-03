import React, { useState } from "react";
import { Save } from "lucide-react";
import { Modal, Alert } from "./Shared.jsx";
import { stages } from "../model.js";
import { api, storyLink } from "../client.js";

export default function IdeaForm({ idea, story, onClose, onSaved }) {
  const [title, setTitle] = useState(idea?.title || ""),
    [description, setDescription] = useState(idea?.description || ""),
    [stage, setStage] = useState(idea?.stage || "New");
  const [id] = useState(() => crypto.randomUUID()),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function save(e) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const values = {
        title: title.trim(),
        description: description.trim(),
        stage,
      };
      if (idea)
        await api("/api/ideas/" + idea.id, {
          method: "PATCH",
          body: { ...values, version: idea.version },
        });
      else
        await api("/api/ideas", {
          method: "POST",
          body: {
            ideas: [
              {
                ...values,
                id,
                sourceType: story ? "Show HN" : "Notebook",
                sourceTitle: story?.title || "",
                sourceUrl: story ? storyLink(story.id) : "",
              },
            ],
          },
        });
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
        <label>
          Idea title
          <input
            autoFocus
            required
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              story ? "What would you build?" : "Give your idea a name"
            }
          />
        </label>
        <label>
          Project notes
          <textarea
            rows={5}
            maxLength={12000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Who is it for, and what would it help them do?"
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
          <button className="button dark" disabled={busy || !title.trim()}>
            <Save size={16} />
            {busy ? "Saving…" : "Save idea"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
