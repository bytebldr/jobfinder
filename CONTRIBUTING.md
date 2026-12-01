# Contributing to JobFinder

Thank you for contributing to **JobFinder**. Whether you are improving the React/Astryx UI, extending the Electron/Android shells, or refining the JobScrap integration, please follow the guidelines below.

---

## Development Setup

### Prerequisites

- **Node.js**: `v20+`
- **Python**: `3.10+` (for the local JobScrap v0.5 backend)
- **Android Studio / JDK 17+** (optional, for building the Capacitor Android APK)

### 1. Fork & Clone

```bash
git clone https://github.com/bytebldr/jobfinder.git
cd jobfinder
```

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### 3. Backend Setup (JobScrap v0.5.0-alpha)

```bash
cd backend
pip install -r requirements.txt
cd jobscrap
python -m uvicorn api:app --host 0.0.0.0 --port 8000 --reload
```

---

## Architecture Overview

- **`frontend/src/adapters/`**: Direct-to-company ATS adapters (`greenhouse`, `ashby`, `lever`, `smartrecruiters`, `workday`) with offline fallback.
- **`frontend/src/components/`**: Application views (`SearchView`, `FoundJobsView`, `TrackerView`, `ProfileView`, `SettingsView`) built with `@astryxdesign/core`, `@astryxdesign/theme-neutral`, Tailwind CSS v4, and Lucide icons.
- **`frontend/src/db/`**: Local-first IndexedDB storage via Dexie.js.
- **`frontend/src/store/`**: Zustand state stores (`useUIStore`, `useDiscoveredJobsStore`).
- **`backend/jobscrap/`**: Embedded `bytebldr/jobscrap` v0.5.0-alpha FastAPI service, 3,197+ company catalog (`SQLite FTS5`), and ATS extraction engines.

---

## Verification Before Opening a Pull Request

1. **Frontend TypeScript & Production Build**:
   ```bash
   cd frontend
   npm run build
   ```
2. **Backend Unit & Integration Tests**:
   ```bash
   cd backend/jobscrap
   python -m unittest discover tests
   ```
3. **UI/UX Checklist**:
   - Verify both **Dark** and **Light** themes have clear contrast (`>= 4.5:1`).
   - Avoid rainbow gradients, heavy drop shadows, or emoji in navigation/controls.
   - Use `tabular-nums` for metrics, counts, and dates.

---

## Pull Request Process

1. Create a descriptive branch (`feat/company-explorer` or `fix/ats-salary-parser`).
2. Keep changes focused and minimal.
3. Include a summary of what changed and how it was verified.
4. Ensure no personal data, API keys, or local build artifacts (`frontend/dist`, `frontend/release`, `*.db`) are committed.
