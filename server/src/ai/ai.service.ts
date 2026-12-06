import { GoogleGenAI } from '@google/genai';
import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ResumeData } from './interfaces/resume-data-interface';
import { ResumeGeminiSchema, ResumeSchema } from './schemas/resume.schema';
@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private ai: GoogleGenAI;
  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('API_KEY');
    if (!apiKey) {
      throw new InternalServerErrorException('GEMINI api key is missing');
    }
    this.ai = new GoogleGenAI({
      apiKey: apiKey,
    });
  }
  // async testGemini() {
  //   const model = 'gemini-2.5-flash';

  //   const response = await this.ai.models.generateContent({
  //     model: model.trim(),
  //     contents:  'say hello are u in a  message',
  //   });
  //   return response.text;
  // }
  async analyzeResume(resumeText: string): Promise<ResumeData> {
    const prompt = `
You are an expert resume analyzer.

Analyze the following resume and extract these details:
- Full name
- Email
- Phone
- Professional summary
- Skills
- Work experience
- Education
- Projects

Return exactly one JSON object matching the requested structure.
Every listed property must be present. Use "" for missing text, [] for missing lists.
All text values must be strings. skills, experience, education, projects, and
experience.description and projects.technologies must be arrays.
Do not include Markdown code blocks or explanations outside the JSON.

Use this JSON structure:

{
  "fullName": "",
  "email": "",
  "phone": "",
  "summary": "",
  "skills": [],
  "experience": [],
  "education": [],
  "projects": []
}
  Important rules:
- Extract only information explicitly present in the resume.
- Never invent or assume information.
- Do not convert personal projects into professional work experience.
- If professional experience is not mentioned, return an empty array.
- Do not invent dates, companies, job titles, or qualifications.
- If a field is missing, return an empty string or empty array.

If information is missing, use an empty string or empty array.

Resume:
${resumeText}
`;
    const model = 'gemini-2.5-flash';

    const response = await this.ai.models.generateContent({
      model: model.trim(),
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: ResumeGeminiSchema,
      },
    });
    if (!response.text) {
      throw new InternalServerErrorException(
        'Gemini returned an empty response',
      );
    }
    try {
      const parsedData = JSON.parse(response.text);

      const validatedData = ResumeSchema.safeParse(parsedData);

      if (!validatedData.success) {
        this.logger.warn(
          `Gemini resume validation failed: ${validatedData.error.issues
            .map(
              (issue) => `${issue.path.join('.') || '<root>'} (${issue.code})`,
            )
            .join(', ')}`,
        );
        throw new InternalServerErrorException(
          'Gemini returned an invalid resume structure',
        );
      }

      return validatedData.data;
    } catch (error) {
      if (error instanceof InternalServerErrorException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Failed to parse Gemini response as JSON',
      );
    }
  }
}
