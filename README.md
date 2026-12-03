
<div align="center">

<img src="frontend/public/jarvis.svg" width="90" alt="JARVIS Logo"/>

# J A R V I S

### Beyond conversation. Into action.

**A personalized AI assistant designed to understand, adapt and act.**

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Ollama](https://img.shields.io/badge/Ollama-000000?style=for-the-badge&logo=ollama&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)

![Status](https://img.shields.io/badge/Status-Active%20Development-orange?style=flat-square)
![Platform](https://img.shields.io/badge/Platform-Windows-blue?style=flat-square)

[Overview](#overview) •
[Features](#current-features) •
[Architecture](#system-architecture) •
[Installation](#installation) •
[Roadmap](#development-roadmap)

</div>

---

## Overview

JARVIS began with a simple question:

**What if an AI assistant could do more than just answer questions?**

JARVIS is an evolving personal intelligence system that aims to bridge the gap between conversational artificial intelligence and practical computer automation.

Unlike conventional assistants with a fixed identity, JARVIS allows users to create their own personalized AI by choosing its name during registration.

The project combines natural voice interaction, local AI models, an interactive neural interface, secure account management and desktop automation.

The long-term vision is to build an assistant that understands individual preferences, remembers meaningful information and performs useful actions within user-authorized boundaries.

JARVIS is currently an early-stage development project and is not yet a production-ready service.

---

## Current Features

### Personalized AI Identity

- Choose your own assistant name during registration.
- Personalized interface and conversation experience.
- Dynamic wake-word recognition.
- Assistant identity stored in the account database.
- Backend restrictions against unauthorized name changes.
- Individual user accounts.

### Neural Intelligence Interface

- Interactive neural energy sphere.
- Dynamic listening, thinking and speaking animations.
- Minimal dark interface.
- Professional split-screen authentication page.
- Dedicated settings workspace.
- Responsive web interface.

### Conversational Intelligence

- Natural conversations powered by local AI models.
- Hands-free voice interaction.
- Personalized AI system prompts.
- Context-aware follow-up conversations.
- Spoken responses.
- Separate temporary conversation context.
- Conversation reset.

### Desktop Automation

Available through the original Windows desktop application:

- Open supported desktop applications.
- Capture screenshots.
- Search for files.
- Read supported document formats.
- Explain Python source files.
- Perform supported voice-controlled computer actions.

Web-based desktop automation is currently under development.

### Account and Security

- User registration and authentication.
- Argon2id password hashing.
- SQLite account database.
- Session-based authentication.
- Authenticated web chat endpoints.
- Persistent assistant identity.
- Logout and session management.

---

## Personalized Intelligence

JARVIS is the platform.

Your assistant's identity is yours.

For example:

| User | Assistant Name | Wake Word |
| --- | --- | --- |
| User A | Nova | Hey Nova |
| User B | Friday | Hey Friday |
| User C | Jarvis | Hey Jarvis |

Each account retains its own registered assistant identity.

Direct name changes are restricted. An administrator-approved name-change request system is planned for a future release.

---

## System Architecture

```mermaid
flowchart TD
    U[User] --> R[React Web Interface]

    R --> V[Voice Recognition]
    R --> N[Neural Energy Sphere]
    R --> S[Settings Workspace]
    R --> A[Authentication]

    A --> B[FastAPI Backend]
    R --> B

    B --> DB[(SQLite Account Database)]
    B --> I[Personalized AI Identity]
    I --> O[Ollama Local AI Model]

    O --> B
    B --> R
    R --> T[Speech Synthesis]

    D[Windows Desktop Assistant] --> O
    D --> F[File Intelligence]
    D --> M[Supported Desktop Actions]
```

The web interface and original desktop assistant share local AI capabilities while maintaining separate conversation flows.

---

## Technology Stack

| Technology | Purpose |
| --- | --- |
| Python | Core assistant and desktop automation |
| FastAPI | Backend API |
| React | Web user interface |
| Vite | Frontend development and build system |
| JavaScript | Interface logic and animations |
| Ollama | Local AI model execution |
| Gemma | Conversational intelligence |
| SQLite | Account and identity storage |
| Argon2id | Password hashing |
| Web Speech API | Browser voice interaction |
| SpeechRecognition | Desktop voice recognition |
| Git and GitHub | Version control |

---

## Project Structure

```text
JARVIS/
│
├── backend/
│   ├── api.py
│   └── accounts.py
│
├── frontend/
│   ├── public/
│   │   └── jarvis.svg
│   │
│   └── src/
│       ├── App.jsx
│       ├── App.css
│       ├── AuthPage.jsx
│       ├── AuthPage.css
│       ├── AuthGate.jsx
│       ├── NeuralCore.jsx
│       ├── NeuralEnergyCore.jsx
│       ├── SettingsWorkspace.jsx
│       ├── SettingsWorkspace.css
│       └── useJarvisVoice.js
│
├── tests/
├── main.py
├── brain.py
├── voice.py
├── config.py
├── system_actions.py
├── file_manager.py
├── file_explainer.py
├── requirements.txt
└── README.md
```

---

## Installation

### Prerequisites

- Windows
- Python 3.12
- Node.js and npm
- Git
- Ollama
- Microphone for voice interaction
- Internet connection for supported speech recognition services

### 1. Clone the repository

```powershell
git clone https://github.com/s1w2e3t4/JARVIS.git
cd JARVIS
```

### 2. Configure the Python environment

```powershell
python -m venv jarvisenv
.\jarvisenv\Scripts\python.exe -m pip install -r requirements.txt
```

### 3. Install the AI model

Install Ollama from:

https://ollama.com

Download the model:

```powershell
ollama pull gemma3:1b
```

Ensure Ollama is running before starting the assistant.

### 4. Install frontend dependencies

```powershell
npm.cmd --prefix frontend install
```

### 5. Start the backend

Open a PowerShell terminal in the project root:

```powershell
.\jarvisenv\Scripts\python.exe -m uvicorn backend.api:app --reload
```

Backend:

```text
http://127.0.0.1:8000
```

### 6. Start the frontend

Open a separate terminal in the project root:

```powershell
npm.cmd --prefix frontend run dev
```

Open the following URL in a supported browser:

```text
http://localhost:5173
```

Create an account, choose your assistant's name and explore the interface.

---

## Desktop Assistant

The original Python desktop assistant can also be launched independently.

```powershell
.\jarvisenv\Scripts\python.exe main.py
```

Example desktop commands:

- "Jarvis, open Notepad."
- "Jarvis, open Calculator."
- "Jarvis, take a screenshot."
- "Jarvis, search for main.py."
- "Jarvis, explain artificial intelligence."
- "Goodbye, Jarvis."

The original desktop assistant currently uses the JARVIS wake word.

---

## Development Roadmap

### Core Foundation

- [x] Python desktop voice assistant
- [x] Local AI model integration
- [x] Supported desktop automation
- [x] FastAPI backend
- [x] React web interface
- [x] Neural energy sphere
- [x] User authentication
- [x] Professional settings workspace
- [x] Personalized AI identities
- [x] Dynamic wake-word recognition
- [x] Authenticated web conversations

### Personal Intelligence

- [ ] Individual user permission authorization
- [ ] Backend permission enforcement
- [ ] Persistent conversation history
- [ ] Long-term personal memory
- [ ] Context-aware personal assistance
- [ ] Intelligent file and document management
- [ ] Personal notes integration
- [ ] Everyday planning and decision assistance

### Administration and Security

- [ ] Administrator dashboard
- [ ] Assistant name-change approval system
- [ ] Support and complaint management
- [ ] Permission activity logs
- [ ] Advanced account security
- [ ] Personal data management controls

### Advanced Automation

- [ ] Secure desktop companion for web users
- [ ] Intelligent multi-step task execution
- [ ] Permission-controlled terminal access
- [ ] Context-aware computer automation
- [ ] Proactive assistance
- [ ] Cross-device intelligence

### Release Milestones

- [x] Initial desktop prototype
- [x] Web interface prototype
- [x] Personalized assistant development
- [ ] Private beta
- [ ] Public beta
- [ ] Stable production release

---

## Privacy and Security

JARVIS is being developed with the principle that users should control what their AI assistant can access.

The planned permission system will allow users to independently select their preferred access policies for:

- Files and documents
- File modification
- Personal notes
- Long-term memory
- Desktop automation
- Terminal access
- Microphone access
- Daily planning

No personal access should be automatically authorized.

The local AI model runs through Ollama. However, speech recognition may use external browser or recognition services and may require an internet connection.

Current limitations:

- Web conversation context is temporary.
- Long-term memory is not yet implemented.
- The permission settings are not yet enforced by the backend.
- Administrator approval workflows are under development.
- Web-based desktop automation is not yet available.
- Production deployment requires additional security testing and hardening.

---

## Testing

Run the available Python automated tests:

```powershell
.\jarvisenv\Scripts\python.exe -m unittest discover -s tests -v
```

Check the frontend production build:

```powershell
npm.cmd --prefix frontend run build
```

Manual testing covers voice interaction, supported desktop actions, authentication, interface behavior and personalized assistant identity.

Full regression and production security testing remain part of ongoing development.

---

## Project Vision

The goal of JARVIS is not simply to build another chatbot.

It is to explore how artificial intelligence can become a more personal, practical and interactive part of everyday computing.

An assistant that understands.

An assistant that adapts.

An assistant that acts with permission.

---

## Developer

Developed by an independent computer science student exploring artificial intelligence, software engineering and intelligent automation.

**GitHub:** [s1w2e3t4](https://github.com/s1w2e3t4)

Feedback, ideas and constructive suggestions are welcome.

---

<div align="center">

### J A R V I S

**Beyond conversation. Into action.**

Built with curiosity. Evolving with every iteration.

If you find this project interesting, consider giving the repository a star.

</div>
