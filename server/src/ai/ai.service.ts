import { GoogleGenAI } from '@google/genai';
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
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
      contents: 'say hello in a  message',
    });
    return response.text;
  }
}
