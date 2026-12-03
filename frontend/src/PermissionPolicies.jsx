import { useEffect, useState } from "react";

const permissions = [
  ["read_files", "Read files", "Read documents in explicitly authorized folders."],
  ["modify_files", "Modify files", "Create, edit or delete authorized files."],
  ["access_notes", "Access notes", "Retrieve personal notes."],
  ["long_term_memory", "Long-term memory", "Remember conversations and decisions."],
  ["desktop_automation", "Desktop automation", "Operate supported computer applications."],
  ["terminal_access", "Terminal access", "Run supported terminal commands."],
  ["microphone", "Microphone", "Use browser speech recognition after browser consent."],
  ["daily_planning", "Daily planning", "Manage schedules and tasks."],
];

const endpoint = "/api/account/permissions";
const headers = { "X-Jarvis-Account": "1" };

export async function fetchPermissionPreferences(signal) {
  const response = await fetch(endpoint, {
    credentials: "same-origin", headers, cache: "no-store", signal,
  });
  if (!response.ok) throw new Error("Unable to load permissions. Please check your session.");
  return response.json();
}

export async function savePermissionPreferences(policies) {
  // Never send an implicit permission. An empty choice remains unauthorized.
  const selected = Object.fromEntries(
    Object.entries(policies).filter(([, value]) => ["allow", "ask", "deny"].includes(value))
  );
  const response = await fetch(endpoint, {
    method: "POST", credentials: "same-origin",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ policies: selected }),
  });
  if (!response.ok) throw new Error("Unable to save permissions. Please check your session.");
  return response.json();
}

export default function PermissionPolicies({ onSaved }) {
  const [policies, setPolicies] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setPolicies(null);
    fetchPermissionPreferences(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setPolicies(data.policies);
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [attempt]);

  async function submit(event) {
    event.preventDefault();
    if (pending || !policies) return;
    setPending(true);
    setError("");
    setSaved(false);
    try {
      const data = await savePermissionPreferences(policies);
      setPolicies(data.policies);
      setSaved(true);
      onSaved?.(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  if (!policies) return (
    <div className="sw-card" style={{ padding: 16 }}>
      <p role="status">{error || "Loading your permission preferences..."}</p>
      {error && <button className="sw-button" onClick={() => setAttempt(v => v + 1)}>Try again</button>}
    </div>
  );

  return (
    <form onSubmit={submit}>
      <div className="sw-pending">
        Choose each policy yourself. Unconfigured permissions do not grant access.
        These preferences are saved to your account; privileged action integration is still under development.
      </div>
      <div className="sw-section-label">YOUR PERMISSION POLICIES</div>
      <div className="sw-card">
        {permissions.map(([key, title, description]) => (
          <div className="sw-setting-row" key={key} style={{ flexWrap: "wrap" }}>
            <div className="sw-setting-text">
              <h4><label htmlFor={`policy-${key}`}>{title}</label></h4>
              <p>{description}</p>
            </div>
            <select
              id={`policy-${key}`}
              value={policies[key] ?? ""}
              disabled={pending}
              onChange={event => {
                const value = event.target.value || null;
                setPolicies(previous => ({ ...previous, [key]: value }));
                setSaved(false);
              }}
              style={{
                background: "#121820", color: "#dce7f8", border: "1px solid #354256",
                borderRadius: 8, padding: "9px 10px", maxWidth: "100%",
              }}
            >
              <option value="">Not configured</option>
              <option value="allow">Always allow</option>
              <option value="ask">Ask every time</option>
              <option value="deny">Never allow</option>
            </select>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 16, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
        <button type="submit" className="sw-button" disabled={pending}>
          {pending ? "Saving..." : "Save permissions"}
        </button>
        {saved && <span className="sw-connected" role="status">Preferences saved</span>}
        {error && <span role="alert" style={{ color: "#fca5a5" }}>{error}</span>}
      </div>
    </form>
  );
}
