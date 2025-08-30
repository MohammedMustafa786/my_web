// src/components/History.jsx
import React, { useEffect, useMemo, useState } from "react";

function loadThreads() {
  try {
    return JSON.parse(localStorage.getItem("chat_threads") || "{}");
  } catch {
    return {};
  }
}
function saveThreads(threads) {
  localStorage.setItem("chat_threads", JSON.stringify(threads));
}

export default function History({ onOpenThread }) {
  const [threads, setThreads] = useState(loadThreads);

  // Keep view fresh if other tabs change localStorage
  useEffect(() => {
    const onStorage = () => setThreads(loadThreads());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const items = useMemo(
    () => Object.values(threads).sort((a, b) => (b?.updatedAt || 0) - (a?.updatedAt || 0)),
    [threads]
  );

  const openThread = (id) => {
    const t = threads[id];
    if (!t) return;

    // If parent passed a handler, call it (preferred: switches to Chat tab)
    if (typeof onOpenThread === "function") {
      onOpenThread(t);
      return;
    }

    // Otherwise fallback: set localStorage and reload page so Chatbot picks it up
    localStorage.setItem("chat_session_id", id);
    localStorage.setItem("chat_messages", JSON.stringify(t.messages || []));
    window.location.href = "/"; // or location.reload()
  };

  const deleteThread = (id) => {
    const copy = { ...threads };
    delete copy[id];
    setThreads(copy);
    saveThreads(copy);
  };

  const clearAll = () => {
    setThreads({});
    saveThreads({});
  };

  const dt = (ms) => (ms ? new Date(ms).toLocaleString() : "");

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 12, color: "#fff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 style={{ margin: 0 }}>🗂 Chat History</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={clearAll}
            style={{ padding: "6px 10px", borderRadius: 6, cursor: "pointer" }}
            title="Delete all saved chats"
          >
            Clear all
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <p style={{ opacity: 0.8, marginTop: 12 }}>No saved conversations yet.</p>
      ) : (
        <div style={{ marginTop: 12, display: "grid", gap: 12 }}>
          {items.map((t) => (
            <div
              key={t.id}
              style={{
                border: "1px solid #333",
                borderRadius: 10,
                padding: 12,
                background: "#0f0f0f",
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                alignItems: "flex-start",
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>{t.title || "Untitled chat"}</div>
                <div style={{ fontSize: 12, opacity: 0.8 }}>
                  Messages: {t.messages?.length ?? 0} • Updated: {dt(t.updatedAt)}
                </div>

                {/* preview of last 1-2 messages */}
                {t.messages?.length ? (
                  <div style={{ marginTop: 10, fontSize: 14, color: "#ddd" }}>
                    <strong>Preview:</strong>
                    <div style={{ marginTop: 6 }}>
                      {t.messages.slice(-2).map((m, i) => (
                        <div key={i} style={{ opacity: 0.9 }}>
                          <em style={{ color: m.role === "user" ? "#7db3ff" : "#9dffa1" }}>
                            {m.role === "user" ? "You:" : "Bot:"}
                          </em>{" "}
                          {m.content}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <button
                  onClick={() => openThread(t.id)}
                  style={{ padding: "6px 10px", borderRadius: 6, cursor: "pointer" }}
                >
                  Open
                </button>
                <button
                  onClick={() => deleteThread(t.id)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 6,
                    cursor: "pointer",
                    background: "#3b0b0b",
                    color: "#fff",
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


