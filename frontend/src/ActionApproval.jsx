import { useEffect, useRef } from "react";
import { ShieldCheck } from "lucide-react";
import "./ActionApproval.css";

export function requestActionApproval(approval, signal, setApproval) {
  return new Promise(resolve => {
    if (signal.aborted) { resolve("cancel"); return; }
    let settled = false;
    let timer;
    const finish = decision => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      setApproval(null);
      resolve(decision);
    };
    const abort = () => finish("cancel");
    signal.addEventListener("abort", abort, { once: true });
    timer = setTimeout(() => finish("deny"), Math.max(0, Math.min(60, approval.expires_in)) * 1000);
    setApproval({ ...approval, finish });
  });
}

export default function ActionApproval({ approval, assistantName }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  return <dialog ref={dialog} className="ja-approval" aria-labelledby="ja-title"
    onCancel={event => { event.preventDefault(); approval.finish("deny"); }}>
    <div className="ja-eyebrow"><ShieldCheck size={17}/> SECURITY AUTHORIZATION</div>
    <h2 id="ja-title">Permission required</h2>
    <p>{approval.kind === "write" ? `${assistantName} is requesting permission to write to your local workspace.` : `${assistantName} is requesting read-only access to your authorized folders for this command.`}</p>
    <div className="ja-command"><small>REQUESTED OPERATION</small><strong>{approval.kind === "write" ? (approval.action === "create" ? "Create new file" : "Append text") : approval.command}</strong>
      {approval.kind === "write" && <><small>DESTINATION</small><strong>{approval.target}</strong><small>TEXT TO WRITE</small><pre className="ja-write-preview">{approval.content}</pre><small>{approval.action === "create" ? "A new file with a final newline. Existing files are never overwritten." : "Adds a newline, the displayed text, and a final newline. Existing text is preserved."}</small></>}
    </div>
    <p className="ja-hint">One operation only. Expires after 60 seconds. Your saved permission stays unchanged.</p>
    <div className="ja-actions">
      <button type="button" autoFocus onClick={() => approval.finish("deny")}>Deny</button>
      <button type="button" onClick={() => approval.finish("allow")}>Allow once</button>
    </div>
  </dialog>;
}
