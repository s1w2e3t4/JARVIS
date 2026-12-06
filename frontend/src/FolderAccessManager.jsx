import { useEffect, useState } from "react";
import { FolderOpen, FolderPlus, ShieldCheck, Trash2 } from "lucide-react";
import "./FolderAccessManager.css";

const endpoint = "/api/account/folders";
async function requestFolders(paths, signal) {
  const response = await fetch(endpoint, {
    credentials: "same-origin", cache: "no-store", signal,
    method: paths === undefined ? "GET" : "POST",
    headers: { "X-Jarvis-Account": "1", ...(paths === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(paths === undefined ? {} : { body: JSON.stringify({ paths }) }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Unable to update folders.");
  return data;
}

export default function FolderAccessManager({ onChanged }) {
  const [data, setData] = useState(null);
  const [paths, setPaths] = useState([]);
  const [custom, setCustom] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    requestFolders(undefined, controller.signal).then(result => {
      if (!controller.signal.aborted) {
        setData(result); setPaths(result.folders.map(f => f.path));
      }
    }).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [attempt]);
  const has = path => paths.some(p => p.toLowerCase() === path.toLowerCase());
  function add(path) {
    path = path.trim();
    if (!path || has(path) || paths.length >= (data?.max_folders ?? 8)) return;
    setPaths(old => [...old, path]); setCustom(""); setNotice(""); setError("");
  }
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await requestFolders(paths);
      setData(result); setPaths(result.folders.map(f => f.path));
      setNotice("Folder access saved."); onChanged?.();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  if (!data) return <div className="fam-card"><p role="status">{error || "Loading folder access…"}</p>{error && <button className="sw-button" onClick={() => setAttempt(n => n + 1)}>Retry</button>}</div>;
  return <form className="fam-workspace" onSubmit={save}>
    <div className="fam-banner"><ShieldCheck size={22}/><div><strong>Local file access</strong><p>Only approved folders and their subfolders. Read-only; Read files must also be set to Always allow.</p></div></div>
    <div className="sw-section-label">QUICK ADD</div>
    <div className="fam-presets">{data.presets.map(folder => <button key={folder.path} type="button" disabled={busy || has(folder.path) || paths.length >= data.max_folders} onClick={() => add(folder.path)}><FolderPlus size={16}/>{folder.label}{has(folder.path) ? " ✓" : ""}</button>)}</div>
    <div className="sw-section-label">AUTHORIZED FOLDERS · {paths.length}/{data.max_folders}</div>
    <div className="fam-card">{paths.length ? paths.map(path => <div className="fam-row" key={path}><FolderOpen size={21}/><div className="fam-path"><strong>{path.split(/[\\/]/).filter(Boolean).pop()}</strong><small>{path}</small>{data.folders.some(f => f.path === path && !f.available) && <small className="fam-error">Unavailable — remove or replace before saving.</small>}</div><button type="button" className="icon-button" disabled={busy} aria-label={`Remove ${path}`} onClick={() => {setPaths(old => old.filter(p => p !== path));setNotice("");}}><Trash2 size={17}/></button></div>) : <p>No folders selected. File searches will be blocked after saving.</p>}</div>
    <label className="fam-label" htmlFor="fam-custom">Add a custom folder path</label>
    <div className="fam-custom"><input id="fam-custom" value={custom} onChange={event => setCustom(event.target.value)} placeholder="Paste an absolute folder path" maxLength={1024} disabled={busy}/><button type="button" className="sw-button" disabled={busy || !custom.trim() || paths.length >= data.max_folders} onClick={() => add(custom)}>Add</button></div>
    <p className="fam-hint">Use File Explorer → copy the folder path. Changes take effect after Save. Only ordinary folders inside your Windows user profile are supported.</p>
    <div className="fam-actions"><button className="sw-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save folder access"}</button><span role="status">{notice}</span></div>
    {error && <p className="fam-error" role="alert">{error}</p>}
    <p className="fam-hint">Do not authorize folders containing secrets or private documents you do not want the assistant to read. Folder grants persist locally for this account.</p>
  </form>;
}
