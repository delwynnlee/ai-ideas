import React, { useEffect, useId, useRef } from "react";
import {
  Asterisk,
  Circle,
  CircleDashed,
  Hammer,
  Pause,
  X,
  LoaderCircle,
  MessageSquareText,
  BookOpen,
  Github,
} from "lucide-react";

export function Brand({ compact = false }) {
  return (
    <span className={"brand" + (compact ? " compact" : "")}>
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      {!compact && "Sparkfile"}
    </span>
  );
}
export function Stage({ value }) {
  const Icon =
    {
      New: Circle,
      Exploring: CircleDashed,
      Building: Hammer,
      "On hold": Pause,
    }[value] || Circle;
  return (
    <span className={"stage stage-" + value.toLowerCase().replace(" ", "-")}>
      <Icon size={13} />
      {value}
    </span>
  );
}
export function Source({ idea }) {
  const Icon =
    idea.sourceType === "Project brief"
      ? BookOpen
      : idea.sourceType === "Show HN"
        ? null
        : idea.sourceType === "Notebook"
          ? BookOpen
          : MessageSquareText;
  return (
    <span className="source">
      {Icon ? <Icon size={14} /> : <b className="mini-y">Y</b>}
      {idea.sourceType === "Project brief"
        ? "This conversation"
        : idea.sourceType}
    </span>
  );
}
export function NoteArt({ type = "Notebook" }) {
  return (
    <div
      aria-hidden="true"
      className={
        "note-art " +
        (type === "Show HN" ? "peach" : type === "Claude" ? "mint" : "")
      }
    >
      <div className="paper back" />
      <div className="paper front">
        <i className="paper-holes" />
        <Asterisk className="note-star" size={30} />
        <i className="paper-line" />
        <i className="paper-line shorter" />
      </div>
    </div>
  );
}
export function Modal({ title, kicker, children, onClose, wide = false }) {
  const ref = useRef(null),
    id = useId();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
      d.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={"dialog " + (wide ? "wide" : "")}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const box = ref.current.getBoundingClientRect();
          if (
            e.clientX < box.left ||
            e.clientX > box.right ||
            e.clientY < box.top ||
            e.clientY > box.bottom
          )
            onClose();
        }
      }}
    >
      <div className="dialog-heading">
        <div>
          {kicker && <span className="eyebrow">{kicker}</span>}
          <h2 id={id}>{title}</h2>
        </div>
        <button
          className="icon-button"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Busy({ children = "Loading…" }) {
  return (
    <div className="busy" role="status">
      <LoaderCircle className="spin" size={17} />
      {children}
    </div>
  );
}
export function Alert({ children }) {
  return children ? (
    <div className="alert" role="alert">
      {children}
    </div>
  ) : null;
}
export function Footer() {
  return (
    <footer>
      <span>
        <Brand compact /> Sparkfile
      </span>
      <a
        href="https://github.com/delwynnlee/ai-ideas"
        target="_blank"
        rel="noreferrer"
      >
        <Github size={15} /> Source code
      </a>
    </footer>
  );
}
