# Security Policy

## Supported Versions

Security updates are applied to the active release line on `master`:

| Version | Supported |
|---|---|
| `v0.0.x` (`master`) | Yes |
| Legacy releases (`< v0.0.1`) | No (decommissioned) |

---

## Built-In Security & Privacy Controls

### 1. Local-First Data Isolation

- Candidate profiles, resumes, AI provider API keys, and job application records are stored exclusively on the user's device in **IndexedDB** (`Dexie.js`) and `localStorage`.
- JobFinder collects zero telemetry, analytics, or cloud user tracking.

### 2. Backend SSRF & SQL Injection Safeguards (`backend/jobscrap/`)

- **SSRF Protection (`jobscrap/core/session.py`)**: `is_safe_url()` restricts outbound requests to `http` and `https` schemes and blocks private (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), loopback (`127.0.0.0/8`, `::1`), link-local/cloud metadata (`169.254.169.254`), and multicast IP ranges.
- **Parameterized SQL**: All SQLite FTS5 catalog searches (`jobscrap/catalog/registry.py`) and `JobStore` queries (`jobscrap/storage/store.py`) use parameterized bind variables with zero raw string interpolation.

### 3. Desktop & Web Hardening

- **Electron (`frontend/electron/main.cjs`)**: Runs with `nodeIntegration: false`, `contextIsolation: true`, and `sandbox: true`. External links are opened in the system browser rather than inside the application window.
- **HTTP Security Headers (`vercel.json`)**: Enforces `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, `Referrer-Policy`, and `Permissions-Policy`.
- **LaTeX Escaping (`ResumePreview.tsx`)**: Escapes LaTeX reserved characters (`\`, `&`, `%`, `$`, `#`, `_`, `{`, `}`, `~`, `^`) when generating `.tex` output from user profile fields.

---

## Reporting a Vulnerability

If you discover a security vulnerability (such as an SSRF bypass, XSS/injection vector, Electron sandbox escape, or credential exposure):

1. **Do not** open a public GitHub issue with exploit details.
2. Report it privately using **GitHub Security Advisories** ("Report a vulnerability" under the **Security** tab at `https://github.com/bytebldr/jobfinder/security`).
3. Include in your report:
   - Affected component, file path, and symbol/endpoint.
   - Minimal reproduction steps or proof-of-concept.
   - Potential security impact.

### Response Timeline

- **Acknowledgment**: Within 48 hours of receipt.
- **Triage & Assessment**: Within 5 business days.
- **Fix & Disclosure**: A patched commit and release will be prepared and coordinated with the reporter prior to public disclosure.
