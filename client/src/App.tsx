import { useState } from "react";
import "./App.css";

const API_BASE_URL = "http://localhost:3000";

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState("");

  const handleUpload = async () => {
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    setIsUploading(true);
    setMessage("");

    try {
      const response = await fetch(`${API_BASE_URL}/resume/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      setMessage(JSON.stringify(data,null,2));
    } catch {
      setMessage("Backend not connected");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <main className="app-shell">
      <section className="upload-card" aria-labelledby="page-title">
        <h1 id="page-title">AI Resume Parser</h1>
        <label className="file-picker" htmlFor="resume-file">
          <span>{file ? file.name : "Choose your resume"}</span>
          <span className="file-picker-hint">PDF, DOC, DOCX, TXT, PNG, or JPG</span>
          <input
            id="resume-file"
            type="file"
            accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              setMessage("");
            }}
          />
        </label>
      <br />
        <button
          className="submit-button"
          type="button"
          onClick={handleUpload}
          disabled={!file || isUploading}
        >
          {isUploading ? "Uploading…" : "Upload resume"}
        </button>
        {message && <p className="upload-message" role="status">{message}</p>}
      </section>
    </main>
  );
}

export default App;
