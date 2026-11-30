
import {
  useState, useCallback, useRef, useEffect
} from "react";

import {
  Settings, X, Send, ArrowLeft
} from "lucide-react";

import { useJarvisVoice } from "./useJarvisVoice";
import NeuralEnergyCore from "./NeuralEnergyCore";
import SettingsWorkspace from "./SettingsWorkspace";
import AuthGate from "./AuthGate";
import "./App.css";

const API_URL = "http://127.0.0.1:8000";

export default function App() {
  return (
    <AuthGate>
      {({ email, logout }) => (
        <JarvisAssistant
          key={email}
          email={email}
          logout={logout}
        />
      )}
    </AuthGate>
  );
}

function JarvisAssistant({ email, logout }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [muted, setMuted] = useState(false);
  const [panel, setPanel] = useState("");
  const [problem, setProblem] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const busy = useRef(false);
  const end = useRef(null);

  const send = useCallback(async (text) => {
    text = text.trim();

    if (!text || busy.current) return null;

    busy.current = true;
    setLoading(true);
    setProblem("");

    setMessages(p => [
      ...p,
      { role: "user", content: text }
    ]);

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ message: text })
      });

      if (!response.ok) {
        throw Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      const reply =
        data.reply || "I could not generate a response.";

      setMessages(p => [
        ...p,
        { role: "assistant", content: reply }
      ]);

      return reply;

    } catch (e) {
      setProblem(
        `Backend unavailable: ${e.message}. Check that FastAPI is running.`
      );

      return null;

    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, []);

  const {
    status, error, start, stop, speak
  } = useJarvisVoice(send, muted);

  const mode =
    status === "speaking" ? "speaking" :
    loading || status === "thinking" ? "thinking" :
    status === "active" ? "listening" :
    "idle";

  useEffect(() => {
    end.current?.scrollIntoView({
      block: "nearest"
    });
  }, [messages, panel]);

  useEffect(() => {
    if (!panel) return;

    const close = e => {
      if (e.key === "Escape") {
        setPanel("");
      }
    };

    window.addEventListener("keydown", close);

    return () =>
      window.removeEventListener("keydown", close);
  }, [panel]);

  async function submit(e) {
    e.preventDefault();

    if (loading || !input.trim()) return;

    const text = input;
    setInput("");

    const reply = await send(text);

    if (reply && !muted && status !== "off") {
      await speak(reply);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    setProblem("");

    try {
      stop();
      window.speechSynthesis?.cancel();
      await logout();
    } catch {
      setProblem(
        "Unable to log out. Please try again."
      );
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <main className="jarvis-shell">

      <header className="jarvis-header">
        <span className="wordmark">
          J A R V I S
        </span>

        <button
          className="icon-button"
          aria-label="Settings"
          onClick={() =>
            setPanel(p => p ? "" : "settings")
          }
        >
          <Settings size={20} />
        </button>
      </header>

      <section className="core-stage">
        <button
          className="core-trigger"
          aria-label={
            status === "off"
              ? "Activate hands-free voice"
              : "JARVIS neural core"
          }
          onClick={() => {
            if (status === "off") start();
          }}
        >
          <NeuralEnergyCore mode={mode} />
        </button>

        <span className="sr-only" role="status">
          {status}
        </span>

        {(error || problem) && (
          <div className="context-help" role="alert">
            {problem || error}

            <button onClick={() => setPanel("help")}>
              Help
            </button>
          </div>
        )}
      </section>

      {(panel === "settings" || panel === "help") && (
        <SettingsWorkspace
          email={email}
          status={status}
          muted={muted}
          loggingOut={loggingOut}
          initialPage={
            panel === "help" ? "Help" : "Account"
          }
          onToggleVoice={() =>
            status === "off" ? start() : stop()
          }
          onToggleMuted={() =>
            setMuted(v => !v)
          }
          onLogout={handleLogout}
          onClose={() => setPanel("")}
          onOpenChat={() => setPanel("chat")}
        />
      )}

      {panel === "chat" && (
        <aside
          className="settings-panel conversation-panel"
          aria-label="Conversation"
        >
          <div className="panel-heading">

            <button
              className="icon-button"
              aria-label="Back to settings"
              onClick={() => setPanel("settings")}
            >
              <ArrowLeft size={19} />
            </button>

            <h2>Conversation</h2>

            <button
              className="icon-button"
              aria-label="Close"
              onClick={() => setPanel("")}
            >
              <X size={19} />
            </button>
          </div>

          <div className="chat-history">

            {messages.length === 0 && (
              <p>No messages yet.</p>
            )}

            {messages.map((m, i) => (
              <div
                className={`chat-message ${m.role}`}
                key={i}
              >
                <small>
                  {m.role === "user" ? "You" : "JARVIS"}
                </small>
                <p>{m.content}</p>
              </div>
            ))}

            {loading && (
              <p>JARVIS is thinking...</p>
            )}

            <div ref={end} />
          </div>

          <form
            className="chat-form"
            onSubmit={submit}
          >
            <input
              aria-label="Message"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Message JARVIS"
            />

            <button
              aria-label="Send"
              disabled={loading || !input.trim()}
            >
              <Send size={18} />
            </button>
          </form>

          <button
            className="clear-chat"
            disabled={loading}
            onClick={() => setMessages([])}
          >
            Clear visible history
          </button>
        </aside>
      )}
    </main>
  );
}
