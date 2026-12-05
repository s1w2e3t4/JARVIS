import { useRef, useState } from "react";
import { FileText, Copy, Check, X } from "lucide-react";
import "./FileResultsPanel.css";

export function shouldShowWrittenResponse(question, reply) {
  const q = question.trim();
  return /\b(?:explain|describe|define|summari[sz]e|write|draft|compose|rewrite|rephrase|translate|compare|differentiate|elaborate|definition|explanation|meaning|in (?:writing|words|text)|written|copyable|give me|show me|tell me about)\b/i.test(q)
    || /^(?:please\s+)?(?:what|why|how|when|where|which|who)\b/i.test(q) && !/^(?:please\s+)?(?:how are you|what(?:'s| is) your name|who are you)\b/i.test(q)
    || reply.length >= 420;
}

export default function WrittenResponsePanel({ response, onClose, besideChat }) {
  const [copyState, setCopyState] = useState("");
  const body = useRef(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(response.text);
      setCopyState("copied");
    } catch {
      const range = document.createRange();
      if (body.current) {
        range.selectNodeContents(body.current);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setCopyState("manual");
    }
  }
  return (
    <aside className={`jfp-panel jfp-written${besideChat ? " jfp-beside-chat" : ""}`} aria-label="Written response">
      <header className="jfp-heading">
        <div><div className="jfp-eyebrow"><FileText size={15}/> RESPONSE STUDIO</div><h2>Written response</h2></div>
        <button type="button" className="jfp-close" aria-label="Close written response" onClick={onClose}><X size={19}/></button>
      </header>
      <div className="jfp-prompt"><span>YOUR REQUEST</span><p>{response.question}</p></div>
      <div className="jfp-answer-toolbar">
        <span>ASSISTANT RESPONSE</span>
        <button type="button" className="jfp-copy" onClick={copy}>
          {copyState === "copied" ? <Check size={15}/> : <Copy size={15}/>}
          {copyState === "copied" ? "Copied" : "Copy text"}
        </button>
      </div>
      <div className="jfp-answer" ref={body} tabIndex={0}>{response.text}</div>
      {copyState === "manual" && <p className="jfp-note" role="status">Text selected. Press Ctrl+C to copy.</p>}
      <footer><span className="jfp-status-dot"/> Closes on your next command.</footer>
    </aside>
  );
}
