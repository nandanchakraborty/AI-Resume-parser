import { ResumeSchema } from './resume.schema';

describe('ResumeSchema', () => {
  it('normalizes missing, null, and single-string list values', () => {
    const result = ResumeSchema.parse({
      fullName: null,
      skills: 'TypeScript',
      experience: [
        {
          title: 'Engineer',
          description: 'Built APIs',
        },
      ],
      projects: [
        {
          name: 'Portfolio',
          technologies: 'React',
        },
      ],
    });

    expect(result.fullName).toBe('');
    expect(result.skills).toEqual(['TypeScript']);
    expect(result.experience[0]).toMatchObject({
      title: 'Engineer',
      company: '',
      description: ['Built APIs'],
    });
    expect(result.projects[0]).toMatchObject({
      name: 'Portfolio',
      description: '',
      technologies: ['React'],
    });
    expect(result.education).toEqual([]);
  });

  it('rejects malformed entries rather than silently dropping them', () => {
    expect(() =>
      ResumeSchema.parse({
        experience: 'Engineer',
      }),
    ).toThrow();
  });
});
