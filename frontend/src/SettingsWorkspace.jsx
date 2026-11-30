
import { useState } from "react";
import {
  X, UserRound, AudioLines, Palette,
  Brain, FolderOpen, ShieldCheck, Monitor,
  History, Lock, Info, MessageSquare,
  ChevronRight, LogOut, Settings,
  Mic, Volume2, HelpCircle
} from "lucide-react";

import "./SettingsWorkspace.css";

const groups = [
  {
    title: "WORKSPACE",
    items: [
      ["Account", UserRound],
      ["Voice & audio", AudioLines],
      ["Appearance", Palette],
      ["Conversation", MessageSquare],
    ],
  },
  {
    title: "INTELLIGENCE",
    items: [
      ["Personal memory", Brain],
      ["Files & notes", FolderOpen],
      ["Permissions", ShieldCheck],
      ["Automation", Monitor],
    ],
  },
  {
    title: "SYSTEM",
    items: [
      ["Activity", History],
      ["Privacy & security", Lock],
      ["Help", HelpCircle],
      ["About JARVIS", Info],
    ],
  },
];

const permissions = [
  ["Read files", "Read authorized documents", "Allow"],
  ["Modify files", "Create, edit or delete files", "Ask first"],
  ["Access notes", "Retrieve personal notes", "Allow"],
  ["Long-term memory", "Remember conversations and decisions", "Allow"],
  ["Desktop automation", "Operate computer applications", "Ask first"],
  ["Terminal access", "Execute terminal commands", "Ask first"],
  ["Microphone", "Hands-free voice interaction", "Allow"],
  ["Daily planning", "Manage schedules and tasks", "Ask first"],
];

function SettingRow({ title, description, children }) {
  return (
    <div className="sw-setting-row">
      <div className="sw-setting-text">
        <h4>{title}</h4>
        <p>{description}</p>
      </div>
      {children}
    </div>
  );
}

function Toggle({ enabled, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={enabled}
      className={`sw-toggle ${enabled ? "enabled" : ""}`}
      onClick={onChange}
    >
      <span />
    </button>
  );
}

function Pending({ children }) {
  return (
    <div className="sw-pending">
      <Info size={17} />
      <span>{children}</span>
    </div>
  );
}

