import { useEffect, useState } from "react";
import "./App.css";

const API_BASE_URL = "http://localhost:3000";

type BackendStatus = "checking" | "online" | "offline";

async function getBackendHealth(signal?: AbortSignal): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/health`, { signal });
  if (!response.ok) {
    throw new Error(`Backend returned HTTP ${response.status}.`);
  }

  const data: unknown = await response.json();
  if (
    typeof data !== "object" ||
    data === null ||
    !("status" in data) ||
    data.status !== "ok"
  ) {
    throw new Error("Backend health check did not return an OK status.");
  }

  return "message" in data && typeof data.message === "string"
    ? data.message
    : "Backend is reachable.";
}

function getResponseMessage(data: unknown): string | undefined {
  if (
    typeof data === "object" &&
    data !== null &&
    "message" in data &&
    typeof data.message === "string"
  ) {
    return data.message;
  }

  return undefined;
}

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [backendStatus, setBackendStatus] = useState<BackendStatus>("checking");
  const [backendMessage, setBackendMessage] = useState("Checking NestJS…");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    getBackendHealth(controller.signal)
      .then((message) => {
        setBackendStatus("online");
        setBackendMessage(message);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setBackendStatus("offline");
        setBackendMessage(
          error instanceof Error
            ? error.message
            : "Could not connect to the backend.",
        );
      });

    return () => controller.abort();
  }, []);

  const checkBackend = async () => {
    setBackendStatus("checking");
    setBackendMessage("Checking NestJS…");

    try {
      const message = await getBackendHealth();
      setBackendStatus("online");
      setBackendMessage(message);
    } catch (error: unknown) {
      setBackendStatus("offline");
      setBackendMessage(
        error instanceof Error
          ? error.message
          : "Could not connect to the backend.",
      );
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    setIsUploading(true);
    setUploadMessage("");

    try {
      const response = await fetch(`${API_BASE_URL}/resume/upload`, {
        method: "POST",
        body: formData,
      });

      let data: unknown;
      try {
        data = await response.json();
      } catch {
        throw new Error("The backend returned an unreadable response.");
      }

      if (!response.ok) {
        throw new Error(
          getResponseMessage(data) ?? `Upload failed (HTTP ${response.status}).`,
        );
      }

      setUploadMessage(
        getResponseMessage(data) ?? "The backend received the request.",
      );
    } catch (error: unknown) {
      setUploadMessage(
        error instanceof Error
          ? error.message
          : "Could not send the resume to the backend.",
      );
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="brand-mark" aria-hidden="true">
          CV
        </div>
        <span className="brand-name">Resume Parser</span>
      </header>

      <section className="upload-card" aria-labelledby="page-title">
        <div className="eyebrow">AI-POWERED RESUME REVIEW</div>
        <h1 id="page-title">Make your next move count.</h1>
        <p className="intro">
          Upload your resume and send it to the parser. You can check the
          connection to your NestJS backend below.
        </p>

        <div
          className={`backend-status backend-status--${backendStatus}`}
          role="status"
          aria-live="polite"
        >
          <span className="status-dot" aria-hidden="true" />
          <div className="status-copy">
            <strong>
              {backendStatus === "checking"
                ? "Checking backend"
                : backendStatus === "online"
                  ? "Backend connected"
                  : "Backend not connected"}
            </strong>
            <span>
              {backendStatus === "offline"
                ? `${backendMessage} Start the NestJS server on port 3000 and retry.`
                : backendMessage}
            </span>
          </div>
          {backendStatus === "offline" && (
            <button
              className="retry-button"
              type="button"
              onClick={checkBackend}
            >
              Retry
            </button>
          )}
        </div>

        <label className="file-picker" htmlFor="resume-file">
          <span className="upload-icon" aria-hidden="true">
            ↑
          </span>
          <span className="file-picker-title">
            {file ? file.name : "Choose a resume to upload"}
          </span>
          <span className="file-picker-hint">
            PDF, DOC, DOCX, TXT, PNG or JPG
          </span>
          {file && (
            <span className="file-size">
              {(file.size / 1024).toFixed(1)} KB
            </span>
          )}
          <input
            id="resume-file"
            type="file"
            accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              setUploadMessage("");
            }}
          />
        </label>

        <button
          className="submit-button"
          type="button"
          onClick={handleUpload}
          disabled={!file || isUploading || backendStatus !== "online"}
        >
          {isUploading ? "Sending resume…" : "Parse resume"}
        </button>

        {uploadMessage && (
          <p className="upload-message" role="status" aria-live="polite">
            {uploadMessage}
          </p>
        )}
      </section>

      <footer className="page-footer">
        Your resume is sent to your local NestJS backend.
      </footer>
    </main>
  );
}

export default App;
