import { useCallback, useEffect, useRef, useState } from "react";

// Browser speech APIs: recognition (Chrome, Edge, Safari) and synthesis (all modern browsers).
const Recognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const synth = typeof window !== "undefined" ? window.speechSynthesis : null;

export function useVoice({ onTranscript, lang = "en-IN" }) {
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState(null);
  const recognitionRef = useRef(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  useEffect(() => {
    if (!Recognition) return undefined;
    const recognition = new Recognition();
    recognition.lang = lang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      onTranscriptRef.current?.(transcript);
    };
    recognition.onerror = (event) => {
      setError(event.error === "not-allowed" ? "Microphone access was blocked." : "Didn't catch that. Try again.");
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    return () => recognition.abort();
  }, [lang]);

  const stopSpeaking = useCallback(() => {
    synth?.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (text) => {
      if (!synth || !text) return;
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = 1;
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      setSpeaking(true);
      synth.speak(utterance);
    },
    [lang],
  );

  const listen = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    stopSpeaking();
    setError(null);
    try {
      recognition.start();
      setListening(true);
    } catch {
      // start() throws if already listening; ignore.
    }
  }, [stopSpeaking]);

  return {
    supported: Boolean(Recognition),
    canSpeak: Boolean(synth),
    listening,
    speaking,
    error,
    listen,
    speak,
    stopSpeaking,
  };
}