export default function SettingsWorkspace({
  email,
  status,
  muted,
  onToggleVoice,
  onToggleMuted,
  onLogout,
  loggingOut,
  onClose,
  onOpenChat,
  initialPage = "Account",
}) {
  const [page, setPage] = useState(initialPage);

  const descriptions = {
    Account: "Manage your identity and account.",
    "Voice & audio": "Control how JARVIS listens and responds.",
    Appearance: "Your personal intelligence interface.",
    Conversation: "Continue your conversations with JARVIS.",
    "Personal memory": "Manage what JARVIS will remember about you.",
    "Files & notes": "Connect your personal knowledge.",
    Permissions: "Review your approved authority policies.",
    Automation: "Manage intelligent computer operations.",
    Activity: "Review actions and approvals.",
    "Privacy & security": "Control your personal information.",
    Help: "Learn how to interact with JARVIS.",
    "About JARVIS": "Beyond conversation. Into action.",
  };

  return (
    <div
      className="sw-backdrop"
      onClick={onClose}
    >
      <section
        className="sw-workspace"
        role="dialog"
        aria-label="JARVIS settings"
        onClick={e => e.stopPropagation()}
      >
        <aside className="sw-sidebar">

          <div className="sw-brand">
            <div className="sw-brand-icon">
              <Settings size={20} />
            </div>
            <div>
              <strong>Settings</strong>
              <small>JARVIS Intelligence</small>
            </div>
          </div>

          <nav className="sw-navigation">
            {groups.map(group => (
              <div className="sw-group" key={group.title}>
                <div className="sw-group-title">
                  {group.title}
                </div>

                {group.items.map(([name, Icon]) => (
                  <button
                    key={name}
                    className={
                      `sw-nav-item ${page === name ? "active" : ""}`
                    }
                    aria-current={
                      page === name ? "page" : undefined
                    }
                    onClick={() => setPage(name)}
                  >
                    <Icon size={17} />
                    <span>{name}</span>
                  </button>
                ))}
              </div>
            ))}
          </nav>

          <div className="sw-profile">
            <div className="sw-avatar">
              {email?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="sw-profile-text">
              <strong>Personal account</strong>
              <small>{email}</small>
            </div>
          </div>
        </aside>

        <main className="sw-main">

          <header className="sw-header">
            <div>
              <div className="sw-eyebrow">
                JARVIS / SETTINGS
              </div>
              <h1>{page}</h1>
              <p>{descriptions[page]}</p>
            </div>

            <button
              className="sw-close"
              aria-label="Close settings"
              onClick={onClose}
            >
              <X size={21} />
            </button>
          </header>

          <div className="sw-content">

            {page === "Account" && (
              <>
                <div className="sw-account-card">
                  <div className="sw-large-avatar">
                    {email?.charAt(0).toUpperCase() || "U"}
                  </div>
                  <div>
                    <h3>Personal account</h3>
                    <p>{email}</p>
                    <span className="sw-connected">
                      Signed in
                    </span>
                  </div>
                </div>

                <div className="sw-section-label">
                  ACCOUNT MANAGEMENT
                </div>

                <div className="sw-card">
                  <SettingRow
                    title="Email address"
                    description={email}
                  >
                    <UserRound size={19} />
                  </SettingRow>

                  <SettingRow
                    title="Sign out"
                    description="End your current session."
                  >
                    <button
                      className="sw-danger"
                      disabled={loggingOut}
                      onClick={onLogout}
                    >
                      <LogOut size={15} />
                      {loggingOut ? "Signing out..." : "Sign out"}
                    </button>
                  </SettingRow>
                </div>
              </>
            )}

            {page === "Voice & audio" && (
              <>
                <div className="sw-section-label">
                  VOICE CONTROLS
                </div>

                <div className="sw-card">
                  <SettingRow
                    title="Hands-free voice"
                    description="Activate microphone and voice recognition."
                  >
                    <Toggle
                      label="Hands-free voice"
                      enabled={status !== "off"}
                      onChange={onToggleVoice}
                    />
                  </SettingRow>

                  <SettingRow
                    title="Voice output"
                    description="Allow JARVIS to respond aloud."
                  >
                    <Toggle
                      label="Voice output"
                      enabled={!muted}
                      onChange={onToggleMuted}
                    />
                  </SettingRow>

                  <SettingRow
                    title="Wake word"
                    description="Say this to activate JARVIS."
                  >
                    <span className="sw-value">
                      Hey JARVIS
                    </span>
                  </SettingRow>

                  <SettingRow
                    title="Recognition language"
                    description="Current speech recognition language."
                  >
                    <span className="sw-value">
                      English (India)
                    </span>
                  </SettingRow>

                  <SettingRow
                    title="Current voice state"
                    description="Live voice system status."
                  >
                    <span className="sw-value">
                      {status}
                    </span>
                  </SettingRow>
                </div>
              </>
            )}

            {page === "Appearance" && (
              <div className="sw-card">
                <SettingRow
                  title="Interface theme"
                  description="Minimalistic pure black environment."
                >
                  <span className="sw-value">
                    Obsidian
                  </span>
                </SettingRow>

                <SettingRow
                  title="Neural interface"
                  description="Three-dimensional energy filaments."
                >
                  <span className="sw-value">
                    Neural Energy
                  </span>
                </SettingRow>

                <SettingRow
                  title="Rendering engine"
                  description="Lightweight mathematical 3D projection."
                >
                  <span className="sw-value">
                    Canvas 2D
                  </span>
                </SettingRow>
              </div>
            )}

            {page === "Conversation" && (
              <div className="sw-card">
                <SettingRow
                  title="Conversation workspace"
                  description="View current messages or type a command."
                >
                  <button
                    className="sw-button"
                    onClick={onOpenChat}
                  >
                    Open <ChevronRight size={16} />
                  </button>
                </SettingRow>

                <Pending>
                  Persistent conversation history is planned.
                  Current visible messages are temporary.
                </Pending>
              </div>
            )}

            {page === "Personal memory" && (
              <>
                <Pending>
                  Personal memory is planned but not yet connected.
                  These features are not currently storing your data.
                </Pending>

                <div className="sw-card">
                  {[
                    ["Conversation memory", "Remember everyday discussions."],
                    ["Decision history", "Remember decisions and their context."],
                    ["Personal preferences", "Understand interests and habits."],
                    ["Project memory", "Continue ongoing projects."],
                    ["Daily context", "Maintain continuity across sessions."],
                    ["Memory vault", "Review and delete stored memories."],
                  ].map(([title, description]) => (
                    <SettingRow
                      key={title}
                      title={title}
                      description={description}
                    >
                      <span className="sw-planned">
                        Planned
                      </span>
                    </SettingRow>
                  ))}
                </div>
              </>
            )}

            {page === "Files & notes" && (
              <>
                <Pending>
                  File and notes access requires backend integration.
                  No new computer access has been granted.
                </Pending>

                <div className="sw-card">
                  {[
                    ["Authorized folders", "Choose accessible directories."],
                    ["File intelligence", "Search and understand documents."],
                    ["Personal notes", "Retrieve your personal knowledge."],
                    ["File indexing", "Organize searchable information."],
                  ].map(([title, description]) => (
                    <SettingRow
                      key={title}
                      title={title}
                      description={description}
                    >
                      <span className="sw-planned">
                        Planned
                      </span>
                    </SettingRow>
                  ))}
                </div>
              </>
            )}

            {page === "Permissions" && (
              <>
                <Pending>
                  These are your approved default policies.
                  Backend enforcement is not yet implemented.
                </Pending>

                <div className="sw-section-label">
                  AUTHORITY POLICIES
                </div>

                <div className="sw-card">
                  {permissions.map(
                    ([title, description, permission]) => (
                      <SettingRow
                        key={title}
                        title={title}
                        description={description}
                      >
                        <span className={
                          permission === "Allow"
                            ? "sw-allow"
                            : "sw-ask"
                        }>
                          {permission}
                        </span>
                      </SettingRow>
                    )
                  )}
                </div>
              </>
            )}

            {page === "Automation" && (
              <>
                <Pending>
                  Permission-controlled web automation
                  is under development.
                </Pending>

                <div className="sw-card">
                  <SettingRow
                    title="Desktop operations"
                    description="Operate applications on your computer."
                  >
                    <span className="sw-ask">
                      Ask first
                    </span>
                  </SettingRow>

                  <SettingRow
                    title="Terminal commands"
                    description="Execute approved commands."
                  >
                    <span className="sw-ask">
                      Ask first
                    </span>
                  </SettingRow>

                  <SettingRow
                    title="Multi-step tasks"
                    description="Plan and execute complex workflows."
                  >
                    <span className="sw-planned">
                      Planned
                    </span>
                  </SettingRow>
                </div>
              </>
            )}

            {page === "Activity" && (
              <Pending>
                Activity logging is not connected yet.
                Future computer operations and approvals
                will appear here.
              </Pending>
            )}

            {page === "Privacy & security" && (
              <div className="sw-card">
                <SettingRow
                  title="Account authentication"
                  description="Your existing login and session system."
                >
                  <span className="sw-connected">
                    Available
                  </span>
                </SettingRow>

                <SettingRow
                  title="Individual data isolation"
                  description="Separate each user's conversations and memory."
                >
                  <span className="sw-planned">
                    Planned
                  </span>
                </SettingRow>

                <SettingRow
                  title="Data management"
                  description="Review and delete stored personal information."
                >
                  <span className="sw-planned">
                    Planned
                  </span>
                </SettingRow>
              </div>
            )}

            {page === "Help" && (
              <div className="sw-card">
                <SettingRow
                  title="Activate JARVIS"
                  description="Click the neural sphere and allow microphone access."
                >
                  <Mic size={20} />
                </SettingRow>

                <SettingRow
                  title="Start a conversation"
                  description='Say "Hey JARVIS" followed by your request.'
                >
                  <AudioLines size={20} />
                </SettingRow>

                <SettingRow
                  title="Return to standby"
                  description='Say "go to sleep" or "stop listening".'
                >
                  <Volume2 size={20} />
                </SettingRow>
              </div>
            )}

            {page === "About JARVIS" && (
              <>
                <div className="sw-about">
                  <h2>J A R V I S</h2>
                  <p>Beyond conversation. Into action.</p>
                  <small>Personal Intelligence System</small>
                </div>

                <div className="sw-card">
                  <SettingRow
                    title="Development status"
                    description="Personal AI assistant prototype."
                  >
                    <span className="sw-value">
                      In development
                    </span>
                  </SettingRow>

                  <SettingRow
                    title="Technology"
                    description="Python, React, FastAPI and Ollama."
                  />
                </div>
              </>
            )}

          </div>
        </main>
      </section>
    </div>
  );
}
