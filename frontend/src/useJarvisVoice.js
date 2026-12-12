import LocalWhisperRecognition from "./LocalWhisperRecognition";

import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";


export function findWakeWord(alternatives, assistantName) {
  const name = assistantName.normalize("NFC").trim();

  if (!name) return null;

  // Known pronunciation and spelling variations.
  const aliases = {
    jessie: ["jesse", "jessee", "jaisi"]
  };

  const acceptedNames = [
    name,
    ...(aliases[name.toLowerCase()] || [])
  ];

  const escapedNames = acceptedNames.map(word =>
    word
      .split(/[\s-]+/)
      .map(part =>
        part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      )
      .join("[\\s-]+")
  );

  const pattern = new RegExp(
    "^\\s*(?:(?:hey|hi|hello)[\\s,]+)?" +
    "(?:" + escapedNames.join("|") + ")" +
    "(?=$|[^\\p{L}\\p{M}\\p{N}])" +
    "[\\s,!.?:;–—-]*",
    "iu"
  );

  for (const candidate of alternatives) {
    const text = candidate.normalize("NFC").trim();
    const match = text.match(pattern);

    if (match) {
      return {
        text,
        command: text.slice(match[0].length).trim()
      };
    }
  }

  return null;
}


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
  const mutedRef = useRef(muted);
  const restartRef = useRef(null);
  const generationRef = useRef(0);
  const finishSpeechRef = useRef(null);

  callbackRef.current = onCommand;
  mutedRef.current = muted;

  const updateStatus = useCallback(
    value => setStatus(value),
    []
  );

  const scheduleRestart = useCallback(() => {
    clearTimeout(restartRef.current);

    if (
      !enabledRef.current ||
      busyRef.current ||
      speakingRef.current
    ) return;

    restartRef.current = setTimeout(() => {
      if (
        !enabledRef.current ||
        busyRef.current ||
        speakingRef.current
      ) return;

      try {
        recognitionRef.current?.start();
      } catch {
        // Ignore duplicate recognition starts.
      }
    }, 500);
  }, []);

  const cancelSpeech = useCallback(() => {
    finishSpeechRef.current?.();
    window.speechSynthesis?.cancel();
  }, []);

  const speakReply = useCallback(
    text => new Promise(resolve => {

      if (
        mutedRef.current ||
        !enabledRef.current ||
        !("speechSynthesis" in window)
      ) {
        resolve();
        return;
      }

      cancelSpeech();

      const generation = generationRef.current;

      speakingRef.current = true;

      updateStatus("speaking");

      clearTimeout(restartRef.current);

      recognitionRef.current?.abort();

      const utterance =
        new SpeechSynthesisUtterance(text);

      utterance.lang = "en-IN";
      utterance.rate = 1;
      utterance.pitch = 1;

      let finished = false;

      const finish = () => {
        if (finished) return;

        finished = true;

        if (finishSpeechRef.current === finish) {
          finishSpeechRef.current = null;
        }

        if (generation === generationRef.current) {
          speakingRef.current = false;
        }

        resolve();
      };

      finishSpeechRef.current = finish;

      utterance.onend = finish;
      utterance.onerror = finish;

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        finish();
      }

    }),
    [cancelSpeech, updateStatus]
  );

  useEffect(() => {

    const SpeechRecognition =
      import.meta.env.VITE_JARVIS_LOCAL_VOICE === "1"
        ? LocalWhisperRecognition
        : (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setError(
        "Speech recognition requires a supported browser."
      );
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = true;
    recognition.interimResults = false;

    // Request multiple possible speech interpretations.
    recognition.maxAlternatives = 5;

    recognitionRef.current = recognition;

    recognition.onresult = async event => {

      if (
        !enabledRef.current ||
        busyRef.current ||
        speakingRef.current
      ) return;

      const result =
        event.results[event.resultIndex];

      if (!result || !result.isFinal) return;

      const alternatives = Array.from(
        result,
        item => item.transcript.trim()
      ).filter(Boolean);

      const text = alternatives[0];

      if (!text) return;

      setTranscript(text);
      setError("");

      let command = text;

      // Personalized wake-word recognition.
      if (!activeRef.current) {

        const wake = findWakeWord(
          alternatives,
          assistantName
        );

        // Optional diagnostic output.
        try {
          if (
            sessionStorage.getItem(
              "jarvis.voice.debug"
            ) === "1"
          ) {
            console.info("[Wake word test]", {
              expected: assistantName,
              alternatives,
              matched: Boolean(wake)
            });
          }
        } catch {
          // Browser storage may be disabled.
        }

        if (!wake) return;

        setTranscript(wake.text);

        activeRef.current = true;

        updateStatus("active");

        command = wake.command;

        
if (!command) {
  const generation = generationRef.current;

  busyRef.current = true;

  try {
    await speakReply("I'm listening.");
  } finally {
    if (generation === generationRef.current) {
      busyRef.current = false;

      if (enabledRef.current) {
        updateStatus("active");
        scheduleRestart();
      }
    }
  }

  return;
}

      }

      // Return to standby.
      
 // Return to standby.
 const sleepWake = findWakeWord(
   [command],
   assistantName
 );

 const sleepCommand = (
   sleepWake?.command || command
 )
   .toLowerCase()
   .replace(/[.,!?;:]/g, "")
   .replace(/\s+/g, " ")
   .trim();

 const sleepPattern =
   /^(?:please )?(?:go to sleep|go sleep|sleep|stop listening|sleep mode|standby|stand by|go to standby|go to standby mode)(?: please)?$/i;

 if (sleepPattern.test(sleepCommand)) {

   const generation = generationRef.current;

   activeRef.current = false;
   busyRef.current = true;

   try {
     await speakReply(
       "Going to standby. Call my name whenever you need me."
     );
   } finally {

     if (generation === generationRef.current) {
       busyRef.current = false;

       if (enabledRef.current) {
         updateStatus("standby");
         scheduleRestart();
       }
     }
   }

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
          setError(
            "Unable to process voice command."
          );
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

    recognition.onerror = event => {

      if (!enabledRef.current) return;

      if ([
        "not-allowed",
        "service-not-allowed",
        "audio-capture",
        "network",
        "language-not-supported"
      ].includes(event.error)) {

        enabledRef.current = false;
        activeRef.current = false;

        clearTimeout(restartRef.current);

        updateStatus("off");

        setError(
          event.message || `Speech recognition: ${event.error}. ` +
          "Check microphone, browser permissions " +
          "and internet, then activate again."
        );

      } else if (
        !["no-speech", "aborted"]
          .includes(event.error)
      ) {
        setError(
          `Speech recognition: ${event.error}`
        );
      }
    };

    recognition.onend = scheduleRestart;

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

      cancelSpeech();

      recognitionRef.current = null;
    };

  }, [
    assistantName,
    cancelSpeech,
    scheduleRestart,
    speakReply,
    updateStatus
  ]);

  const start = useCallback(() => {

    if (enabledRef.current) return;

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
    setTranscript("");

    updateStatus("standby");

    try {
      recognitionRef.current.start();
    } catch {
      scheduleRestart();
    }

  }, [scheduleRestart, updateStatus]);

  const stop = useCallback(() => {

    generationRef.current += 1;

    enabledRef.current = false;
    activeRef.current = false;
    busyRef.current = false;
    speakingRef.current = false;

    clearTimeout(restartRef.current);

    recognitionRef.current?.abort();

    cancelSpeech();

    setTranscript("");

    updateStatus("off");

  }, [cancelSpeech, updateStatus]);

  const speak = useCallback(async text => {

    const generation = generationRef.current;

    if (
      !enabledRef.current ||
      busyRef.current ||
      speakingRef.current
    ) return;

    await speakReply(text);

    if (
      generation === generationRef.current &&
      enabledRef.current &&
      !busyRef.current
    ) {
      updateStatus(
        activeRef.current
          ? "active"
          : "standby"
      );

      scheduleRestart();
    }

  }, [
    scheduleRestart,
    speakReply,
    updateStatus
  ]);

  return {
    status,
    transcript,
    error,
    start,
    stop,
    speak
  };
}
