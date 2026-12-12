import { useRef, useState } from "react";
import { FileText, Copy, Check, X } from "lucide-react";
import "./FileResultsPanel.css";

export function responsePreference(question) {
  const q = question.trim();
  // An explicit request to speak instead of displaying takes precedence.
  if (/\b(?:instead of (?:displaying|showing)|don't (?:display|show)|do not (?:display|show)|without (?:displaying|showing))\b/i.test(q) && /\b(?:read|speak|say|tell|explain|verbal(?:ly)?)\b/i.test(q)) return "voice";
  if (/\b(?:verbally|aloud|out loud|spoken (?:answer|response|explanation)|voice (?:answer|response)|speak (?:it|the answer|the response|to me)|read (?:it|the answer|the response) to me)\b/i.test(q)) return "voice";
  if (/\b(?:in (?:writing|text)|written|copyable|response panel|written panel|(?:write|draft|compose|rewrite|rephrase)\b|(?:give|show|provide)\s+(?:me\s+)?(?:a\s+)?(?:table|(?:detailed\s+)?notes|(?:python\s+)?code|(?:python\s+)?program))\b/i.test(q)) return "written";
  if (/\b(?:in (?:short|brief|a nutshell)|briefly|short(?:ly| answer| explanation| summary)|concise(?:ly)?|keep it short|one sentence|two sentences|one line)\b/i.test(q)) return "voice";
  return "auto";
}

export function isResponseReadback(question) {
  const q = question.trim().replace(/[.!?]+$/, "").trim();
  return /^(?:please\s+)?(?:explain (?:it |that |this )?verbally|read (?:it|that|this|the (?:previous |written )?(?:answer|response))(?:(?: to me| aloud| out loud| verbally| by yourself))*|speak (?:it|that|the (?:previous )?(?:answer|response))|tell me (?:verbally|instead)|say (?:it|that) (?:aloud|out loud))$/i.test(q)
    || /^(?:instead of (?:displaying|showing)|(?:don't|do not) (?:display|show))\b.*\b(?:read|speak|tell|say)\b/i.test(q);
}

export function shouldShowWrittenResponse(question, reply) {
  const preference = responsePreference(question);
  if (preference !== "auto") return preference === "written";
  return /```/.test(reply) || reply.length >= 420;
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
