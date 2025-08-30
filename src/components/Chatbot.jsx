// src/components/Chatbot.jsx
import { useEffect, useRef, useState } from "react";

const API_URL = "http://localhost:5000/api/chat";
const RESET_URL = "http://localhost:5000/api/reset";

const makeId = () =>
  (crypto?.randomUUID?.() || Math.random().toString(36).slice(2)) +
  Date.now().toString(36);

// --- Local history helpers ---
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
function upsertThread(sessionId, messages) {
  if (!sessionId || !messages?.length) return;
  const threads = loadThreads();
  const now = Date.now();
  const firstUserMsg = messages.find((m) => m.role === "user")?.content || "New chat";
  threads[sessionId] = {
    id: sessionId,
    title: firstUserMsg.slice(0, 60),
    createdAt: threads[sessionId]?.createdAt || now,
    updatedAt: now,
    messages,
  };
  saveThreads(threads);
}

export default function Chatbot() {
  const [sessionId, setSessionId] = useState(() => {
    return localStorage.getItem("chat_session_id") || makeId();
  });
  const [messages, setMessages] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("chat_messages") || "[]");
    } catch {
      return [];
    }
  });

  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [listening, setListening] = useState(false);

  const boxRef = useRef(null);
  const recognitionRef = useRef(null);

  // --- Persist sessionId
  useEffect(() => {
    localStorage.setItem("chat_session_id", sessionId);
  }, [sessionId]);

  // --- Persist messages + threads
  useEffect(() => {
    localStorage.setItem("chat_messages", JSON.stringify(messages));
    upsertThread(sessionId, messages);
  }, [messages, sessionId]);

  // --- Auto-scroll
  useEffect(() => {
    boxRef.current?.scrollTo({
      top: boxRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isTyping]);

  // --- Speech Recognition setup
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recog = new SpeechRecognition();
    recog.continuous = false;
    recog.lang = "en-US";
    recog.interimResults = false;

    recog.onresult = (event) => {
      const text = event.results[0][0].transcript;
      setInput(text);
      sendMessage(text); // auto-send
    };
    recog.onend = () => setListening(false);

    recognitionRef.current = recog;
  }, []);

  const startListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.start();
      setListening(true);
    }
  };

  // --- Text-to-Speech
  const speak = (text) => {
    if (!("speechSynthesis" in window)) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-US";
    window.speechSynthesis.speak(utter);
  };

  // --- Send a message
  const sendMessage = async (msg) => {
    const text = (msg ?? input).trim();
    if (!text || isTyping) return;

    const next = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setIsTyping(true);

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, sessionId }),
      });

      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        throw new Error(detail?.detail || res.statusText);
      }

      const data = await res.json();
      if (data?.sessionId && data.sessionId !== sessionId) {
        setSessionId(data.sessionId);
      }

      const botReply = data?.reply || "Sorry, I couldn’t respond.";
      setMessages((m) => [...m, { role: "assistant", content: botReply }]);
      speak(botReply);
    } catch (err) {
      console.error("Send error:", err);
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: "⚠️ Error talking to server. Please try again.",
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // --- Reset session
  const resetChat = async () => {
    const oldId = sessionId;
    const newId = makeId();

    setMessages([]);
    setSessionId(newId);
    localStorage.setItem("chat_session_id", newId);
    localStorage.removeItem("chat_messages");

    try {
      await fetch(RESET_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: oldId }),
      });
    } catch {
      /* ignore */
    }
  };

  return (
    <div style={{ maxWidth: 700, margin: "0 auto", padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>💬 Groq Chatbot</h2>
        <button onClick={resetChat} title="Start a new conversation">
          Reset
        </button>
      </div>

      <div
        ref={boxRef}
        style={{
          marginTop: 12,
          border: "1px solid #444",
          borderRadius: 8,
          height: 420,
          padding: 12,
          overflowY: "auto",
          background: "#111",
        }}
      >
        {messages.length === 0 && (
          <div style={{ opacity: 0.7 }}>Say hi to start the chat…</div>
        )}

        {messages.map((m, i) => (
          <div key={i} style={{ marginBottom: 10, lineHeight: 1.5 }}>
            <strong style={{ color: m.role === "user" ? "#7db3ff" : "#9dffa1" }}>
              {m.role === "user" ? "You" : "Bot"}:
            </strong>{" "}
            <span style={{ whiteSpace: "pre-wrap" }}>{m.content}</span>
          </div>
        ))}

        {isTyping && (
          <div style={{ color: "#9dffa1", opacity: 0.9 }}>
            <strong>Bot:</strong> typing…
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Type a message…"
          style={{ flex: 1, padding: "10px 12px", borderRadius: 6 }}
        />
        <button onClick={() => sendMessage()} disabled={isTyping}>
          Send
        </button>
        <button onClick={startListening} disabled={listening}>
          {listening ? "🎙 Listening…" : "🎤 Speak"}
        </button>
      </div>
    </div>
  );
}
