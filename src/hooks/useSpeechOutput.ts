"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

export function useSpeechOutput() {
  const supported = useSyncExternalStore(
    emptySubscribe,
    () => typeof window !== "undefined" && "speechSynthesis" in window,
    () => false
  );
  const [enabled, setEnabled] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const stop = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string, force = false) => {
      if (!supported || (!enabled && !force)) return;
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/[*#_`]/g, "").replace(/₹/g, "rupees ");
      const utterance = new SpeechSynthesisUtterance(cleaned);
      const voices = window.speechSynthesis.getVoices();
      const inVoice =
        voices.find((v) => v.lang.toLowerCase().includes("en-in")) ||
        voices.find((v) => v.lang.toLowerCase().startsWith("en"));
      if (inVoice) utterance.voice = inVoice;
      utterance.rate = 1.02;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [enabled, supported]
  );

  return {
    supported,
    enabled,
    setEnabled,
    speaking,
    speak,
    stop,
  };
}
