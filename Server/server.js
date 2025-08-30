// Server/server.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import Groq from "groq-sdk";

dotenv.config();

const app = express();
app.use(express.json());

// Allow Vite dev server
app.use(
  cors({
    origin: "http://localhost:5173",
  })
);

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// --- Session memory (in-memory, per sessionId) ---
const sessions = new Map();
const SYSTEM_PROMPT =
  "You are a friendly English conversation tutor. Keep replies short, clear, and encouraging. Gently correct grammar and give a quick example when helpful.";

// Get/create session
function getSession(sessionId) {
  let s = sessions.get(sessionId);
  if (!s) {
    s = {
      messages: [{ role: "system", content: SYSTEM_PROMPT }],
      updatedAt: Date.now(),
    };
    sessions.set(sessionId, s);
  }
  s.updatedAt = Date.now();
  return s;
}

// Clean old sessions (24h)
setInterval(() => {
  const now = Date.now();
  for (const [id, s] of sessions.entries()) {
    if (now - s.updatedAt > 24 * 60 * 60 * 1000) sessions.delete(id);
  }
}, 60 * 60 * 1000);

// ---- Chat endpoint ----
app.post("/api/chat", async (req, res) => {
  try {
    const { message, sessionId } = req.body || {};
    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "message_required" });
    }
    const id =
      sessionId ||
      Math.random().toString(36).slice(2) + Date.now().toString(36);

    const session = getSession(id);
    session.messages.push({ role: "user", content: message });

    const completion = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: session.messages,
      temperature: 0.7,
      max_tokens: 512,
    });

    const reply =
      completion?.choices?.[0]?.message?.content?.trim() ||
      "Sorry, I couldn't generate a response.";

    session.messages.push({ role: "assistant", content: reply });

    return res.json({ reply, sessionId: id });
  } catch (err) {
    console.error("Groq error:", err?.response?.data || err);
    return res.status(500).json({
      error: "groq_error",
      detail: err?.response?.data || err?.message || String(err),
    });
  }
});

// ---- History endpoint ----
app.get("/api/history/:sessionId", (req, res) => {
  const { sessionId } = req.params;
  if (!sessionId || !sessions.has(sessionId)) {
    return res.json({ history: [] });
  }

  const session = sessions.get(sessionId);

  // filter out system prompt for frontend display
  const history = session.messages.filter((m) => m.role !== "system");

  res.json({ history });
});

// ---- Reset endpoint ----
app.post("/api/reset", (req, res) => {
  const { sessionId } = req.body || {};
  if (sessionId && sessions.has(sessionId)) sessions.delete(sessionId);
  res.json({ ok: true });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () =>
  console.log(`✅ Server running on http://localhost:${PORT}`)
);
