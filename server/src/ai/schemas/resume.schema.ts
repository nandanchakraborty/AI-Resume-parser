import { z } from 'zod';

const resumeString = z
  .preprocess(
    (value) =>
      value == null
        ? ''
        : typeof value === 'string'
          ? value
          : typeof value === 'number' || typeof value === 'boolean'
            ? String(value)
            : '',
    z.string(),
  )
  .default('');

const resumeStringArray = z
  .preprocess((value) => {
    if (value == null) return [];
    if (typeof value === 'string') return value ? [value] : [];
    if (Array.isArray(value)) {
      return value
        .filter((item) => item != null)
        .map((item) =>
          typeof item === 'string'
            ? item
            : typeof item === 'number' || typeof item === 'boolean'
              ? String(item)
              : '',
        )
        .filter(Boolean);
    }
    return value;
  }, z.array(z.string()))
  .default([]);

export const ResumeSchema = z.object({
  fullName: resumeString,
  email: resumeString,
  phone: resumeString,
  summary: resumeString,

  skills: resumeStringArray,

  experience: z
    .array(
      z.object({
        title: resumeString,
        company: resumeString,
        location: resumeString,
        period: resumeString,
        description: resumeStringArray,
      }),
    )
    .default([]),

  education: z
    .array(
      z.object({
        institution: resumeString,
        location: resumeString,
        degree: resumeString,
        period: resumeString,
      }),
    )
    .default([]),

  projects: z
    .array(
      z.object({
        name: resumeString,
        description: resumeString,
        technologies: resumeStringArray,
      }),
    )
    .default([]),
});

export const ResumeGeminiSchema = {
  type: 'OBJECT',
  properties: {
    fullName: { type: 'STRING' },
    email: { type: 'STRING' },
    phone: { type: 'STRING' },
    summary: { type: 'STRING' },
    skills: { type: 'ARRAY', items: { type: 'STRING' } },
    experience: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          company: { type: 'STRING' },
          location: { type: 'STRING' },
          period: { type: 'STRING' },
          description: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['title', 'company', 'location', 'period', 'description'],
      },
    },
    education: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          institution: { type: 'STRING' },
          location: { type: 'STRING' },
          degree: { type: 'STRING' },
          period: { type: 'STRING' },
        },
        required: ['institution', 'location', 'degree', 'period'],
      },
    },
    projects: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          description: { type: 'STRING' },
          technologies: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['name', 'description', 'technologies'],
      },
    },
  },
  required: [
    'fullName',
    'email',
    'phone',
    'summary',
    'skills',
    'experience',
    'education',
    'projects',
  ],
} as const;
