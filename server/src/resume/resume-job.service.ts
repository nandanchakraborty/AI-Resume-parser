import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ReplaySubject } from 'rxjs';
import { ResumeJob } from './interfaces/resume-job.interface';
@Injectable()
export class ResumeJobService {
  constructor() {
    console.log('ResumeJobService initialized:', this);
  }
  private jobs = new Map<string, ResumeJob>();
  private jobStreams = new Map<string, ReplaySubject<ResumeJob>>();

  createJob() {
    const id = randomUUID();

    const job: ResumeJob = {
      id,
      stage: 'uploading',
      progress: 10,
      message: 'Uploading your resume...',
    };
    this.jobs.set(id, job);
    const stream = new ReplaySubject<ResumeJob>(1); // it remembers the latest emitted value
    stream.next(job);

    this.jobStreams.set(id, stream);
    console.log('Creating job:', id);

    return job;
  }
  updateJob(id: string, updates: Partial<ResumeJob>) {
    const job = this.jobs.get(id);

    if (!job) {
      throw new Error('Resume job not found');
    }

    const updatedJob = {
      ...job,
      ...updates,
    };

    this.jobs.set(id, updatedJob);

    const stream = this.jobStreams.get(id);

    stream?.next(updatedJob);

    if (updatedJob.stage === 'completed' || updatedJob.stage === 'failed') {
      stream?.complete();
    }

    return updatedJob;
  }
  getJob(id: string) {
    console.log('Searching for:', id);
    console.log('Available jobs:', [...this.jobs.keys()]);

    return this.jobs.get(id);
  }
  getJobStream(id: string) {
    return this.jobStreams.get(id)?.asObservable();
  }
}
