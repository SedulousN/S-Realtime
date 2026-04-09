const API_KEY = import.meta.env.VITE_SARVAM_API_KEY;

function normalizeMimeType(mimeType) {
  if (!mimeType) return "audio/webm";
  return mimeType.split(";")[0].trim().toLowerCase();
}

function fileExtensionFromMime(mimeType) {
  const cleanType = normalizeMimeType(mimeType);
  if (cleanType.includes("wav")) return "wav";
  if (cleanType.includes("ogg")) return "ogg";
  if (cleanType.includes("mp4") || cleanType.includes("m4a")) return "m4a";
  if (cleanType.includes("mpeg") || cleanType.includes("mp3")) return "mp3";
  return "webm";
}

export async function transcribeAudio(audioBlob) {
  const normalizedType = normalizeMimeType(audioBlob?.type);
  const normalizedBlob = new Blob([audioBlob], { type: normalizedType });
  const formData = new FormData();
  const ext = fileExtensionFromMime(normalizedType);
  formData.append("file", normalizedBlob, `recording.${ext}`);

  const res = await fetch("https://api.sarvam.ai/speech-to-text", {
    method: "POST",
    headers: {
      "api-subscription-key": API_KEY,
    },
    body: formData,
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Transcription request failed (${res.status}): ${body || "No response body"}`);
  }

  const data = await res.json();
  if (!data?.transcript) {
    throw new Error("Transcription API did not return transcript text.");
  }
  return data.transcript;
}

export async function chatWithSarvam(messages) {
  const prompt = `You are a helpful and precise assistant for answering questions. Answer concisely in 3-4 sentences when possible. If you don't know the answer, say you don't know.`;

  const payload = {
    model: "sarvam-m",
    messages: [{ role: "system", content: prompt }, ...(messages || [])],
  };

  const res = await fetch("https://api.sarvam.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Chat request failed (${res.status}): ${body || "No response body"}`);
  }

  const data = await res.json();
  return data.choices[0].message.content;
}

export async function generateTTS(text) {
  const payload = {
    text: text.slice(0, 4000),
    target_language_code: "hi-IN",
    speaker: "shubh",
    model: "bulbul:v3",
    pace: 1.1,
    speech_sample_rate: 22050,
    output_audio_codec: "mp3",
  };

  const res = await fetch("https://api.sarvam.ai/text-to-speech/stream", {
    method: "POST",
    headers: {
      "api-subscription-key": API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`TTS request failed (${res.status}): ${body || "No response body"}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  return new Blob([arrayBuffer], { type: "audio/mp3" });
}