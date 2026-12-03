import React, { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  PanelsTopLeft,
  Sparkles,
  Radio,
  LockKeyhole,
  Check,
  X,
} from "lucide-react";
import { api } from "./client.js";
import { Brand, Footer, Alert } from "./components/Shared.jsx";
import { Workbench } from "./components/Workbench.jsx";
import { FeedPage } from "./components/Feed.jsx";
import { Studio, Detail } from "./components/Planning.jsx";
import IdeaForm from "./components/IdeaForm.jsx";
import ImportDialog from "./components/ImportDialog.jsx";
import "./styles.css";

function readRoute() {
  const [page = "workbench", id, mode] = location.hash.slice(1).split("/");
  return { page: page || "workbench", id, mode };
}
function App() {
  const [route, setRoute] = useState(readRoute),
    [ideas, setIdeas] = useState([]),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [claudeReady, setClaude] = useState(false);
  const [modal, setModal] = useState(null),
    [toast, setToast] = useState(""),
    [revision, setRevision] = useState(0);
  const timer = useRef(),
    sequence = useRef(0);
  const notify = useCallback((message) => {
    clearTimeout(timer.current);
    setToast(message);
    timer.current = setTimeout(() => setToast(""), 3600);
  }, []);
  const reload = useCallback(async () => {
    const seq = ++sequence.current;
    setBusy(true);
    try {
      const r = await api("/api/workspace");
      if (seq !== sequence.current) return;
      setIdeas(r.ideas);
      setClaude(r.claudeReady);
      setError("");
    } catch (e) {
      if (seq === sequence.current) setError(e.message);
    } finally {
      if (seq === sequence.current) setBusy(false);
    }
  }, []);
  useEffect(() => {
    reload();
    function change() {
      setRoute(readRoute());
      setModal(null);
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", change);
    return () => {
      window.removeEventListener("hashchange", change);
      clearTimeout(timer.current);
    };
  }, [reload]);
  const active = route.page === "idea" ? "workbench" : route.page;
  useEffect(() => {
    document.title =
      {
        workbench: "Idea workbench",
        studio: "Plan studio",
        "show-hn": "Show HN",
        idea: "Project idea",
      }[route.page] + " · Sparkfile";
  }, [route.page]);
  const newIdea = () => setModal({ type: "idea" });
  function changed() {
    setRevision((v) => v + 1);
    reload();
  }
  return (
    <>
      <a
        href="#content"
        className="skip"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("content").focus();
        }}
      >
        Skip to content
      </a>
      <header className="topbar">
        <div className="top-inner">
          <a
            className="brand-link"
            href="#workbench"
            aria-label="Sparkfile workbench"
          >
            <Brand />
          </a>
          <nav aria-label="Main navigation">
            {[
              ["workbench", "Workbench", PanelsTopLeft],
              ["studio", "Plan studio", Sparkles],
              ["show-hn", "Show HN", Radio],
            ].map(([key, title, Icon]) => (
              <a
                key={key}
                className={active === key ? "active" : ""}
                aria-current={active === key ? "page" : undefined}
                href={"#" + key}
              >
                <Icon size={16} />
                {title}
              </a>
            ))}
          </nav>
          <span className="private-label">
            <LockKeyhole size={14} /> Private workspace
          </span>
        </div>
      </header>
      <main id="content" tabIndex="-1" className="container">
        {route.page === "show-hn" ? (
          <FeedPage onSave={(story) => setModal({ type: "idea", story })} />
        ) : route.page === "studio" ? (
          <>
            {error && <Alert>{error}</Alert>}
            <Studio
              key={route.id || ideas[0]?.id || "empty"}
              id={route.id || ideas[0]?.id}
              initialMode={route.mode}
              ideas={ideas}
              claudeReady={claudeReady}
              onMutated={changed}
              onNew={newIdea}
              onToast={notify}
            />
          </>
        ) : route.page === "idea" && route.id ? (
          <Detail
            key={route.id}
            id={route.id}
            revision={revision}
            onEdit={(idea) => setModal({ type: "idea", idea })}
          />
        ) : (
          <Workbench
            ideas={ideas}
            busy={busy}
            error={error}
            reload={reload}
            onNew={newIdea}
            onImport={() => setModal({ type: "import" })}
          />
        )}
        <Footer />
      </main>
      {modal?.type === "idea" && (
        <IdeaForm
          idea={modal.idea}
          story={modal.story}
          onClose={() => setModal(null)}
          onSaved={(id) => {
            setModal(null);
            changed();
            location.hash = "idea/" + id;
            notify("Idea saved.");
          }}
        />
      )}
      {modal?.type === "import" && (
        <ImportDialog
          ideas={ideas}
          onClose={() => setModal(null)}
          onComplete={(count) => {
            setModal(null);
            changed();
            location.hash = "workbench";
            notify(
              count
                ? count +
                    " " +
                    (count === 1 ? "idea" : "ideas") +
                    " added to your library."
                : "These ideas are already in your library.",
            );
          }}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
