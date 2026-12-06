import { BadRequestException, Injectable } from '@nestjs/common';
import { ResumeData } from '../ai/interfaces/resume-data-interface';
import {
  AtsAnalysisResult,
  AtsJsonRequest,
  AtsMatchDetail,
  JobRequirement,
} from './interface/job-requirement.interface';

@Injectable()
export class AtsService {
  private readonly skillLibrary = [
    'javascript',
    'typescript',
    'python',
    'java',
    'c++',
    'c#',
    'go',
    'rust',
    'react',
    'angular',
    'vue',
    'next.js',
    'node.js',
    'nestjs',
    'express',
    'html',
    'css',
    'sass',
    'tailwind',
    'redux',
    'sql',
    'mysql',
    'postgresql',
    'mongodb',
    'redis',
    'elasticsearch',
    'git',
    'github',
    'gitlab',
    'docker',
    'kubernetes',
    'aws',
    'azure',
    'gcp',
    'linux',
    'bash',
    'graphql',
    'rest',
    'api',
    'microservices',
    'machine learning',
    'deep learning',
    'tensorflow',
    'pytorch',
    'numpy',
    'pandas',
    'scikit-learn',
    'nlp',
    'tableau',
    'power bi',
    'spring boot',
    'django',
    'flask',
    'dotnet',
    'android',
    'ios',
    'jira',
    'agile',
    'scrum',
    'ci/cd',
    'testing',
    'jest',
    'cypress',
  ];

  private readonly stopWords = new Set([
    'a',
    'an',
    'and',
    'are',
    'as',
    'at',
    'be',
    'by',
    'for',
    'from',
    'in',
    'is',
    'it',
    'of',
    'on',
    'or',
    'our',
    'that',
    'the',
    'their',
    'this',
    'to',
    'we',
    'with',
    'will',
    'you',
    'your',
  ]);

  analyzeJson(request: AtsJsonRequest): AtsAnalysisResult {
    if (!request?.job?.description?.trim()) {
      throw new BadRequestException('job.description is required');
    }
    if (!request.resumeData && !request.resumeText?.trim()) {
      throw new BadRequestException('resumeData or resumeText is required');
    }

    const resumeText = request.resumeText?.trim()
      ? request.resumeText
      : this.resumeDataToText(request.resumeData!);

    return this.analyze(resumeText, request.resumeData, request.job);
  }

  analyzeResumeText(
    resumeText: string,
    job: JobRequirement,
  ): AtsAnalysisResult {
    if (!resumeText?.trim()) {
      throw new BadRequestException('Resume text is required');
    }
    if (!job?.description?.trim()) {
      throw new BadRequestException('job.description is required');
    }
    return this.analyze(resumeText, undefined, job);
  }

