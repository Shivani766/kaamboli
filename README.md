# KaamBoli — Voice-First Construction Site Management

KaamBoli is a multi-user construction project management app for site supervisors and contractors. Register an account, create private projects, manage project workers and records, and use Hindi, Hinglish, or English voice commands to prepare site updates. Voice-created records always require review and explicit confirmation before they are saved.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Requirements](#requirements)
- [Quick start](#quick-start)
- [Docker Compose](#docker-compose)
- [Configuration](#configuration)
- [Getting started in the app](#getting-started-in-the-app)
- [Voice assistant](#voice-assistant)
- [Project data and calculations](#project-data-and-calculations)
- [API reference](#api-reference)
- [Security and data ownership](#security-and-data-ownership)
- [Troubleshooting](#troubleshooting)
- [Build and verification](#build-and-verification)

## Features

### Accounts and private projects

- Register, log in, log out, and retrieve the current authenticated user.
- Passwords are hashed with bcrypt; the session uses an HTTP-only JWT cookie.
- Create, search, update, archive, and delete projects.
- Project dashboard sections: Overview, Voice Assistant, Workers Management, Attendance, Advances & Payments, Material Management, Reports, and Project Settings.
- Each project has its own workers, attendance, transactions, material deliveries, reports, and activity history.
- No automatic demo login, seeded users, sample projects, or sample workers. A new account starts with no projects.

### Construction-site records

- Add, edit, deactivate, and remove project workers, including their role, contact number, and daily rate.
- Record Full Day, Half Day, or Absent attendance. Attendance wages are calculated using the worker's saved project rate.
- Record advances and salary payments, optionally linked to a project worker.
- Record material deliveries with supplier, quantity, unit, rate, total cost, delivery date, and notes.
- View project reports and share a daily site summary by copying it or opening WhatsApp.
- Records persist in MongoDB across refreshes and later logins. MongoDB is required; the app does not fall back to browser storage or a JSON database.

### Voice assistant

- Capture speech with the browser Web Speech API; choose English (India)/Hinglish (`en-IN`) or Hindi (`hi-IN`).
- Type a command when speech recognition is unavailable.
- Parse attendance, advances, material deliveries, daily reports, and worker payment questions.
- Use the local parser without an AI key, with optional Gemini-assisted parsing when configured.
- Review and edit the detected entries and date, hear a speech read-back, then explicitly confirm before saving.
- Resolve uncertain worker names, ambiguous dates, and unclear material units before saving. Unknown workers are never created automatically.
- Read the saved project records for report/payment questions; these queries do not create or modify records.

Speech recognition and speech synthesis availability depends on the browser, operating system, microphone permission, and network. For microphone access, use a supported browser such as Chrome. A deployed site generally needs HTTPS; localhost is treated as a secure development context by modern browsers.

## Why Wispr Flow Is Central to KaamBoli's Evolution
Current Prototype vs. Wispr Flow Production Upgrade
Current Build (Zero-Key Ready): Our Round 2 working prototype uses browser Web Speech API for speech capture paired with a deterministic local Hinglish parser and optional Google Gemini API (gemini-2.0-flash) for structured entity extraction—ensuring anyone cloning our public GitHub repo can run it immediately without secret keys.

Proposed Wispr Flow Integration: Active construction sites suffer from heavy background noise (drills, concrete mixers, traffic), rapid code-switching between Hindi and English, and domain-specific vocabulary (Mistri, Sariya, Reti, Gitti, Trolley, Kharcha). Integrating Wispr Flow's context-aware speech engine and custom dictionary will replace raw browser transcription with noise-resilient, low-latency Hinglish recognition—making KaamBoli a reliable daily work-management companion across Indian job sites.

## Technology

- **Frontend:** React 18, Vite, Tailwind CSS, Lucide React
- **Backend:** Node.js, Express
- **Database:** MongoDB via Mongoose
- **Authentication:** bcryptjs, JWT, HTTP-only cookies
- **Voice:** Browser Web Speech API and SpeechSynthesis API; optional Google Gemini API
- **Development:** npm workspaces and concurrently
- **Containers:** Docker Compose, Node.js, and MongoDB

The frontend development server proxies `/api` requests to the Express API at `http://localhost:5000`.

## Requirements

- Node.js 18 or newer
- npm
- MongoDB, either a local MongoDB server or a hosted deployment
- Docker Desktop (optional; recommended for the one-command run below)

MongoDB must be reachable before starting the API. Docker Compose starts MongoDB for you. For manual development, start a local MongoDB server first.

## Quick start

### One-command Docker startup (no API key or `.env` file)

Install Docker Desktop, clone this public repository, open a terminal in its root directory, and run:

```bash
docker compose up --build
```

Open **<http://localhost:3000>**. This port serves the KaamBoli Login/Register screen and Express API from the same app service; MongoDB runs in a separate container. Compose waits for MongoDB's health check before starting the app and stores database files in a persistent named volume. No `.env` file, Gemini key, or pre-configured JWT key is needed for this local demo.

Stop the containers with `Ctrl+C`, or in another terminal run:

```bash
docker compose down
```

Your MongoDB data remains in the `mongodb_data` Docker volume when the containers stop. **Do not run `docker compose down -v` unless you intend to permanently delete that database volume.** When no JWT secret is configured, the development app generates a temporary one; sessions become invalid after the app container restarts. Do not use this development setup as a public production deployment.

### Manual development

From the project root, install the dependencies:

```bash
npm install
```

Start MongoDB locally. The API defaults to `mongodb://127.0.0.1:27017/kaamboli` and generates a temporary development JWT secret if `server/.env` is absent. To configure settings explicitly, copy the safe template into a private file:

```powershell
Copy-Item server/.env.example server/.env
```

Run the frontend and API together:

```bash
npm run dev
```

Open the Vite URL printed in the terminal (usually <http://localhost:5173>). The API listens at <http://localhost:5000>. To check API/database connectivity, open <http://localhost:5000/api/health>; a healthy response looks like `{"status":"ok","storage":"mongodb"}`.

The first screen is Login/Register. Create your own account, sign in, create a project, and add workers before entering project records. No default project or demo data is inserted.

## Docker Compose (no API key or `.env` file)

The root `docker-compose.yml` runs:

- **app** builds the React/Vite frontend, serves the built UI and Express API on container port `3000`, and publishes it at `http://localhost:3000`.
- **mongo** runs MongoDB on the private Compose network; it is not exposed directly to the host.
- **mongodb_data** is a named volume that persists database contents when containers stop or are recreated.

Compose supplies the internal MongoDB URI and demo port. Gemini is optional, so voice parsing uses the local parser by default.

| Command | Action |
|---|---|
| `docker compose up --build` | Build and start the app and database. |
| `docker compose up --build -d` | Start both services in the background. |
| `docker compose logs -f app` | Follow application logs. |
| `docker compose down` | Stop containers while preserving the database volume. |
| `docker compose down -v` | Stop containers and permanently delete the database volume. |

## Configuration

Use the safe `server/.env.example` template for manual development. Keep real values in the ignored `server/.env`; never commit it or put credentials in the frontend. The public source repository contains no real credentials.

| Variable | Required | Description |
|---|---:|---|
| `PORT` | No | Express API port. Defaults to `5000`. |
| `MONGODB_URI` | No for Compose/local defaults | MongoDB connection string. Defaults to local MongoDB outside Compose; Compose uses its private `mongo` service. |
| `JWT_SECRET` | No for development; yes for production | Private random signing secret of at least 32 characters. Development generates a temporary value if unset; sessions expire when the app restarts. Production must set a private persistent value. |
| `GEMINI_API_KEY` | No | Google Gemini API key. Without it, voice parsing uses the local parser. |
| `GEMINI_MODEL` | No | Gemini model name; defaults to `gemini-2.0-flash`. |
| `CLIENT_URL` | No | Allowed frontend origin(s), comma-separated. Defaults to `http://localhost:5173`; local development origins are also allowed outside production. |
| `RESEND_API_KEY` | No | Resend API key for email-based password recovery. |
| `RESET_FROM_EMAIL` | No | Verified sender address for password-recovery email. |

Password reset email requires both `RESEND_API_KEY` and `RESET_FROM_EMAIL`. If email delivery is not configured, the reset UI reports that recovery is unavailable; configure email delivery before relying on password reset.

For production, set `NODE_ENV=production`, configure a persistent private `JWT_SECRET`, and supply a secured MongoDB connection string through private deployment settings. Do not use the development Compose configuration as a public production deployment.

## Getting started in the app

1. **Register:** Enter your name, email, and password. Passwords must be 8–128 characters and include an uppercase letter, lowercase letter, and number.
2. **Create a project:** Provide its name and location; client details, project dates, budget, description, and status are optional where indicated.
3. **Add workers:** Add each worker to that project with their daily rate. Voice name matching only considers active workers in the selected project.
4. **Manage records:** Use the project sections to maintain worker details, attendance, payments, material deliveries, reports, and settings.
5. **Switch projects or log out:** Use the dashboard project switcher to change projects owned by your account. Logging out returns to Login.

## Voice assistant

### Speech and typed input

1. Open a project and choose **Voice Assistant**.
2. Select **English (India) / Hinglish** or **Hindi**.
3. Click **Tap & Speak**, allow microphone access, speak, and click **Stop Listening** when done. Interim and final transcript text is shown in the command box.
4. If speech recognition is unsupported or the microphone is unavailable, type or edit the command in the same box. Sample commands are also available for testing without a microphone.
5. Click **Process Command**. The project API parses the transcript using the configured Gemini model when possible, and falls back to local parsing if Gemini is unavailable.
6. Review the date and every parsed entry. Correct or remove entries, resolve possible worker matches and unclear units, or cancel the review.
7. Optionally select **Listen & Verify** to hear the parsed summary. Click **Confirm & Save to Site Log** only when the reviewed details are correct.
8. The API checks project ownership and worker membership, saves records to MongoDB with the authenticated user reference, and the dashboard reloads the project data.

The app never saves a parsed command automatically. A parse result is only a proposal until a logged-in user confirms it. Queries such as “Aaj ki report dikhao” and “Ramesh ki total payment kitni hui?” display project data and have no save action.

### Supported command examples

Commands can be spoken or typed. Parser coverage includes patterns such as:

| Intent | Example |
|---|---|
| Full-day attendance | `Aaj Ramesh aur Suresh full day aaye hain.` |
| Half-day attendance | `Aaj Mohan half day aaya.` |
| Absence | `Kal Amit absent tha.` or `कल रमेश अनुपस्थित था।` |
| All workers attendance | `Aaj sabhi workers ki attendance laga do.` |
| Advance | `Ramesh ko 500 rupaye advance diye.` |
| Advance in words | `Ramesh ko five hundred rupees advance diye.` or `रमेश को पांच सौ रुपये उधार दिए।` |
| Material delivery | `Aaj 100 cement bags delivery hui.` |
| Material and unit in either order | `20 bags cement aaye hain.` |
| Other material units | `Aaj 50 feet sand delivery hui.` or `10 steel rods site par aaye hain.` |
| Daily report query | `Aaj ki report dikhao.` |
| Worker payment query | `Ramesh ki total payment kitni hui?` |

The active project date is used for commands without a date. “Kal” is interpreted from past/future wording where possible; if context is not clear, select the intended date in the review. The same confirmation step applies to unclear dates and to close or duplicate worker-name matches.

## Project data and calculations

MongoDB stores users, projects, workers, attendance, transactions, material deliveries, and site activity. Project records reference their project; attendance, transactions, and material deliveries also record the authenticated user who created/updated them through the app.

- Attendance has one record per worker and date. Saving attendance again for the same worker/date updates that record.
- Full Day wage is the worker's daily rate; Half Day wage is half the daily rate rounded to the nearest rupee; Absent wage is zero. The server calculates the persisted wage using the registered worker rate.
- Advances and salary payments are separate transaction types.
- Material total cost is quantity multiplied by rate. Voice-parsed material entries default to zero rate/cost unless edited later.
- Daily reports include attendance, advances, salary payments, materials, costs, and recent activity for the selected date.
- Deleting a project permanently deletes its associated project records. Archiving hides the project from the active project list.

## API reference

All endpoints are served from `http://localhost:5000/api` in local development. Protected endpoints require the HTTP-only session cookie. Project data endpoints require a project ID owned by the authenticated user.

### Health and authentication

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | Check API and MongoDB availability. |
| `POST` | `/auth/register` | Register an account. |
| `POST` | `/auth/login` | Start a session. |
| `POST` | `/auth/logout` | Clear the session cookie. |
| `GET` | `/auth/me` | Get the current signed-in user. |
| `POST` | `/auth/forgot-password` | Request a password-reset email (requires email configuration). |
| `POST` | `/auth/reset-password` | Set a new password from a valid reset token. |

### Projects and project records

`{projectId}` below is a project ID owned by the current user.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/projects` | List the current user's non-archived projects. |
| `POST` | `/projects` | Create a project owned by the current user. |
| `GET` | `/projects/{projectId}` | Get project settings/details. |
| `PUT` | `/projects/{projectId}` | Update project settings/details. |
| `DELETE` | `/projects/{projectId}` | Permanently delete project and associated records. |
| `GET` | `/projects/{projectId}/workers` | List project workers. |
| `POST` | `/projects/{projectId}/workers` | Add a project worker. |
| `PUT` | `/projects/{projectId}/workers/{workerId}` | Update worker details or active status. |
| `DELETE` | `/projects/{projectId}/workers/{workerId}` | Remove a project worker; historical records remain. |
| `GET` | `/projects/{projectId}/attendance?date=YYYY-MM-DD` | List attendance, optionally for one date. |
| `POST` | `/projects/{projectId}/attendance` | Record or update attendance and calculate wages. |
| `GET` | `/projects/{projectId}/transactions` | List advances and salary payments. |
| `POST` | `/projects/{projectId}/transactions` | Create an advance or salary transaction. |
| `GET` | `/projects/{projectId}/materials` | List material deliveries. |
| `POST` | `/projects/{projectId}/materials` | Record a material delivery. |
| `POST` | `/projects/{projectId}/parse-voice` | Parse a transcript against workers in the owned project. |
| `POST` | `/projects/{projectId}/voice-actions` | Save reviewed, confirmed voice entries. |
| `GET` | `/projects/{projectId}/reports/daily?date=YYYY-MM-DD` | Fetch a daily project report. |

Invalid input returns a JSON error response with an appropriate HTTP status. Requests for another user's project return not found; project ownership is checked before project-specific operations.

## Security and data ownership

- Password hashes are stored; plaintext passwords are not stored.
- Session JWTs are sent in HTTP-only, same-site cookies and are not stored in localStorage.
- A user can only list or access projects they own. Project-related API routes enforce ownership before accessing records.
- Worker and record IDs are checked against the selected project. Voice parsing only sees active workers belonging to that project.
- Attendance, advance, and material voice actions require a user-confirmed payload; the server recalculates attendance wage from the registered worker rate.
- Keep MongoDB, JWT, Gemini, and email-provider credentials on the server. Never place secrets in frontend variables or source control.
- For production, use HTTPS, a strong unique `JWT_SECRET`, a restricted `CLIENT_URL`, a secured MongoDB deployment, and carefully configured email delivery.

## Troubleshooting

### API reports MongoDB unavailable or will not start

- Check `server/.env` exists and has a valid `MONGODB_URI` and a private `JWT_SECRET` of at least 32 characters.
- Ensure MongoDB is running/reachable and, for hosted MongoDB, that network access and database credentials are configured.
- Visit <http://localhost:5000/api/health> and check the API terminal for the connection error.
- The app does not switch to JSON or localStorage if MongoDB is unavailable.

### Frontend cannot reach the API

- Start both services from the repository root with `npm run dev`.
- Confirm the Express API is listening at port `5000`; Vite proxies `/api` there.
- If changing ports or hosting frontend and backend on different origins, update `PORT` and `CLIENT_URL` and configure the frontend proxy/deployment routing accordingly.

### Microphone button does not work

- Use a browser that supports Web Speech API speech recognition (Chrome is recommended); speech recognition support differs from speech synthesis support.
- Allow microphone access for the site and confirm the operating system has an active microphone.
- Use HTTPS for a deployed site. Localhost is normally allowed as a secure context.
- Check the Voice Assistant status/error text for permission, missing device, unsupported browser, unavailable speech service, or network issues.
- Type the command instead; typed and spoken transcripts use the same parser and review workflow.

### Transcript parses incorrectly or a worker is not recognized

- Confirm the worker exists in the selected project and is active.
- Say or type the registered full name when workers share a first name. A close match is only a suggestion; select the correct worker before saving.
- Correct the parsed name, amount, unit, and date in the review screen. Commands with missing or unclear required information should be clarified rather than saved.
- Gemini is optional. If it is not configured or unavailable, the local parser continues to handle supported commands.

### Password reset is unavailable

Configure `RESEND_API_KEY` and `RESET_FROM_EMAIL` on the server, and ensure the sender address is valid with the email provider.

## Build and verification

Create an optimized frontend build:
<img width="1920" height="1090" alt="login register" src="https://github.com/user-attachments/assets/9dfe93ab-5761-4f51-b05d-d33649d157e2" />
<img width="1920" height="1020" alt="create project" src="https://github.com/user-attachments/assets/302c4f11-c603-4003-b2d8-8a9744f8291e" />
<img width="1920" height="1020" alt="main dashboard" src="https://github.com/user-attachments/assets/5304afc7-8ad8-43fc-bdbc-bcd41ef66855" />
<img width="1920" height="1020" alt="voice assistant" src="https://github.com/user-attachments/assets/04815591-1437-490a-a886-6f5b5f9ef563" />
<img width="1920" height="1020" alt="worker management" src="https://github.com/user-attachments/assets/20ee6547-a747-4c44-9ab6-fe80576f6d22" />
<img width="1920" height="1020" alt="Screenshot 2026-11-30 125117" src="https://github.com/user-attachments/assets/52373d10-8a78-44f0-9d11-f1d479cead90" />
<img width="1920" height="1020" alt="payment" src="https://github.com/user-attachments/assets/36435868-76ba-4463-9f72-54c179e33c64" />
<img width="1920" height="1020" alt="report" src="https://github.com/user-attachments/assets/377bdcbf-93d2-470c-8d50-119b33db507c" />

```bash
npm run build
```

The repository does not currently define a dedicated automated test-suite script. For a basic local check, start the app, visit the health endpoint, register an account, create a project, add workers, submit a voice/text command, review it, confirm it, and verify the resulting attendance/payment/material record in the project dashboard after a refresh.
