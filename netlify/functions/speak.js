const TTS_MODEL = "gemini-3.8-flash-tts";

export default async (request) => {
  try {
    if (request.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405 });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new Error("Gemini API key missing");
    }

    const body = await request.json();
    const text = String(body.text || "").trim();

    if (!text) {
      return Response.json(
        { error: "Text khali hai" },
        { status: 400 }
      );
    }

    let response;
    for (const model of [TTS_MODEL, "gemini-3.8-flash-lite-tts"]) {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [{ text }]
          }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                voice: "Kore"
              }
            }
          }
        })
      }
    );
      if (response.status !== 429) break;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || "Gemini API error");
    }

    const parts = data.candidates?.[0]?.content?.parts || [];
    const audio = parts.find(part => part.inlineData)?.inlineData;

    if (!audio) {
      throw new Error("Awaz nahi ban saki");
    }

    return new Response(
      Buffer.from(audio.data, "base64"),
      {
        headers: {
          "Content-Type": audio.mimeType || "audio/wav"
        }
      }
    );

  } catch (error) {
    console.error(error);

    return Response.json(
      { error: error.message || "Server error" },
      { status: 500 }
    );
  }
};