  analyze(
    resumeText: string,
    resumeData: ResumeData | undefined,
    job: JobRequirement,
  ): AtsAnalysisResult {
    const normalizedResume = this.normalize(resumeText);
    const normalizedJob = this.normalize(job.description);
    const resumeSkills = resumeData
      ? this.resumeDataSkills(resumeData)
      : this.extractSkills(resumeText);

    const extractedJobSkills = this.extractSkills(job.description);
    const requiredSkills = this.unique([
      ...(job.requiredSkills ?? []),
      ...extractedJobSkills,
    ]);
    const preferredSkills = this.unique(job.preferredSkills ?? []);

    const requiredMatches = this.matchSkills(
      requiredSkills,
      resumeSkills,
      normalizedResume,
    );
    const preferredMatches = this.matchSkills(
      preferredSkills,
      resumeSkills,
      normalizedResume,
    );

    const matchedSkills = this.unique([
      ...requiredMatches
        .filter((item) => item.matched)
        .map((item) => item.skill),
      ...preferredMatches
        .filter((item) => item.matched)
        .map((item) => item.skill),
    ]);
    const missingRequiredSkills = requiredMatches
      .filter((item) => !item.matched)
      .map((item) => item.skill);
    const missingPreferredSkills = preferredMatches
      .filter((item) => !item.matched)
      .map((item) => item.skill);

    const skillCoverage =
      requiredSkills.length > 0
        ? requiredMatches.filter((item) => item.matched).length /
          requiredSkills.length
        : 1;
    const preferredCoverage =
      preferredSkills.length > 0
        ? preferredMatches.filter((item) => item.matched).length /
          preferredSkills.length
        : 1;
    const skillScore = Math.round(
      (skillCoverage * 0.8 + preferredCoverage * 0.2) * 100,
    );

    const keywordScore = Math.round(
      this.cosineSimilarity(normalizedResume, normalizedJob) * 100,
    );
    const experienceYears = resumeData
      ? this.estimateExperienceYears(resumeData)
      : this.estimateExperienceYearsFromText(resumeText);
    const experienceScore =
      job.minimumExperienceYears === undefined
        ? 100
        : experienceYears >= job.minimumExperienceYears
          ? 100
          : Math.round((experienceYears / job.minimumExperienceYears) * 100);

    const score = Math.round(
      skillScore * 0.55 + keywordScore * 0.3 + experienceScore * 0.15,
    );

    const recommendations: string[] = [];
    if (missingRequiredSkills.length) {
      recommendations.push(
        `Add evidence of these required skills if you have them: ${missingRequiredSkills.slice(0, 8).join(', ')}.`,
      );
    }
    if (missingPreferredSkills.length) {
      recommendations.push(
        `Consider highlighting preferred skills such as ${missingPreferredSkills.slice(0, 5).join(', ')}.`,
      );
    }
    if (
      job.minimumExperienceYears &&
      experienceYears < job.minimumExperienceYears
    ) {
      recommendations.push(
        `The resume appears to show ${experienceYears} years of relevant experience, below the requested ${job.minimumExperienceYears}.`,
      );
    }
    if (score < 70) {
      recommendations.push(
        'Tailor the summary and project descriptions with wording and outcomes from the job description.',
      );
    }
    if (!recommendations.length) {
      recommendations.push(
        'Strong alignment: preserve your quantified achievements and keep the resume targeted to this role.',
      );
    }

    return {
      score: Math.min(100, Math.max(0, score)),
      rating: this.rating(score),
      extractedSkills: this.unique([...resumeSkills].sort()),
      matchedSkills,
      missingRequiredSkills,
      missingPreferredSkills,
      matchDetails: [
        ...requiredMatches.map((item) => ({
          ...item,
          source: 'required' as const,
        })),
        ...preferredMatches.map((item) => ({
          ...item,
          source: 'preferred' as const,
        })),
      ],
      breakdown: {
        skillScore,
        keywordScore,
        experienceScore: Math.min(100, experienceScore),
      },
      recommendations,
      resumeSummary: this.makeSummary(resumeText),
      jobSummary: this.makeSummary(job.description),
    };
  }

  private resumeDataSkills(resumeData: ResumeData): string[] {
    const text = [
      ...resumeData.skills,
      resumeData.summary,
      ...resumeData.experience.flatMap((item) => [
        item.title,
        item.description.join(' '),
      ]),
      ...resumeData.projects.flatMap((item) => [
        item.name,
        item.description,
        ...item.technologies,
      ]),
    ].join(' ');
    return this.unique([
      ...resumeData.skills.map((skill) => this.displaySkill(skill)),
      ...this.extractSkills(text),
    ]);
  }

  private resumeDataToText(resumeData: ResumeData): string {
    return [
      resumeData.summary,
      resumeData.skills.join(' '),
      resumeData.experience
        .map((item) => `${item.title} ${item.description.join(' ')}`)
        .join(' '),
      resumeData.education
        .map((item) => `${item.degree} ${item.institution}`)
        .join(' '),
      resumeData.projects
        .map(
          (item) =>
            `${item.name} ${item.description} ${item.technologies.join(' ')}`,
        )
        .join(' '),
    ].join(' ');
  }

  private extractSkills(text: string): string[] {
    const normalized = this.normalize(text);
    return this.skillLibrary
      .filter((skill) => this.containsTerm(normalized, this.normalize(skill)))
      .map((skill) => this.displaySkill(skill));
  }

  private matchSkills(
    skills: string[],
    resumeSkills: string[],
    resumeText: string,
  ): Omit<AtsMatchDetail, 'source'>[] {
    return this.unique(skills).map((skill) => {
      const normalizedSkill = this.normalize(skill);
      const matched =
        resumeSkills.some((candidate) =>
          this.normalize(candidate).includes(normalizedSkill),
        ) || this.containsTerm(resumeText, normalizedSkill);
      return { skill: this.displaySkill(skill), matched };
    });
  }

