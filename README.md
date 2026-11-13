# CBT Examination & Live Proctoring Platform

> An enterprise‑grade, high‑concurrency Computer‑Based Testing (CBT) and real‑time proctoring engine. Designed for standardized national‑level examinations (JEE, NEET, MHT‑CET) with a distinctive **"Vintage Technical Instrument & Academic Journal"** aesthetic.

---

## Quick Start

Follow these steps to set up and run the platform locally on your machine.

### 1. Prerequisites

- **Node.js**: v20+ (LTS) installed – see [nodejs.org](https://nodejs.org)
- **PostgreSQL**: v15+ installed and running locally on port `5432` – see [postgresql.org](https://www.postgresql.org)
- **Git**: Installed and available in `PATH`
- **pnpm** (optional but recommended): Fast package manager – `npm i -g pnpm`
- **Docker** (optional): For containerised DB or CI pipelines

### 2. Installation

Clone the repository and install all dependencies (root, `client`, and `server` workspaces):

```bash
git clone https://github.com/rajatkolhapure/cbt-core.git
cd cbt-core
npm install
```

### 3. Configure Environment Variables

Copy the example environment file into `server/.env`:

```bash
# Windows
copy server\.env.example server\.env

# macOS / Linux
cp server/.env.example server/.env
```

Open `server/.env` and fill in the values for your environment:

```env
# Database (PostgreSQL)
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/cbt_db?schema=public"

# Auth
JWT_SECRET="dev-secret-key-change-in-production"

# Server
PORT=8080
HOST="0.0.0.0"
CLIENT_URL="http://localhost:8080"

# Webhook integrations (optional)
DISCORD_WEBHOOK_URL="https://discord.com/api/webhooks/your_webhook_id/your_token"
SLACK_WEBHOOK_URL="https://hooks.slack.com/services/T00/B00/XXXX"
GENERIC_WEBHOOK_URL="https://api.externalproctor.com/v1/integrity-events"
WEBHOOK_SECRET="super-secret-hmac-key"
GENERIC_WEBHOOK_HEADERS='{"Authorization": "Bearer sample_token_123"}'
```

### 4. Initialize Database & Seed Demo Data

Create the database tables and populate standard mock exams, questions, and test accounts:

```bash
# 1. Generate Prisma Client
npm run db:generate

# 2. Apply schema migrations
npm run db:migrate

# 3. Seed demo exams, subjects, questions, and test users
npm run db:seed
```

> **Tip**: Run `npm run db:studio` to open **Prisma Studio** – a GUI for browsing and editing database records.

### 5. Build & Launch

**Production** – build the React client and serve everything on port **8080**:

```bash
npm run start
```

**Development** – run the client (Vite HMR) and server (tsx watch) concurrently:

```bash
npm run dev
```

| Mode | URL |
|---|---|
| Production / served | http://localhost:8080 |
| Vite dev server (client only) | http://localhost:5173 |

### 6. Run Tests

```bash
npm test
```

---

## Pre‑Configured Test Accounts

| Role | Name | Email | Password | Details |
|---|---|---|---|---|
| **Chief Proctor / Admin** | Rajat Kolhapure | `admin@cbt.com` | `admin123` | Full administrative control, live proctoring terminal |
| **Student 1** | Priya Sharma | `student@cbt.com` | `student123` | Roll No: `CET-2026-0001` |
| **Student 2** | Parth Jagdale | `student@cbt.com` | `student123` | Roll No: `CET-2026-0004` |

> **Notice**: Public user self‑registration is strictly disabled. New candidates must be created by the administrator.

---

## System Architecture

```text
cbt/
├── client/                     # Frontend (React 18, TypeScript, Vite, Tailwind v4)
│   ├── src/
│   │   ├── components/exam/    # Stopwatch Header, Folder Tabs, Paper Canvas, Palette
│   │   ├── hooks/              # useExamTimer, useExamIntegrity, useNetworkStatus
│   │   ├── pages/admin/        # LiveMonitoringPage (Dual‑Mode Telemetry Terminal)
│   │   ├── pages/exam/         # ExamPage (Fullscreen Secured Canvas)
│   │   └── services/           # hardwareTelemetry.ts (WebGL & VM Fingerprinting)
│   └── dist/                   # Built production static assets
├── server/                     # Backend (Node.js, Express, TypeScript, Prisma)
│   ├── prisma/                 # DB schema & seed scripts
│   │   ├── schema.prisma       # Database models & enums
│   │   └── seed.ts             # Demo database seeder
│   └── src/
│       ├── controllers/        # Auth, Admin, Attempt, Exam, Proctoring
│       ├── routes/             # API routes under /api/*
│       └── services/           # admin.service, attempt.service, auth.service
├── .antigravity/               # AI‑agent rules & design tokens
│   └── rules.md                # Shared coding standards
├── START_CBT.bat               # 1‑Click launcher (Server + Tunnel + Browser)
├── STOP_CBT.bat                # 1‑Click shutdown
└── package.json                # Workspace configuration
```

---

## Core Capabilities & Features

1. **Single‑Port Architecture**:
   - Both the API and static React frontend run on **port 8080** for zero‑CORS issues and instant Cloudflare tunnelling.
2. **Strict Anti‑Cheat & 5‑Minute Absence Auto‑Submit**:
   - Enforces fullscreen mode.
   - If a candidate leaves the exam window (`WINDOW_BLUR`, tab switch, minimisation), a **5‑minute (300 s) countdown overlay** activates.
   - Returning within 5 minutes cancels the timer; otherwise the exam auto‑submits.
   - Suppresses DevTools (`F12`, `Ctrl+Shift+I`, `Ctrl+U`), copy/paste, drag, and context menu.
   - Tracks cursor coordinates to detect mouse‑teleportation (host‑guest VM switching).
3. **Pre‑Exam Hardware & VM Fingerprinting**:
   - Executes immediately post‑login.
   - Inspects WebGL unmasked renderer strings against known hypervisors (`virtualbox`, `vmware`, `qemu`, `swiftshader`, …).
   - Captures screen geometry, multi‑monitor configuration, CPU cores, and device memory.
4. **Dual‑Mode Live Proctoring Terminal (`/admin/live`)**:
   - **Mode 1 (Command Center)**: High‑density card grid for monitoring large cohorts with live progress bars and LED status indicators.
   - **Mode 2 (Personal Focus)**: 1‑on‑1 deep‑dive with live answer heat‑map matrix, chronological integrity stream, custom warning dispatch, time extension (`+5` to `+30` min), and force termination.
5. **Real‑Time Analytics & Reporting**:
   - Automatic generation of integrity logs, attempt statistics, and exam‑level dashboards.
   - Exportable CSV/JSON reports for offline review.

---

## Repository

This project is maintained at:

- **GitHub**: https://github.com/rajatkolhapure/cbt-core
- **Branch**: `main`
- **Clone URL**: `https://github.com/rajatkolhapure/cbt-core.git`

Pull requests and issues should be opened against the `main` branch.

---
