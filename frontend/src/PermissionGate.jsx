
import {
  useState,
  useEffect,
  useRef,
  useCallback
} from "react";

import PermissionPolicies, {
  fetchPermissionPreferences
} from "./PermissionPolicies";

import { useJarvisVoice } from "./useJarvisVoice";
import { ShieldCheck } from "lucide-react";

export default function PermissionGate({
  assistantName,
  logout,
  children
}) {
  const [preferences, setPreferences] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    setError("");

    fetchPermissionPreferences(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setPreferences(data);
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(err.message);
        }
      });

    return () => controller.abort();
  }, [retry]);

  async function signOut() {
    try {
      await logout();
    } catch {
      setError("Unable to sign out. Please try again.");
    }
  }

  if (!preferences || !preferences.configured) {
    return (
      <main style={{
        minHeight: "100dvh",
        background: "#090a0c",
        color: "#dce7f8",
        padding: "40px 20px"
      }}>
        <section style={{
          maxWidth: 780,
          margin: "auto"
        }}>

          <ShieldCheck
            size={36}
            color="#86b8ff"
          />

          <p style={{
            color: "#8294ae",
            fontSize: 12,
            letterSpacing: 3
          }}>
            PRIVACY & PERSONAL CONTROL
          </p>

          <h1>
            You're in control.
          </h1>

          <p style={{
            color: "#9aaac0",
            lineHeight: 1.7,
            marginBottom: 24
          }}>
            Choose what {assistantName} is
            permitted to access. You can leave
            any permission unconfigured and
            update your choices later in Settings.
          </p>

          {error ? (
            <>
              <p role="alert">{error}</p>
              <button
                className="sw-button"
                onClick={() => setRetry(v => v + 1)}
              >
                Try again
              </button>
            </>
          ) : !preferences ? (
            <p>Loading your preferences...</p>
          ) : (
            <PermissionPolicies
              onSaved={setPreferences}
            />
          )}

          <button
            className="sw-button"
            style={{ marginTop: 24 }}
            onClick={signOut}
          >
            Sign out
          </button>

        </section>
      </main>
    );
  }

  return children({
    preferences,
    onPermissionsSaved: setPreferences
  });
}


// MICROPHONE PERMISSION CONTROL

export function usePermissionVoice(
  onCommand,
  muted,
  assistantName,
  preferences
) {
  const voice = useJarvisVoice(
    onCommand,
    muted,
    assistantName
  );

  const [permissionError, setPermissionError] =
    useState("");

  const generation = useRef(0);
  const starting = useRef(false);

  const microphonePolicy =
    preferences?.policies?.microphone;

  const previousPolicy = useRef(microphonePolicy);

  const stop = useCallback(() => {
    generation.current += 1;
    starting.current = false;
    voice.stop();
    setPermissionError("");
  }, [voice.stop]);

  // Stop listening when the account's
  // microphone preference changes.

  useEffect(() => {
    if (
      previousPolicy.current !== microphonePolicy
    ) {
      previousPolicy.current = microphonePolicy;
      stop();
    }
  }, [microphonePolicy, stop]);

  useEffect(() => {
    return () => {
      generation.current += 1;
      starting.current = false;
    };
  }, []);

  const start = useCallback(async () => {

    if (
      starting.current ||
      voice.status !== "off"
    ) return;

    starting.current = true;

    const current = ++generation.current;

    setPermissionError("");

    try {
      // Retrieve the latest saved account policy.
      const data = await fetchPermissionPreferences();

      if (current !== generation.current) return;

      const policy = data.policies?.microphone;

      if (policy !== "allow" && policy !== "ask") {
        setPermissionError(
          "Microphone access has not been granted. " +
          "Open Settings > Permissions."
        );
        return;
      }

      if (policy === "ask") {
        const approved = window.confirm(
          `Allow ${assistantName} to use your ` +
          "microphone for this hands-free session? " +
          "Speech recognition may use an online service."
        );

        if (!approved) return;
      }

      if (current !== generation.current) return;

      // Browser microphone consent still applies.
      voice.start();

    } catch {
      if (current === generation.current) {
        setPermissionError(
          "Unable to verify microphone permission. " +
          "Please check your connection."
        );
      }
    } finally {
      if (current === generation.current) {
        starting.current = false;
      }
    }

  }, [
    assistantName,
    voice.start,
    voice.status
  ]);

  return {
    ...voice,
    start,
    stop,
    error: permissionError || voice.error
  };
}
