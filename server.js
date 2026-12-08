
import "dotenv/config";
import express from "express";
import { GoogleGenAI } from "@google/genai";

const app = express();
const PORT = process.env.PORT || 3000;
const apiKey = process.env.GEMINI_API_KEY;

app.use(express.json({ limit: "15mb" }));
app.use(express.static("public"));

app.get("/", (_req, res) => {
  res.redirect("/index.html");
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, configured: Boolean(apiKey) });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!apiKey) {
      return res.status(500).json({
        error: "GEMINI_API_KEY is not configured."
      });
    }

    const messages = Array.isArray(req.body.messages)
      ? req.body.messages
      : [];

    // Send only the latest 10 messages to reduce request size.
    const recentMessages = messages.slice(-10);
    const contents = [];

    for (const message of recentMessages) {
      const role = message.role === "assistant" ? "model" : "user";
      const parts = [];

      if (message.content) {
        parts.push({
          text: String(message.content).slice(0, 4000)
        });
      }

      if (Array.isArray(message.images)) {
        for (const image of message.images.slice(0, 4)) {
          if (
            image &&
            typeof image.data === "string" &&
            typeof image.mimeType === "string" &&
            image.mimeType.startsWith("image/")
          ) {
            parts.push({
              inlineData: {
                mimeType: image.mimeType,
                data: image.data
              }
            });
          }
        }
      }

      if (parts.length > 0) {
        contents.push({ role, parts });
      }
    }

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents,
      config: {
        maxOutputTokens: 512,
        systemInstruction:
          "You are ASTRA BOT, a helpful and friendly AI assistant. " +
          "Understand uploaded images when provided. " +
          "Explain things in simple language. " +
          "Give direct, clear and concise answers. " +
          "Avoid unnecessary lengthy explanations."
      }
    });

    const reply = response.text;

    if (!reply) {
      throw new Error("The AI model returned an empty response.");
    }

    res.json({ reply });

  } catch (error) {
    console.error("AI request failed:", error);

    res.status(500).json({
      error: error.message || "AI request failed."
    });
  }
});

// Local server
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`ASTRA BOT is running at http://localhost:${PORT}`);
  });
}

export default app;
