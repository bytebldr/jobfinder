# Security Policy

## Supported Versions

Security updates are applied to the active release branch:

| Version | Supported |
|---|---|
| `v0.0.x` (`master`) | Yes |

---

## Architecture & Built-In Security Controls

1. **100% Local-First Data Storage**:
   - Candidate profiles, resumes, API keys, and job application records are stored exclusively in browser/device **IndexedDB** (`Dexie.js`) and `localStorage`.
   - Zero telemetry or cloud tracking is transmitted by JobFinder.
2. **Android Native OTA Download Allowlist (`frontend/android/.../MainActivity.java`)**:
   - In-app APK updates strictly validate download and redirect URLs against `https://github.com/bytebldr/jobfinder/` and `https://objects.githubusercontent.com/`.
3. **SSRF & SQL Injection Protection in JobScrap (`backend/jobscrap/`)**:
   - Outbound ATS resolution (`is_safe_url()`) blocks private, loopback, link-local (`169.254.169.254`), and multicast IP ranges.
   - All SQLite FTS5 catalog queries and `JobStore` operations use parameterized bind variables.
4. **Electron & Web Hardening**:
   - Electron runs with `nodeIntegration: false`, `contextIsolation: true`, and `sandbox: true`.
   - Production web headers (`vercel.json`) enforce `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, and `Referrer-Policy`.

---

## Reporting a Vulnerability

If you discover a security vulnerability:

1. **Do not** open a public GitHub issue with exploit details.
2. Report it privately via **GitHub Security Advisories** ("Report a vulnerability" under the repository's **Security** tab at `https://github.com/bytebldr/jobfinder/security`).
3. Include:
   - Affected component/file and a clear description of the issue.
   - Minimal reproduction steps.
   - Potential impact.

### Response Timeline

- **Acknowledgment**: Within 48 hours.
- **Triage & Assessment**: Within 5 business days.
- **Resolution**: A fix will be prepared and coordinated prior to public disclosure.
