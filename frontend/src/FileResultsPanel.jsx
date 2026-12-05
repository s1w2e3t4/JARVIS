import { useMemo } from "react";
import { FolderOpen, FileText, X, ChevronRight, Search } from "lucide-react";
import "./FileResultsPanel.css";

function makeTree(files) {
  const root = { folders: new Map(), files: [] };
  for (const file of files) {
    let node = root;
    for (const part of (file.folder === "." ? [] : file.folder.split("/"))) {
      if (!part) continue;
      if (!node.folders.has(part)) node.folders.set(part, { folders: new Map(), files: [] });
      node = node.folders.get(part);
    }
    node.files.push(file);
  }
  return root;
}

function Branch({ node }) {
  return <div className="jfp-tree">
    {[...node.folders.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, child]) => (
      <details key={name} open>
        <summary><ChevronRight size={14} className="jfp-chevron"/><FolderOpen size={17}/><span>{name}</span></summary>
        <Branch node={child}/>
      </details>
    ))}
    {node.files.map(file => (
      <div className="jfp-file" key={file.path} title={file.path}>
        <FileText size={17}/><div><strong>{file.name}</strong><small>{file.path}</small></div>
      </div>
    ))}
  </div>;
}

export default function FileResultsPanel({ results, onClose, besideChat }) {
  const tree = useMemo(() => makeTree(results.files), [results]);
  return <aside className={`jfp-panel${besideChat ? " jfp-beside-chat" : ""}`} aria-label="File search results">
    <header className="jfp-heading">
      <div><div className="jfp-eyebrow"><Search size={14}/> LOCAL FILE INTELLIGENCE</div><h2>Files found</h2></div>
      <button type="button" className="icon-button" aria-label="Close file results" onClick={onClose}><X size={19}/></button>
    </header>
    <div className="jfp-meta"><span>{results.count} {results.count === 1 ? "match" : "matches"}</span><span>Read-only</span></div>
    <p className="jfp-query">Search: {results.query}</p>
    <div className="jfp-scroll">
      {results.files.length ? <><div className="jfp-root"><FolderOpen size={18}/>{results.root}</div><Branch node={tree}/></> : <p className="jfp-empty">No matching files in the authorized folder.</p>}
      {results.count > results.files.length && <p className="jfp-note">Showing {results.files.length} of {results.count} matches.</p>}
      {results.limited && <p className="jfp-note">Search limited. More matches may exist.</p>}
    </div>
    <footer>Closes when your next command is submitted.</footer>
  </aside>;
}
