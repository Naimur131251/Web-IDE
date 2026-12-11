<div align="center">

# ⚡ Web IDE

**A full-featured, browser-based code editor — write, run, preview, and share code without installing anything.**

Built with **Next.js 16**, **TypeScript**, and the **Monaco Editor** (the same engine powering VS Code).

[![Live Demo](https://img.shields.io/badge/Live%20Demo-naimur--web--ide.vercel.app-00c853?style=for-the-badge&logo=vercel&logoColor=white)](https://naimur-web-ide.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js%2016-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Monaco Editor](https://img.shields.io/badge/Monaco%20Editor-007ACC?style=for-the-badge&logo=visualstudiocode&logoColor=white)](https://microsoft.github.io/monaco-editor/)
[![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com)


[🚀 Live Demo](https://naimur-web-ide.vercel.app) • [✨ Features](#-features) • [🛠️ Tech Stack](#️-tech-stack) • [⚡ Quick Start](#-getting-started) • [🗺️ Roadmap](#️-roadmap)

</div>

---

## ✨ Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>📝 Pro Code Editor</h3>
      <ul>
        <li><b>Monaco Core:</b> Syntax highlighting, minimap, IntelliSense, hover info & go-to-definition</li>
        <li><b>File Explorer:</b> Nested folders with create, rename, and delete actions</li>
        <li><b>Smart Tooling:</b> In-browser Prettier formatting & real-time ESLint squiggles</li>
        <li><b>Templates:</b> Blank, HTML/CSS/JS, Python, C++, and React starters</li>
        <li><b>Themes & Settings:</b> Dark/light mode, custom font sizes, word wrap & tab sizes</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>▶️ Instant Run & Live Preview</h3>
      <ul>
        <li><b>Multi-Language Runner:</b> Run JS (Web Worker), Python, C, C++, and Java with <code>stdin</code> support</li>
        <li><b>Live Web Preview:</b> Real-time HTML/CSS/JS rendering with console forwarding</li>
        <li><b>Responsive Testing:</b> Toggle between Desktop, Tablet, and Mobile viewports</li>
        <li><b>React Playground:</b> Instant JSX/TSX preview with local component imports and live reload</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>☁️ Projects, Cloud & Sharing</h3>
      <ul>
        <li><b>Zero-Friction Guest Mode:</b> Start coding immediately with browser auto-save</li>
        <li><b>Cloud Sync:</b> Email/password accounts backed by MongoDB</li>
        <li><b>Share & Fork:</b> Public read-only share links & one-click project forking</li>
        <li><b>Import / Export:</b> Import any public GitHub repo or download/upload ZIPs</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🔐 Security, Terminal & PWA</h3>
      <ul>
        <li><b>Isolated Terminal:</b> Real <code>xterm.js</code> shell running in sandboxed Docker containers</li>
        <li><b>Version Control:</b> Track file diffs, commit snapshots & restore history</li>
        <li><b>Encrypted Secrets:</b> Project env variables injected via <code>process.env</code> & <code>window.__ENV__</code></li>
        <li><b>Mobile Ready:</b> Responsive drawer layout & installable PWA with offline support</li>
      </ul>
    </td>
  </tr>
</table>

---

## ⌨️ Keyboard Shortcuts

<details>
<summary><b>Click to expand essential IDE shortcuts</b></summary>
<br>

| Shortcut | Action |
| :--- | :--- |
| <kbd>Ctrl</kbd> + <kbd>P</kbd> | Quick open file |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> | Open Command Palette |
| <kbd>Ctrl</kbd> + <kbd>B</kbd> | Toggle file explorer sidebar |
| <kbd>Ctrl</kbd> + <kbd>`</kbd> | Toggle bottom terminal / problems panel |
| <kbd>Ctrl</kbd> + <kbd>Enter</kbd> | Run current code |
| <kbd>Shift</kbd> + <kbd>Alt</kbd> + <kbd>F</kbd> | Format document with Prettier |

</details>

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend Framework** | Next.js 16 (App Router), React 19, TypeScript |
| **UI & Styling** | Tailwind CSS v4, Lucide Icons |
| **Code Engine** | Monaco Editor, Prettier (Standalone), ESLint (Browser), Sucrase (JSX) |
| **Auth & Database** | Better Auth (Email/Password), MongoDB |
| **Sandboxed Terminal** | xterm.js, Socket.io, node-pty, Docker (Separate Microservice) |

---

## ⚡ Getting Started

### 1. Clone & Install
```bash
git clone https://github.com
cd web-ide
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env.local
```

<details>
<summary><b>📋 View Environment Variables Reference</b></summary>
<br>

> **Note:** Guest mode works right out of the box without configuring any variables!

| Variable | Requirement | Description |
| :--- | :---: | :--- |
| `MONGODB_URI` | Auth / Cloud | MongoDB connection string |
| `MONGODB_DB` | Optional | Database name (default: `web_ide_db`) |
| `BETTER_AUTH_SECRET` | Auth / Cloud | Random secret key for auth sessions |
| `BETTER_AUTH_URL` | Production | Your deployed production URL |
| `NEXT_PUBLIC_TERMINAL_URL` | Terminal | URL of the separate Docker terminal server |
| `TERMINAL_SECRET` | Terminal | Shared secret key with the terminal server |
| `GITHUB_TOKEN` | Optional | Increases GitHub repo import API rate limits |
| `CODE_RUNNER_URL` | Optional | Self-hosted Piston code execution runner URL |

</details>

### 3. Start Development Server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser to start coding!

---

## 🚀 Deployment

* **Frontend (Web App):** Deploy directly to **Vercel**. Set the root directory to this folder and add your environment variables in the Vercel dashboard.
* **Terminal Server:** The real-time terminal is a standalone Node.js service requiring a VPS with Docker installed. Refer to the terminal server's `README.md` for container setup.

---

## 🗺️ Roadmap

- [x] Multi-language code execution & live React/Web preview
- [x] GitHub repo importer & ZIP export
- [x] Sandboxed Docker terminal & encrypted environment secrets
- [ ] 🤖 Built-in AI coding assistant
- [ ] 👥 Real-time multiplayer live collaboration
- [ ] 🔄 Direct GitHub push via OAuth

---

<div align="center">

### 👨‍💻 Author

**MD Naimur Rahman (Coder)**

*If you like this project, consider giving it a ⭐ on GitHub!*

</div>
