import { ResumeData } from "../../ai/interfaces/resume-data-interface";
export type ResumeStage =
  | 'uploading'
  | 'extracting_text'
  | 'analyzing_resume'
  | 'validating_data'
  | 'completed'
  | 'failed';

export interface ResumeJob {
  id: string;
  stage: ResumeStage;
  progress: number;
  message: string;
  result?:ResumeData;
  error?: string;
  
}