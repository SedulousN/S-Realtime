import { useCallback, useEffect, useRef } from "react";

export default function AudioPlayer({ audioChunks }) {
  const audioRef = useRef(null);
  const chunkIndexRef = useRef(0);
  const chunksRef = useRef([]);
  const urlRef = useRef(null);

  const tryPlayNext = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const chunks = chunksRef.current;
    if (!chunks?.length) return;
    if (!audio.paused && !audio.ended) return;
    if (chunkIndexRef.current >= chunks.length) return;

    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }

    const audioBlob = chunks[chunkIndexRef.current];
    const url = URL.createObjectURL(audioBlob);
    urlRef.current = url;
    audio.src = url;
    chunkIndexRef.current += 1;

    audio.play().catch(() => {
      // Some browsers block autoplay until user interaction.
    });
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onEnded = () => {
      tryPlayNext();
    };

    audio.addEventListener("ended", onEnded);

    return () => {
      audio.removeEventListener("ended", onEnded);
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = null;
      }
    };
  }, [tryPlayNext]);

  useEffect(() => {
    chunksRef.current = audioChunks || [];

    if (!audioChunks?.length) {
      chunkIndexRef.current = 0;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute("src");
        audioRef.current.load();
      }

      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = null;
      }

      return;
    }

    tryPlayNext();
  }, [audioChunks, tryPlayNext]);

  return (
    <div className="audio-player-wrap">
      <p className="audio-title">Assistant voice playback</p>
      <audio ref={audioRef} controls className="audio-player" />
    </div>
  );
}