import {
  useState, useCallback, useRef, useEffect
} from "react";

import {
  Settings, X, Send, ArrowLeft
} from "lucide-react";

import PermissionGate, {
  usePermissionVoice
} from "./PermissionGate";
import NeuralEnergyCore from "./NeuralEnergyCore";
import SettingsWorkspace from "./SettingsWorkspace";
import AuthGate from "./AuthGate";
import "./App.css";


export default function App() {
  return (
    <AuthGate>
      {({ email, assistantName, logout }) => (

        <PermissionGate
          key={`${email}:${assistantName}`}
          assistantName={assistantName}
          logout={logout}
        >
          {({
            preferences,
            onPermissionsSaved
          }) => (
            <JarvisAssistant
              key={`${email}:${assistantName}`}
              email={email}
              assistantName={assistantName}
              logout={logout}
              preferences={preferences}
              onPermissionsSaved={
                onPermissionsSaved
              }
            />
          )}
        </PermissionGate>

      )}
    </AuthGate>
  );
}

function JarvisAssistant({
  email,
  assistantName,
  logout,
  preferences,
  onPermissionsSaved
}) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [muted, setMuted] = useState(false);
  const [panel, setPanel] = useState("");
  const [problem, setProblem] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const busy = useRef(false);
  const end = useRef(null);
  const history = useRef([]);
  const requestRef = useRef(null);

  useEffect(() => {
    return () => requestRef.current?.abort();
  }, []);

  const send = useCallback(async (text) => {
    text = text.trim();

    if (!text || busy.current) return null;

    busy.current = true;
    setLoading(true);
    setProblem("");

    const controller = new AbortController();
    requestRef.current = controller;

    setMessages(p => [
      ...p,
      { role: "user", content: text }
    ]);

    try {
      const response = await fetch(
        "/api/account/chat",
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            "X-Jarvis-Account": "1"
          },
          signal: controller.signal,
          body: JSON.stringify({
            message: text,
            history: history.current.slice(-12)
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : `HTTP ${response.status}`
        );
      }

      const reply =
        data.reply || "I could not generate a response.";

      history.current = [
        ...history.current,
        {
          role: "user",
          content: text.slice(0, 4000)
        },
        {
          role: "assistant",
          content: reply.slice(0, 4000)
        }
      ].slice(-12);

      setMessages(p => [
        ...p,
        { role: "assistant", content: reply }
      ]);

      return reply;

    } catch (e) {
      if (e.name !== "AbortError") {
        setProblem(e.message);
      }

      return null;

    } finally {
      busy.current = false;
      requestRef.current = null;
      setLoading(false);
    }
  }, []);

  const {
    status, error, start, stop, speak
  } = usePermissionVoice(
  send,
  muted,
  assistantName,
  preferences
);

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

  function clearConversation() {
    history.current = [];
    setMessages([]);
  }

  async function handleLogout() {
    setLoggingOut(true);
    setProblem("");

    try {
      stop();
      requestRef.current?.abort();
      window.speechSynthesis?.cancel();

      clearConversation();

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

        <span
          className="wordmark"
          style={{
            maxWidth: "75%",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap"
          }}
          title={assistantName}
        >
          {assistantName.toUpperCase().split("").join(" ")}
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
              ? `Activate ${assistantName}`
              : `${assistantName} neural core`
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
          assistantName={assistantName}
          onPermissionsSaved={onPermissionsSaved}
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
                  {m.role === "user"
                    ? "You"
                    : assistantName}
                </small>

                <p>{m.content}</p>
              </div>
            ))}

            {loading && (
              <p>{assistantName} is thinking...</p>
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
              maxLength={2000}
              placeholder={`Message ${assistantName}`}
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
            onClick={clearConversation}
          >
            Clear conversation
          </button>

        </aside>
      )}

    </main>
  );
}
