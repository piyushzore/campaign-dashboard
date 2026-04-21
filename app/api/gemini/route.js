// Direct REST API — bypasses SDK's hardcoded v1beta endpoint issues
const GEMINI_ENDPOINTS = [
  // v1beta endpoints (new models)
  {
    url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
    label: "gemini-2.0-flash",
  },
  {
    url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent",
    label: "gemini-2.0-flash-lite",
  },
  // v1 endpoints (stable models)
  {
    url: "https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent",
    label: "gemini-1.5-flash (v1)",
  },
  {
    url: "https://generativelanguage.googleapis.com/v1/models/gemini-1.5-pro:generateContent",
    label: "gemini-1.5-pro (v1)",
  },
  {
    url: "https://generativelanguage.googleapis.com/v1/models/gemini-pro:generateContent",
    label: "gemini-pro (v1)",
  },
];

async function callGemini(apiKey, prompt) {
  let lastError = "All models failed";

  for (const endpoint of GEMINI_ENDPOINTS) {
    try {
      const res = await fetch(`${endpoint.url}?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 1024, temperature: 0.7 },
        }),
      });

      const data = await res.json();

      // Hard stop on auth errors — no point trying more models
      if (res.status === 400 && data.error?.message?.includes("API_KEY_INVALID")) {
        throw new Error("INVALID_KEY:" + data.error.message);
      }
      if (res.status === 403) {
        throw new Error("PERMISSION_DENIED:" + (data.error?.message || "Permission denied"));
      }

      // Success
      if (res.ok) {
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          console.log(`✓ Gemini responded via ${endpoint.label}`);
          return text;
        }
      }

      // Rate limited or not found — try next
      console.warn(`✗ ${endpoint.label} → ${res.status}: ${data.error?.message?.slice(0, 80) || "unknown"}`);
      lastError = data.error?.message || lastError;
    } catch (err) {
      // Auth errors bubble up immediately
      if (err.message.startsWith("INVALID_KEY:") || err.message.startsWith("PERMISSION_DENIED:")) {
        throw err;
      }
      console.warn(`✗ ${endpoint.label} → fetch error: ${err.message?.slice(0, 80)}`);
      lastError = err.message;
    }
  }

  throw new Error("RATE_LIMIT:" + lastError);
}

export async function POST(request) {
  try {
    const { prompt } = await request.json();
    if (!prompt) {
      return Response.json({ error: "Prompt is required" }, { status: 400 });
    }

    // Server env var takes priority; user-supplied key is fallback
    const userKey = request.headers.get("x-user-gemini-key");
    const apiKey = process.env.GEMINI_API_KEY || userKey;

    if (!apiKey) {
      return Response.json(
        { error: "No Gemini API key configured. Add GEMINI_API_KEY to Vercel env vars, or use '🔑 Set API Key' in the dashboard." },
        { status: 500 }
      );
    }

    const text = await callGemini(apiKey, prompt);
    return Response.json({ text });

  } catch (err) {
    const msg = err?.message || "";
    let error;

    if (msg.startsWith("INVALID_KEY:")) {
      error = "Invalid Gemini API key. Verify it at aistudio.google.com/app/apikey";
    } else if (msg.startsWith("PERMISSION_DENIED:")) {
      error = "API key lacks Gemini access. Enable the Generative Language API at console.cloud.google.com";
    } else if (msg.startsWith("RATE_LIMIT:") || msg.includes("429") || msg.includes("quota")) {
      error = "All Gemini models are temporarily rate-limited (free tier: 15 req/min). Please wait 1 minute and try again.";
    } else {
      error = "Gemini API error. Please try again.";
    }

    console.error("Final error:", msg.slice(0, 200));
    return Response.json({ error }, { status: 500 });
  }
}
