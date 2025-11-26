// src/api.js
export async function callLLM(prompt) {
  // const res = await fetch("http://localhost:4000/proxy/llm", {
  const res = await fetch("https://grammarly-korean.onrender.com/proxy/llm", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt }),
  });

  return await res.json();
}
