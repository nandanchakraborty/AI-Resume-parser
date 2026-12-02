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