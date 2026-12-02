import { GoogleGenAI } from '@google/genai';
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ResumeData } from './interfaces/resume-data-interface';
import { ResumeSchema } from './schemas/resume.schema';
@Injectable()
export class AiService {
  private ai: GoogleGenAI;
  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('API_KEY');
    if (!apiKey) {
      throw new InternalServerErrorException('GEMINI api key is missing');
    }
    this.ai = new GoogleGenAI({
      apiKey: apiKey,
    });
    console.log('api key ', !!process.env.API_KEY);
  }
  async testGemini() {
    const model = 'gemini-2.5-flash';

    const response = await this.ai.models.generateContent({
      model: model.trim(),
      contents: 'say hello are u in a  message',
    });
    return response.text;
  }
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

Return the result as valid JSON only.
Do not include Markdown code blocks.
Do not include explanations outside the JSON.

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
        console.log(validatedData.error.issues);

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
