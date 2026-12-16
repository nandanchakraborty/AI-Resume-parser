# AI Resume Parser

AI Resume Parser is a web application that extracts structured information from a resume. Upload a document or image, follow the processing progress, review the extracted information, and edit the parsed fields in the browser.

## Features

- Upload resumes up to **2 MB**.
- Extract text from PDF, DOCX, plain-text, PNG, and JPEG files.
- Use Google Gemini (`gemini-2.5-flash`) to parse resume content into structured data.
- Show extraction and analysis progress while processing runs in the background.
- Review and edit the parsed name, contact details, summary, skills, experience, education, and projects.
- Validate the AI response against a schema before returning it.
- Provide health and development test endpoints.
- Instrument the NestJS server with NestJS Observe for tracing and observability.
- Match parsed resume data or uploaded resume files against a job description.
- Extract skills, score keyword and experience alignment, report missing requirements, and return tailored recommendations.

> **Legacy DOC files:** The upload form and validation accept `.doc`, but the text-extraction service currently has no legacy DOC parser. Use `.docx` instead.

## Technology

- **Frontend:** React, TypeScript, Vite
- **Backend:** NestJS, TypeScript
- **AI:** Google Gemini API, through `@google/genai`
- **Text extraction:** `pdf-parse`, `mammoth`, and Tesseract.js OCR
- **Progress updates:** Server-Sent Events (SSE)

## Requirements

- Node.js **20.19+** or **22.12+**
- npm
- A Google Gemini API key

Check your installed versions:

```bash
node --version
npm --version
```

## Setup

Install the frontend and backend dependencies in their respective directories:

```bash
cd server
npm ci
cd ../client
npm ci
```

### Configure server credentials

Create `server/.env` and configure the required database, Gemini, and session
credentials. Add the OAuth values for the provider(s) you want to enable:

```dotenv
API_KEY=your_google_gemini_api_key
SESSION_SECRET=replace-with-a-random-secret-of-at-least-32-characters
GOOGLE_CLIENT_ID=your_google_oauth_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret
GITHUB_CLIENT_ID=your_github_oauth_client_id
GITHUB_CLIENT_SECRET=your_github_oauth_client_secret
```

Set `DATABASE_URL` and the matching callback URL for each enabled provider as
described in the [server setup guide](./server/README.md). Do not commit this
file or share credentials. The server also accepts `PORT` from its process
environment; it defaults to `3000`.

NestJS Observe credentials are optional. If you use Observe, configure `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the server environment.

## Run the application

From the repository root, start both the backend and frontend in one command:

```bash
make
```

This runs the NestJS backend in watch mode and the Vite frontend together. The
API listens at `http://localhost:3000` by default; open the Vite URL printed in
the terminal (normally `http://localhost:5173`). Press `Ctrl+C` to stop both.
GNU Make must be installed, and dependencies must be installed in both
`server` and `client` as described above.

## Use the application

1. Open the frontend in your browser.
2. Choose a PDF, DOCX, TXT, PNG, or JPEG resume (maximum 2 MB).
3. Select **Upload resume**.
4. Follow the progress messages while text is extracted and analyzed.
5. Review the parsed resume fields and make any edits.
6. Select **Save parsed details** to apply the edits in the current page.

Uploaded resumes and their parsed results are saved to the database. Resume job progress is kept in server memory and is lost when the server restarts. The “Save parsed details” button updates the displayed client-side data only; those edits are not persisted.

## API endpoints

The backend runs at `http://localhost:3000` by default.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | Basic server response |
| `GET` | `/health` | Health check |
| `POST` | `/resume/upload` | Upload a resume and start an analysis job |
| `GET` | `/resume/progress/:jobId` | Receive job progress and final result as SSE events |
| `GET` | `/resume/test-ai` | Test a Gemini request |
| `GET` | `/resume/test-job` | Create a test job without processing a resume |
| `POST` | `/ats/analyze` | Match structured or plain-text resume data against a JSON job description |
| `POST` | `/ats/analyze-upload` | Upload a resume and match it against a multipart job description |

`POST /resume/upload` expects a multipart form with a `file` field. On success it returns a `jobId`; use that ID with the progress endpoint. Progress events include a stage, percentage, and message. A completed event includes the parsed result; a failed event includes a user-facing error.

The parsed result contains:

- Full name, email, phone, and professional summary
- Skills
- Work experience (title, company, location, period, and descriptions)
- Education (institution, location, degree, and period)
- Projects (name, description, and technologies)

## Development commands

Run these commands from the relevant project directory.

### Frontend (`client`)

```bash
npm run dev       # Start Vite development server
npm run build     # Type-check and create a production build
npm run lint      # Run ESLint
npm run preview   # Preview a production build
```

### Backend (`server`)

```bash
npm run start:dev # Start NestJS in watch mode
npm run build     # Compile the server
npm run start     # Start the server normally
npm run start:prod # Start the compiled server
npm run lint      # Run Oxlint
npm run test      # Run unit tests
npm run test:e2e  # Run end-to-end tests
npm run test:cov  # Run tests with coverage
```

## Project structure

```text
client/
  src/
    components/       # Resume upload and parsed-details form
    types/            # Client-side resume job types
    App.tsx           # Upload, progress, and result flow
server/
  src/
    ai/               # Gemini integration and result schema
    resume/           # Upload endpoint, job tracking, and analysis
    text-extraction/  # PDF, DOCX, TXT, and image text extraction
    app.module.ts     # NestJS modules and observability setup
    main.ts           # Server bootstrap, CORS, and port
```

## Troubleshooting

- **Missing API key:** Confirm `server/src/.env` exists and defines `API_KEY`, then restart the backend.
- **Upload rejected:** Confirm the file is under 2 MB and is a supported file type.
- **Analysis fails for `.doc`:** Convert the file to `.docx` and upload it again.
- **Frontend cannot reach the API:** Confirm the backend is running on port `3000` and that the browser origin matches the CORS configuration.
- **Gemini request fails:** Check the API key, network connectivity, and backend logs for the underlying error.
- **Progress connection fails:** Keep the backend running while the job is processing; the current job store is in-memory and local to that server process.
