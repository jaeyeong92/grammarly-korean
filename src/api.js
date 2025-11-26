// src/api.js
export async function callLLM(prompt) {
  const res = await fetch("http://localhost:4000/proxy/llm", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt }),
  });

  return await res.json();
}
