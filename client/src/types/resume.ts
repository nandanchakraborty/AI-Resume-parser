export type ResumeStage =
  | "uploading"
  | "extracting_text"
  | "analyzing_resume"
  | "validating_data"
  | "completed"
  | "failed";

export interface ResumeJob {
  id: string;
  stage: ResumeStage;
  progress: number;
  message: string;
  result?: {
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
  };
  error?: string;
}