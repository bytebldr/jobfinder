# JobFinder v0.0.1 — Direct-to-Company Job Finder & ATS Resume Studio

[![Release](https://img.shields.io/github/v/release/bytebldr/jobfinder?color=06B6D4&label=Latest%20Release)](https://github.com/bytebldr/jobfinder/releases/latest)
[![Android APK](https://img.shields.io/badge/Download-Android%20APK-3DDC84?logo=android&logoColor=white)](https://github.com/bytebldr/jobfinder/releases/latest)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-8.1-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![Astryx](https://img.shields.io/badge/Design-Astryx%20%2B%20Graphite-171717)](https://github.com/bytebldr/jobfinder)
[![Dexie.js](https://img.shields.io/badge/Dexie.js-IndexedDB%20100%25%20Private-059669)](https://dexie.org)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-CSS%20v4-38BDF8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![License](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)

**JobFinder** is a fast, local-first career operating system powered by **[JobScrap v0.5.0-alpha](https://github.com/bytebldr/jobscrap)**. Query official corporate career portals directly across **Greenhouse, Ashby HQ, Lever, SmartRecruiters, and Workday CX** (`3,197+` pre-indexed employers), craft ATS-compliant single-column resumes with an in-browser LaTeX editor, and track applications with complete local privacy in both Dark and Light Graphite themes.

---

## ⚡ Quick Download

📱 **Android APK & Windows Desktop**: Download the latest installable builds from [GitHub Releases](https://github.com/bytebldr/jobfinder/releases/latest).  
💻 **Web / Local**: Clone and run locally in under 2 minutes with complete offline IndexedDB persistence.

---

## 🌟 Key Features

### 🔍 1. Direct-to-Company ATS Career Scanner (`JobScrap v0.5.0-alpha`)
- **Direct Official Career Portal Extraction**: Queries native ATS APIs across **3,197+ pre-indexed employers** (SQLite FTS5 BM25):
  - 🌱 **Greenhouse** (Board JSON API)
  - ⚡ **Ashby HQ** (GraphQL `ApiJobBoardWithTeams`)
  - 🔗 **Lever** (Postings v0 JSON API)
  - 🌐 **SmartRecruiters** (Postings v1 REST API)
  - 🏢 **Workday CX** (Career Experience REST API)
  - 🔍 **Autonomous Career Resolver**: Fingerprints unlisted company domains to detect their ATS automatically.
- **100% Verified Official URLs**: Every returned job links directly to the employer's official application form.
- **Unified Command Center**: Select custom target roles, input any city/remote location, and stream results in parallel with real-time scan progress.
- **Industry Presets**: One-click toggling between **⚡ Tech & Engineering** and **💼 Business & Operations**.

---

### 📄 2. Jake's ATS Resume Studio & In-Browser LaTeX Editor
- **Jake's Resume Standard**: Pixel-perfect rendering of the battle-tested single-column ATS resume layout preferred by FAANG/top tech recruiters.
- **WYSIWYG Paper Preview**: Real-time A4 visual paper preview with reactive data binding to your candidate profile.
- **Live In-Browser LaTeX (`.tex`) Editor**:
  - 📋 **Copy LaTeX Code** for instant import into Overleaf.
  - 📥 **Download `.tex` File** for local compilation.
  - 🖨️ **Print & Export to PDF** directly from your browser.
  - ✨ **AI Resume Tailoring**: Automatically optimize bullet points for target job descriptions using STAR methodology.

---

### 🔒 3. 100% Local-First Data Privacy (Zero Cloud Dependency)
- **Browser-Sandboxed Database**: Powered by **Dexie.js (IndexedDB)**. Your profile details, resumes, and application tracking data remain strictly on your device.
- **Zero Pre-Seeded Tracking**: Clean template profile with zero hardcoded tracking. Anyone cloning the repository starts with a completely private blank slate.
- **JSON Backup & Restore**: Export your full job application pipeline and profile into encrypted/portable JSON with 1-click import.

---

### 📱 4. Native Android Application
- **Capacitor Android Core**: Touch-optimized interface featuring centered mobile headers, haptic feedback, and a bottom glassmorphic dock.
- **Sleek Dark Brand Identity**: High-contrast OLED black theme with white and electric cyan briefcase icons.
- **Direct In-App OTA Update Checker**: Seamlessly detects new GitHub releases and downloads updates internally.

---

### 🤖 5. Multi-Provider AI Hub
Connect any AI provider of your choice for resume tailoring and cover letter drafting:
- ⚡ **Google Gemini** (Gemini 2.0 Flash / 1.5 Flash)
- 🔀 **OpenRouter** (DeepSeek R1, Llama 3.3, Qwen)
- 🟢 **NVIDIA NIM** (Llama 3.1 405B / Nemotron)
- ⚡ **Groq Cloud** (Ultra-fast Llama 3.3 70B Versatile)
- 🧠 **DeepSeek** (DeepSeek Chat & Reasoner)
- 🔮 **Mistral AI**, **OpenAI**, or local **Ollama** models.

---

## 🛠️ Architecture & Tech Stack

```
jobfinder/
├── frontend/                  # React 19 + Vite + Tailwind v4 + Astryx + Capacitor + Electron
│   ├── src/
│   │   ├── adapters/          # Direct ATS engine adapters (Greenhouse, Ashby, Lever, SmartRecruiters, Workday)
│   │   ├── components/        # SearchView, FoundJobsView, TrackerView, ProfileView, SettingsView
│   │   ├── db/                # Dexie.js local IndexedDB schema
│   │   ├── store/             # Zustand stores for reactive state
│   │   └── utils/             # Backend client, OTA updater, LaTeX generator, SEO helpers
│   ├── android/               # Native Android project with Gradle wrapper
│   └── electron/              # Windows Desktop Electron shell
│
└── backend/jobscrap/          # JobScrap v0.5.0-alpha Direct Career Engine (FastAPI + SQLite FTS5)
    ├── api.py                 # REST API (/health, /stats, /companies, /search, /sync, /export)
    └── jobscrap/              # Core engines, 3,197+ company catalog, resolver, dedup, JobStore
```

---

## 🚀 Quickstart Guide

### Prerequisites
- **Node.js**: `v20+`
- **Python**: `3.10+` (optional, for local scraper backend)

### 1. Clone the Repository
```bash
git clone https://github.com/bytebldr/jobfinder.git
cd jobfinder
```

### 2. Launch the Frontend
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser.

### 3. Launch the JobScrap v0.5 Backend (Optional for Live Direct-to-Company ATS Scraping)
```bash
cd backend/jobscrap
python -m uvicorn api:app --host 0.0.0.0 --port 8000 --reload
```

---

## 📱 Building the Android APK

```bash
cd frontend
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```
The output APK will be generated at `frontend/android/app/build/outputs/apk/debug/app-debug.apk`.

---

## 🤝 Contributing & Security

- **Contributing**: See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, architecture notes, UI/UX standards, and pull request guidelines.
- **Security**: See [SECURITY.md](SECURITY.md) for local-first privacy guarantees, built-in safeguards, and vulnerability reporting.
- **Issues**: Feel free to check the [issues page](https://github.com/bytebldr/jobfinder/issues).

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
