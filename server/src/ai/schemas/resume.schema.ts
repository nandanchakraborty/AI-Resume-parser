import { z } from 'zod';

export const ResumeSchema = z.object({
  fullName: z.string().default(''),
  email: z.string().default(''),
  phone: z.string().default(''),
  summary: z.string().default(''),

  skills: z.array(z.string()).default([]),

  experience: z.array(
    z.object({
      title: z.string().default(''),
      company: z.string().default(''),
      location: z.string().default(''),
      period: z.string().default(''),
      description: z.array(z.string()).default([]),
    }),
  ).default([]),

  education: z.array(
    z.object({
      institution: z.string().default(''),
      location: z.string().default(''),
      degree: z.string().default(''),
      period: z.string().default(''),
    }),
  ).default([]),

  projects: z.array(
    z.object({
      name: z.string().default(''),
      description: z.string().default(''),
      technologies: z.array(z.string()).default([]),
    }),
  ).default([]),
});