  private containsTerm(text: string, term: string): boolean {
    if (!term) return false;
    return (
      text === term ||
      text.includes(` ${term} `) ||
      text.startsWith(`${term} `) ||
      text.endsWith(` ${term}`)
    );
  }

  private cosineSimilarity(left: string, right: string): number {
    const leftTerms = this.terms(left);
    const rightTerms = this.terms(right);
    const allTerms = new Set([...leftTerms.keys(), ...rightTerms.keys()]);
    let dot = 0;
    let leftMagnitude = 0;
    let rightMagnitude = 0;
    allTerms.forEach((term) => {
      const leftValue = leftTerms.get(term) ?? 0;
      const rightValue = rightTerms.get(term) ?? 0;
      dot += leftValue * rightValue;
      leftMagnitude += leftValue * leftValue;
      rightMagnitude += rightValue * rightValue;
    });
    if (!leftMagnitude || !rightMagnitude) return 0;
    return dot / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
  }

  private terms(text: string): Map<string, number> {
    const counts = new Map<string, number>();
    text
      .replace(/[^a-z0-9+#./-]+/g, ' ')
      .split(/\s+/)
      .filter((term) => term.length > 1 && !this.stopWords.has(term))
      .forEach((term) => counts.set(term, (counts.get(term) ?? 0) + 1));
    return counts;
  }

  private estimateExperienceYears(resumeData: ResumeData): number {
    const periods = resumeData.experience.map((item) => item.period).join(' ');
    const fromText = this.estimateExperienceYearsFromText(
      `${periods} ${resumeData.summary}`,
    );
    return fromText > 0
      ? fromText
      : Math.min(resumeData.experience.length * 2, 20);
  }

  private estimateExperienceYearsFromText(text: string): number {
    const normalized = text.toLowerCase();
    const directMatch = normalized.match(
      /(\d+)\+?\s*(years?|yrs?)(?:\s+of)?\s+(?:experience|work)/,
    );
    if (directMatch) return Number(directMatch[1]);
    const yearRanges = [
      ...normalized.matchAll(
        /(20\d{2}|19\d{2})\s*[-–]\s*(20\d{2}|19\d{2}|present|current)/g,
      ),
    ];
    if (yearRanges.length) {
      const currentYear = new Date().getFullYear();
      const totals = yearRanges.map((match) => {
        const start = Number(match[1]);
        const end = match[2].match(/\d{4}/) ? Number(match[2]) : currentYear;
        return Math.max(0, end - start);
      });
      return Math.round(totals.reduce((sum, years) => sum + years, 0));
    }
    return 0;
  }

  private normalize(value: string): string {
    return value
      .toLowerCase()
      .replace(/[^a-z0-9+#./-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/[.,;:!?]+$/g, '')
      .trim();
  }

  private displaySkill(skill: string): string {
    const aliases: Record<string, string> = {
      javascript: 'JavaScript',
      typescript: 'TypeScript',
      python: 'Python',
      java: 'Java',
      'c++': 'C++',
      'c#': 'C#',
      react: 'React',
      'node.js': 'Node.js',
      nestjs: 'NestJS',
      postgresql: 'PostgreSQL',
      mongodb: 'MongoDB',
      aws: 'AWS',
      'machine learning': 'Machine Learning',
      'spring boot': 'Spring Boot',
      'ci/cd': 'CI/CD',
    };
    return (
      aliases[this.normalize(skill)] ??
      this.normalize(skill).replace(/\b\w/g, (char) => char.toUpperCase())
    );
  }

  private unique(values: string[]): string[] {
    const seen = new Set<string>();
    return values
      .map((value) => value.trim())
      .filter((value) => {
        const key = this.normalize(value);
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }

  private rating(score: number): AtsAnalysisResult['rating'] {
    if (score >= 85) return 'Strong match';
    if (score >= 70) return 'Good match';
    if (score >= 50) return 'Partial match';
    return 'Weak match';
  }

  private makeSummary(text: string): string {
    const cleaned = text.replace(/\s+/g, ' ').trim();
    return cleaned.length <= 180 ? cleaned : `${cleaned.slice(0, 177)}...`;
  }
}
