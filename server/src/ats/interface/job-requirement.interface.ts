import { ResumeData } from '../../ai/interfaces/resume-data-interface';

export interface JobRequirement {
  title?: string;
  description: string;
  requiredSkills?: string[];
  preferredSkills?: string[];
  minimumExperienceYears?: number;
  education?: string[];
}

export interface AtsMatchDetail {
  skill: string;
  matched: boolean;
  source: 'required' | 'preferred';
}

export interface AtsAnalysisResult {
  score: number;
  rating: 'Strong match' | 'Good match' | 'Partial match' | 'Weak match';
  extractedSkills: string[];
  matchedSkills: string[];
  missingRequiredSkills: string[];
  missingPreferredSkills: string[];
  matchDetails: AtsMatchDetail[];
  breakdown: {
    skillScore: number;
    keywordScore: number;
    experienceScore: number;
  };
  recommendations: string[];
  resumeSummary: string;
  jobSummary: string;
}

export interface AtsJsonRequest {
  resumeData?: ResumeData;
  resumeText?: string;
  job: JobRequirement;
}
