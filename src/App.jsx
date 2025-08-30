// src/App.jsx
import { useState } from "react";
import Chatbot from "./components/Chatbot";
import History from "./components/History";

export default function App() {
  const [activeTab, setActiveTab] = useState("chat");

  // Called by History when user chooses "Open" on a saved thread.
  const openThread = (thread) => {
    if (!thread || !thread.id) return;

    // Put chosen thread into localStorage (what Chatbot reads on mount)
    localStorage.setItem("chat_session_id", thread.id);
    localStorage.setItem("chat_messages", JSON.stringify(thread.messages || []));

    // Switch to Chat tab — Chatbot will mount and pick up the messages
    setActiveTab("chat");
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0b0b0b", color: "#fff", padding: 18 }}>
      {/* Simple tab navigation */}
      <div style={{ display: "flex", gap: 12, marginBottom: 18 }}>
        <button
          onClick={() => setActiveTab("chat")}
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            border: "none",
            background: activeTab === "chat" ? "#6b46c1" : "#222",
            color: "#fff",
            cursor: "pointer",
          }}
        >
          💬 Chat
        </button>

        <button
          onClick={() => setActiveTab("history")}
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            border: "none",
            background: activeTab === "history" ? "#b7791f" : "#222",
            color: "#fff",
            cursor: "pointer",
          }}
        >
          📜 History
        </button>
      </div>

      {/* Content */}
      {activeTab === "chat" ? (
        <Chatbot />
      ) : (
        <History onOpenThread={openThread} />
      )}
    </div>
  );
}

