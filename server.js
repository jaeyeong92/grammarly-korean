// server.js (Node 백엔드 프록시)
require("dotenv").config();
console.log("HF_TOKEN =", process.env.HF_TOKEN);

const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const HF_API_URL = "https://router.huggingface.co/v1/chat/completions";
const HF_TOKEN = process.env.HF_TOKEN;

if (!HF_TOKEN) {
  console.warn("⚠ HF_TOKEN이 .env에 설정되지 않았습니다.");
}

// LLM 프록시: 감정/요약/번역/교정 등 공통
app.post("/proxy/llm", async (req, res) => {
  try {
    const prompt = req.body.prompt;

    const response = await fetch(HF_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${HF_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "MLP-KTLim/llama-3-Korean-Bllossom-8B:featherless-ai",
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
      }),
    });

    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error("LLM proxy error:", err);
    res.status(500).json({ error: err.message });
  }
});

const PORT = 4000;
app.listen(PORT, () => {
  console.log(`Proxy server running on http://localhost:${PORT}`);
});
