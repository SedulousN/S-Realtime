import { useEffect, useRef, useState } from "react";
import ChatBubble from "./components/ChatBubble";
import ChatInput from "./components/ChatInput";
import AudioPlayer from "./components/AudioPlayer";
import { transcribeAudio, chatWithSarvam, generateTTS } from "./api";
import "./App.css";

function sanitizeAssistantText(text) {
  if (!text) return "";

  let clean = text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<thinking>[\s\S]*?<\/thinking>/gi, "")
    .replace(/```(?:think|thinking|reasoning)[\s\S]*?```/gi, "")
    .trim();

  const finalMatch = clean.match(/(?:^|\n)\s*(?:final answer|response)\s*:\s*([\s\S]+)/i);
  if (finalMatch?.[1]) {
    clean = finalMatch[1].trim();
  }

  return clean;
}

function chunkTextForTTS(text, maxChunkLength = 120) {
  const normalized = text?.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const sentences = normalized.match(/[^.!?]+[.!?]*/g) || [normalized];
  const chunks = [];
  let buffer = "";

  for (const sentence of sentences) {
    const next = sentence.trim();
    if (!next) continue;

    if ((buffer + " " + next).trim().length <= maxChunkLength) {
      buffer = (buffer + " " + next).trim();
      continue;
    }

    if (buffer) chunks.push(buffer);
    buffer = next;
  }

  if (buffer) chunks.push(buffer);
  return chunks;
}

function App() {
  const [messages, setMessages] = useState([
    {
      id: 1,
      role: "assistant",
      content: "Hi, press Start Recording and I will reply with a transcript and voice response.",
      createdAt: Date.now(),
    },
  ]);
  const [audioChunks, setAudioChunks] = useState([]);
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const transcriptRef = useRef(null);
  const ttsRunRef = useRef(0);

  useEffect(() => {
    if (!transcriptRef.current) return;
    transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
  }, [messages]);

  const streamTTS = async (segments, runId) => {
    setIsSynthesizing(true);

    try {
      for (const segment of segments) {
        if (runId !== ttsRunRef.current) return;
        const ttsBlob = await generateTTS(segment);
        if (runId !== ttsRunRef.current) return;
        if (ttsBlob) {
          setAudioChunks((prev) => [...prev, ttsBlob]);
        }
      }
    } catch (err) {
      if (runId === ttsRunRef.current) {
        setError(err.message || "Unable to generate voice response.");
      }
    } finally {
      if (runId === ttsRunRef.current) {
        setIsSynthesizing(false);
      }
    }
  };

  const handleSend = async (audioBlob) => {
    setError("");
    setIsBusy(true);
    setIsSynthesizing(false);
    ttsRunRef.current += 1;
    const currentRunId = ttsRunRef.current;
    setAudioChunks([]);

    try {
      const userText = await transcribeAudio(audioBlob);
      if (!userText?.trim()) {
        throw new Error("No transcript was produced. Try speaking louder or recording a bit longer.");
      }

      const userMessage = {
        id: Date.now(),
        role: "user",
        content: userText.trim(),
        createdAt: Date.now(),
      };

      const chatHistory = [...messages, userMessage]
        .filter((msg) => msg.role === "user" || msg.role === "assistant")
        .map((msg) => ({ role: msg.role, content: msg.content }));

      while (chatHistory.length && chatHistory[0].role !== "user") {
        chatHistory.shift();
      }

      if (!chatHistory.length) {
        chatHistory.push({ role: "user", content: userText.trim() });
      }

      setMessages((prev) => [...prev, userMessage]);

      const rawReply = await chatWithSarvam(chatHistory);
      const reply = sanitizeAssistantText(rawReply);

      if (!reply) {
        throw new Error("Assistant returned an empty response.");
      }

      const assistantMessage = {
        id: Date.now() + 1,
        role: "assistant",
        content: reply,
        createdAt: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMessage]);

      const segments = chunkTextForTTS(reply);
      if (segments.length) {
        void streamTTS(segments, currentRunId);
      }
    } catch (err) {
      setError(err.message || "Something went wrong while processing your recording.");
      setIsSynthesizing(false);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <p className="eyebrow">Live Voice Assistant</p>
        <h1>Modern Voice Chat with Transcript</h1>
        <p className="subtitle">Record, transcribe, and hear responses in one continuous conversation flow.</p>
      </header>

      <main className="voice-card">
        <section className="transcript-panel" aria-label="Transcript panel">
          <div className="panel-header">
            <h2>Transcript</h2>
            <span className={isBusy || isSynthesizing ? "status-pill status-pill-live" : "status-pill"}>
              {isBusy ? "Processing" : isSynthesizing ? "Speaking" : "Ready"}
            </span>
          </div>

          <div className="transcript-stream" ref={transcriptRef}>
            {messages.map((msg) => (
              <ChatBubble
                key={msg.id}
                message={msg.content}
                isUser={msg.role === "user"}
                timestamp={msg.createdAt}
              />
            ))}
          </div>

          {error ? <p className="error-banner">{error}</p> : null}
        </section>

        <section className="controls-panel" aria-label="Recording and playback controls">
          <AudioPlayer audioChunks={audioChunks} />
          <ChatInput onSend={handleSend} disabled={isBusy} />
          <p className="helper-text">
            {isBusy
              ? "Working on your latest recording..."
              : isSynthesizing
                ? "Playing voice chunks as they are generated..."
              : "Tip: wait a full second after speaking before stopping the recording."}
          </p>
        </section>
      </main>
    </div>
  );
}

export default App;