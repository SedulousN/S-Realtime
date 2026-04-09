import { useEffect, useRef, useState } from "react";

const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
];

export default function ChatInput({ onSend, disabled }) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [recorderError, setRecorderError] = useState("");
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const mimeTypeRef = useRef("audio/webm");
  const timerRef = useRef(null);

  const resetTimer = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setSeconds(0);
  };

  const cleanupStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    recorder.stop();
  };

  const startRecording = async () => {
    if (disabled || recording) return;
    setRecorderError("");

    if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === "undefined") {
      setRecorderError("Your browser does not support microphone recording.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const supportedMime = MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      mimeTypeRef.current = recorder.mimeType || supportedMime || "audio/webm";
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, { type: mimeTypeRef.current });
        mediaRecorderRef.current = null;
        cleanupStream();
        resetTimer();
        setRecording(false);

        if (blob.size < 1024) {
          setRecorderError("Recording was too short. Try again and speak for at least 1-2 seconds.");
          return;
        }

        try {
          await onSend(blob);
        } catch (err) {
          setRecorderError(err.message || "Unable to process this recording.");
        }
      };

      recorder.start(250);
      mediaRecorderRef.current = recorder;
      setRecording(true);
      timerRef.current = window.setInterval(() => setSeconds((prev) => prev + 1), 1000);
    } catch (err) {
      cleanupStream();
      resetTimer();
      setRecording(false);
      setRecorderError(err.message || "Microphone access failed. Please allow microphone permissions.");
    }
  };

  useEffect(() => {
    return () => {
      stopRecording();
      cleanupStream();
      resetTimer();
    };
  }, []);

  return (
    <div className="chat-input-wrap">
      <button
        type="button"
        className={recording ? "record-btn is-recording" : "record-btn"}
        onClick={recording ? stopRecording : startRecording}
        disabled={disabled && !recording}
      >
        <span className="record-dot" aria-hidden="true" />
        {recording ? `Stop Recording (${seconds}s)` : "Start Recording"}
      </button>

      {recorderError ? <p className="recorder-error">{recorderError}</p> : null}
    </div>
  );
}