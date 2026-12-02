import { useEffect, useState, type FormEvent } from "react";

export interface ResumeData {
	fullName: string;
	email: string;
	phone: string;
	summary: string;
	skills: string[];
	experience: {
		title: string;
		company: string;
		location: string;
		period: string;
		description: string[];
	}[];
	education: {
		institution: string;
		location: string;
		degree: string;
		period: string;
	}[];
	projects: {
		name: string;
		description: string;
		technologies: string[];
	}[];
}

interface ResumeDetailsProps {
	data: ResumeData;
	onChange: (data: ResumeData) => void;
}

function ResumeDetails({ data, onChange }: ResumeDetailsProps) {
	const [formData, setFormData] = useState(data);

	useEffect(() => setFormData(data), [data]);

	const updateField = (
		field: "fullName" | "email" | "phone" | "summary",
		value: string,
	) => setFormData((current) => ({ ...current, [field]: value }));

	const updateList = (field: "skills", value: string) =>
		setFormData((current) => ({
			...current,
			[field]: value
				.split(",")
				.map((item) => item.trim())
				.filter(Boolean),
		}));

	const handleSubmit = (event: FormEvent) => {
		event.preventDefault();
		onChange(formData);
	};

	return (
		<form className="resume-form" onSubmit={handleSubmit}>
			<h2>Parsed Resume Details</h2>

			<div className="form-grid">
				<label>
					Full name
					<input
						value={formData.fullName}
						onChange={(event) => updateField("fullName", event.target.value)}
					/>
				</label>
				<label>
					Email
					<input
						type="email"
						value={formData.email}
						onChange={(event) => updateField("email", event.target.value)}
					/>
				</label>
				<label>
					Phone
					<input
						value={formData.phone}
						onChange={(event) => updateField("phone", event.target.value)}
					/>
				</label>
			</div>

			<label>
				Professional summary
				<textarea
					rows={4}
					value={formData.summary}
					onChange={(event) => updateField("summary", event.target.value)}
				/>
			</label>

			<label>
				Skills
				<input
					value={formData.skills.join(", ")}
					onChange={(event) => updateList("skills", event.target.value)}
					placeholder="JavaScript, React, Node.js"
				/>
			</label>

			{formData.experience.map((item, index) => (
				<fieldset key={index}>
					<legend>Experience {index + 1}</legend>
					<div className="form-grid">
						<label>
							Title
							<input
								value={item.title}
								onChange={(event) => {
									const experience = [...formData.experience];
									experience[index] = { ...item, title: event.target.value };
									setFormData((current) => ({ ...current, experience }));
								}}
							/>
						</label>
						<label>
							Company
							<input
								value={item.company}
								onChange={(event) => {
									const experience = [...formData.experience];
									experience[index] = { ...item, company: event.target.value };
									setFormData((current) => ({ ...current, experience }));
								}}
							/>
						</label>
						<label>
							Location
							<input
								value={item.location}
								onChange={(event) => {
									const experience = [...formData.experience];
									experience[index] = { ...item, location: event.target.value };
									setFormData((current) => ({ ...current, experience }));
								}}
							/>
						</label>
						<label>
							Period
							<input
								value={item.period}
								onChange={(event) => {
									const experience = [...formData.experience];
									experience[index] = { ...item, period: event.target.value };
									setFormData((current) => ({ ...current, experience }));
								}}
							/>
						</label>
					</div>
					<label>
						Description
						<textarea
							rows={3}
							value={item.description.join("\n")}
							onChange={(event) => {
								const experience = [...formData.experience];
								experience[index] = {
									...item,
									description: event.target.value
										.split("\n")
										.map((line) => line.trim())
										.filter(Boolean),
								};
								setFormData((current) => ({ ...current, experience }));
							}}
						/>
					</label>
				</fieldset>
			))}

			{formData.education.map((item, index) => (
				<fieldset key={index}>
					<legend>Education {index + 1}</legend>
					<div className="form-grid">
						<label>
							Institution
							<input
								value={item.institution}
								onChange={(event) => {
									const education = [...formData.education];
									education[index] = { ...item, institution: event.target.value };
									setFormData((current) => ({ ...current, education }));
								}}
							/>
						</label>
						<label>
							Degree
							<input
								value={item.degree}
								onChange={(event) => {
									const education = [...formData.education];
									education[index] = { ...item, degree: event.target.value };
									setFormData((current) => ({ ...current, education }));
								}}
							/>
						</label>
						<label>
							Location
							<input
								value={item.location}
								onChange={(event) => {
									const education = [...formData.education];
									education[index] = { ...item, location: event.target.value };
									setFormData((current) => ({ ...current, education }));
								}}
							/>
						</label>
						<label>
							Period
							<input
								value={item.period}
								onChange={(event) => {
									const education = [...formData.education];
									education[index] = { ...item, period: event.target.value };
									setFormData((current) => ({ ...current, education }));
								}}
							/>
						</label>
					</div>
				</fieldset>
			))}

			{formData.projects.map((item, index) => (
				<fieldset key={index}>
					<legend>Project {index + 1}</legend>
					<label>
						Name
						<input
							value={item.name}
							onChange={(event) => {
								const projects = [...formData.projects];
								projects[index] = { ...item, name: event.target.value };
								setFormData((current) => ({ ...current, projects }));
							}}
						/>
					</label>
					<label>
						Description
						<textarea
							rows={3}
							value={item.description}
							onChange={(event) => {
								const projects = [...formData.projects];
								projects[index] = { ...item, description: event.target.value };
								setFormData((current) => ({ ...current, projects }));
							}}
						/>
					</label>
					<label>
						Technologies
						<input
							value={item.technologies.join(", ")}
							onChange={(event) => {
								const projects = [...formData.projects];
								projects[index] = {
									...item,
									technologies: event.target.value
										.split(",")
										.map((technology) => technology.trim())
										.filter(Boolean),
								};
								setFormData((current) => ({ ...current, projects }));
							}}
						/>
					</label>
				</fieldset>
			))}

			<button className="submit-button" type="submit">
				Save parsed details
			</button>
		</form>
	);
}

export default ResumeDetails;