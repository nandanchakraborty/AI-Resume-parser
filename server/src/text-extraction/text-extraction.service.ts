import { Injectable } from '@nestjs/common';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import { recognize } from 'tesseract.js';

@Injectable()
export class TextExtractionService {
  async extractPdfText(buffer: Buffer) {
    const parser = new PDFParse({
      data: buffer,
    });
    const result = await parser.getText();
    await parser.destroy();
    return result.text;
  }
  async extractDocsText(buffer: Buffer) {
    const result = mammoth.extractRawText({ buffer });
    return (await result).value;
  }
  async extractTxtText(buffer: Buffer) {
    const result = buffer.toString('utf-8');
    return result;
  }
  async extractImageText(buffer: Buffer) {
    const result = await recognize(buffer, 'eng');

    return result.data.text;
  }
}
