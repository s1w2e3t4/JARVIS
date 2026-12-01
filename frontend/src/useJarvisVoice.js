
import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

export function useJarvisVoice(
  onCommand,
  muted = false,
  assistantName = "Jarvis"
) {
  const [status, setStatus] = useState("off");
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");

  const recognitionRef = useRef(null);
  const enabledRef = useRef(false);
  const activeRef = useRef(false);
  const busyRef = useRef(false);
  const speakingRef = useRef(false);
  const callbackRef = useRef(onCommand);
  const restartRef = useRef(null);
  const statusRef = useRef("off");
  const generationRef = useRef(0);

  callbackRef.current = onCommand;

  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const updateStatus = useCallback((value) => {
    statusRef.current = value;
    setStatus(value);
  }, []);

  const scheduleRestart = useCallback(() => {
    clearTimeout(restartRef.current);

    if (
      !enabledRef.current ||
      busyRef.current ||
      speakingRef.current
    ) {
      return;
    }

    restartRef.current = setTimeout(() => {

      if (
        !enabledRef.current ||
        busyRef.current ||
        speakingRef.current
      ) {
        return;
      }

      try {
        recognitionRef.current?.start();
      } catch {
        // Ignore duplicate starts.
      }

    }, 500);

  }, []);

  useEffect(() => {

    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        "Speech recognition requires a supported browser."
      );
      return;
    }

    // Build a wake-word pattern using the account's AI name.

    const escapedName = assistantName
      .trim()
      .split(/[\s-]+/)
      .map(part =>
        part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      )
      .join("[\\s-]+");

    const wakePattern = new RegExp(
      "^\\s*(?:hey[\\s,]+)?" +
      escapedName +
      "(?=$|[^\\p{L}\\p{M}\\p{N}])" +
      "[\\s,!.?:-]*",
      "iu"
    );

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognitionRef.current = recognition;

    recognition.onresult = async (event) => {

      if (
        !enabledRef.current ||
        busyRef.current ||
        speakingRef.current
      ) {
        return;
      }

      const text =
        event.results[event.resultIndex][0]
          .transcript.trim();

      if (!text) return;

      setTranscript(text);

      const normalized = text.toLowerCase();

      let command = text;

      // Wait for the user's personalized wake word.

      if (!activeRef.current) {

        const match = text.match(wakePattern);

        if (!match) return;

        activeRef.current = true;
        updateStatus("active");

        command = text
          .slice(match[0].length)
          .trim();

        if (!command) return;

      } else if (
        /\b(?:go to sleep|stop listening|sleep mode)\b/
          .test(normalized)
      ) {
        activeRef.current = false;
        updateStatus("standby");
        return;
      }

      const generation = generationRef.current;

      busyRef.current = true;
      updateStatus("thinking");
      recognition.abort();

      try {

        const reply =
          await callbackRef.current(command);

        if (
          reply &&
          enabledRef.current &&
          generation === generationRef.current
        ) {
          await speakReply(reply);
        }

      } catch {
        if (generation === generationRef.current) {
          setError("Unable to process voice command.");
        }

      } finally {

        if (generation === generationRef.current) {

          busyRef.current = false;

          if (
            enabledRef.current &&
            !speakingRef.current
          ) {
            updateStatus(
              activeRef.current
                ? "active"
                : "standby"
            );

            scheduleRestart();
          }

        }
      }
    };

    recognition.onerror = (event) => {

      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      ) {

        enabledRef.current = false;
        updateStatus("off");

        setError(
          "Microphone or recognition permission denied."
        );

      } else if (
        event.error !== "no-speech" &&
        event.error !== "aborted"
      ) {

        setError(
          `Speech recognition: ${event.error}`
        );
      }
    };

    recognition.onend = () => {
      scheduleRestart();
    };

    return () => {

      generationRef.current += 1;

      enabledRef.current = false;
      activeRef.current = false;
      busyRef.current = false;
      speakingRef.current = false;

      clearTimeout(restartRef.current);

      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;

      recognition.abort();

      window.speechSynthesis?.cancel();

      recognitionRef.current = null;
    };

  }, [
    assistantName,
    scheduleRestart,
    updateStatus
  ]);

  function speakReply(text) {

    return new Promise((resolve) => {

      if (
        mutedRef.current ||
        !("speechSynthesis" in window)
      ) {
        resolve();
        return;
      }

      const generation = generationRef.current;

      speakingRef.current = true;
      updateStatus("speaking");

      recognitionRef.current?.abort();

      window.speechSynthesis.cancel();

      const utterance =
        new SpeechSynthesisUtterance(text);

      utterance.lang = "en-IN";
      utterance.rate = 1;
      utterance.pitch = 1;

      let finished = false;

      const finish = () => {

        if (finished) return;

        finished = true;

        if (generation === generationRef.current) {
          speakingRef.current = false;
        }

        resolve();
      };

      utterance.onend = finish;
      utterance.onerror = finish;

      window.speechSynthesis.speak(utterance);
    });
  }

  const start = useCallback(() => {

    if (!recognitionRef.current) {
      setError(
        "Speech recognition is unavailable in this browser."
      );
      return;
    }

    generationRef.current += 1;

    enabledRef.current = true;
    activeRef.current = false;
    busyRef.current = false;
    speakingRef.current = false;

    setError("");

    updateStatus("standby");
    scheduleRestart();

  }, [scheduleRestart, updateStatus]);

  const stop = useCallback(() => {

    generationRef.current += 1;

    enabledRef.current = false;
    activeRef.current = false;
    busyRef.current = false;
    speakingRef.current = false;

    clearTimeout(restartRef.current);

    recognitionRef.current?.abort();

    window.speechSynthesis?.cancel();

    updateStatus("off");

  }, [updateStatus]);

  const speak = useCallback(async (text) => {

    const generation = generationRef.current;

    if (!enabledRef.current || busyRef.current) {
      return;
    }

    await speakReply(text);

    if (
      generation === generationRef.current &&
      enabledRef.current &&
      !busyRef.current
    ) {
      updateStatus(
        activeRef.current ? "active" : "standby"
      );

      scheduleRestart();
    }

  }, [scheduleRestart, updateStatus]);

  return {
    status,
    transcript,
    error,
    start,
    stop,
    speak
  };
}
