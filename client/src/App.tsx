import { useState } from "react";
import "./App.css";
import ResumeDetails, { type ResumeData } from "./components/ResumeDetails";
import type { ResumeJob } from "./types/resume";

const API_BASE_URL = "http://localhost:3000";

interface AtsResult {
	score: number;
	rating: string;
	extractedSkills: string[];
	matchedSkills: string[];
	missingRequiredSkills: string[];
	missingPreferredSkills: string[];
	breakdown: {
		skillScore: number;
		keywordScore: number;
		experienceScore: number;
	};
	recommendations: string[];
}

function App() {
	const [file, setFile] = useState<File | null>(null);
	const [isUploading, setIsUploading] = useState(false);
	const [message, setMessage] = useState("");
	const [resumeData, setResumeData] = useState<ResumeData | null>(null);
	const [job, setJob] = useState<ResumeJob | null>(null);
	const [progress, setProgress] = useState(0);
	const [jobDescription, setJobDescription] = useState("");
	const [atsResult, setAtsResult] = useState<AtsResult | null>(null);
	const [isAnalyzingAts, setIsAnalyzingAts] = useState(false);

	const handleUpload = async () => {
		if (!file) return;

		const formData = new FormData();
		formData.append("file", file);

		setIsUploading(true);
		setMessage("");
		setResumeData(null);
		setJob(null);
		setProgress(0);

		try {
			const sessionResponse = await fetch(`${API_BASE_URL}/auth/guest`, {
				method: "POST",
				credentials: "include",
			});
			const sessionData = await sessionResponse.json();

			if (!sessionResponse.ok) {
				throw new Error(
					sessionData.message || "Guest session setup failed",
				);
			}

			// Step 1: Upload resume
			const response = await fetch(`${API_BASE_URL}/resume/upload`, {
				method: "POST",
				credentials: "include",
				body: formData,
			});

			const data = await response.json();

			if (!response.ok) {
				throw new Error(data.message || "Resume upload failed");
			}

			// Step 2: Connect to SSE
			const eventSource = new EventSource(
				`${API_BASE_URL}/resume/progress/${data.jobId}`,
			);

			// Upload request has finished
			setIsUploading(false);

			// Step 3: Listen for progress updates
			eventSource.onmessage = (event) => {
				const jobUpdate: ResumeJob = JSON.parse(event.data);

				setJob(jobUpdate);
				setProgress(jobUpdate.progress);

				// Analysis completed
				if (jobUpdate.stage === "completed") {
					setResumeData(jobUpdate.result ?? null);
					eventSource.close();
				}

				// Analysis failed
				if (jobUpdate.stage === "failed") {
					setMessage(jobUpdate.error || "Resume analysis failed");
					eventSource.close();
				}
			};

			// Step 4: Handle connection errors
			eventSource.onerror = () => {
				setMessage("Connection interrupted. Reconnecting...");
			};
		} catch (error) {
			if (error instanceof Error) {
				setMessage(error.message);
			} else {
				setMessage("Something went wrong");
			}
		} finally {
			setIsUploading(false);
		}
	};

	const handleAtsAnalysis = async () => {
		if (!resumeData || !jobDescription.trim()) return;

		setIsAnalyzingAts(true);
		setMessage("");
		setAtsResult(null);

		try {
			const response = await fetch(`${API_BASE_URL}/ats/analyze`, {
				method: "POST",
				credentials: "include",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					resumeData,
					job: { description: jobDescription },
				}),
			});
			const data = await response.json();
			if (!response.ok) {
				throw new Error(data.message || "ATS analysis failed");
			}
			setAtsResult(data);
		} catch (error) {
			setMessage(
				error instanceof Error ? error.message : "ATS analysis failed",
			);
		} finally {
			setIsAnalyzingAts(false);
		}
	};

	return (
		<main className="app-shell">
			<section className="upload-card" aria-labelledby="page-title">
				<h1 id="page-title">AI Resume Parser</h1>
				<label className="file-picker" htmlFor="resume-file">
					<span>{file ? file.name : "Choose your resume"}</span>
					<span className="file-picker-hint">
						PDF, DOC, DOCX, TXT, PNG, or JPG
					</span>
					<input
						id="resume-file"
						type="file"
						accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
						onChange={(event) => {
							setFile(event.target.files?.[0] ?? null);
							setMessage("");
							setResumeData(null);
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
				{message && (
					<p className="upload-message" role="status">
						{message}
					</p>
				)}
				{job && (
					<div className="progress-container">
						<p>{job.message}</p>

						<div className="progress-bar">
							<div
								className="progress-fill"
								style={{ width: `${progress}%` }}
							/>
						</div>

						<p>{progress}%</p>
					</div>
				)}
				{resumeData && (
					<ResumeDetails data={resumeData} onChange={setResumeData} />
				)}
				{resumeData && (
					<section className="ats-panel" aria-labelledby="ats-title">
						<h2 id="ats-title">ATS Job Match</h2>
						<label>
							Job description
							<textarea
								rows={7}
								value={jobDescription}
								onChange={(event) =>
									setJobDescription(event.target.value)
								}
								placeholder="Paste the job description here..."
							/>
						</label>
						<button
							className="submit-button"
							type="button"
							onClick={handleAtsAnalysis}
							disabled={!jobDescription.trim() || isAnalyzingAts}
						>
							{isAnalyzingAts ? "Analyzing…" : "Analyze match"}
						</button>
						{atsResult && (
							<div className="ats-result" role="status">
								<div className="ats-score-row">
									<div>
										<strong>{atsResult.score}%</strong>
										<span>{atsResult.rating}</span>
									</div>
									<p>
										Skills {atsResult.breakdown.skillScore}%
										· Keywords{" "}
										{atsResult.breakdown.keywordScore}% ·
										Experience{" "}
										{atsResult.breakdown.experienceScore}%
									</p>
								</div>
								<div className="ats-columns">
									<div>
										<h3>Matched skills</h3>
										<p>
											{atsResult.matchedSkills.join(
												", ",
											) || "None detected"}
										</p>
									</div>
									<div>
										<h3>Missing required skills</h3>
										<p>
											{atsResult.missingRequiredSkills.join(
												", ",
											) || "None"}
										</p>
									</div>
								</div>
								<h3>Recommendations</h3>
								<ul>
									{atsResult.recommendations.map(
										(recommendation) => (
											<li key={recommendation}>
												{recommendation}
											</li>
										),
									)}
								</ul>
							</div>
						)}
					</section>
				)}
			</section>
		</main>
	);
}

export default App;
