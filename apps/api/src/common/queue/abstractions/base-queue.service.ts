import { Queue, Job, JobsOptions, BulkJobOptions } from 'bullmq';
import { JobEnvelope } from '../types/job-envelope.interface';
import {
  DEFAULT_ATTEMPTS,
  DEFAULT_BACKOFF_DELAY,
  DEFAULT_BACKOFF_TYPE,
  DEFAULT_REMOVE_ON_COMPLETE,
  DEFAULT_REMOVE_ON_FAIL,
} from '../queue.constants';
import { sanitizeSensitiveData } from '../../security/sensitive-data-sanitizer';

export abstract class BaseQueueService<T> {
  constructor(protected readonly queue: Queue) {}

  protected get defaultOptions(): JobsOptions {
    return {
      attempts: DEFAULT_ATTEMPTS,
      backoff: {
        type: DEFAULT_BACKOFF_TYPE,
        delay: DEFAULT_BACKOFF_DELAY,
      },
      removeOnComplete: DEFAULT_REMOVE_ON_COMPLETE,
      removeOnFail: DEFAULT_REMOVE_ON_FAIL,
    };
  }

  async dispatch(jobName: string, envelope: JobEnvelope<T>, options?: JobsOptions): Promise<Job<JobEnvelope<T>>> {
    return this.queue.add(jobName, sanitizeSensitiveData(envelope), {
      ...this.defaultOptions,
      priority: envelope.priority,
      ...options,
    });
  }

  async dispatchDelayed(jobName: string, envelope: JobEnvelope<T>, delayMs: number, options?: JobsOptions): Promise<Job<JobEnvelope<T>>> {
    return this.queue.add(jobName, sanitizeSensitiveData(envelope), {
      ...this.defaultOptions,
      priority: envelope.priority,
      delay: delayMs,
      ...options,
    });
  }

  async dispatchRepeatable(jobName: string, envelope: JobEnvelope<T>, cron: string, options?: JobsOptions): Promise<Job<JobEnvelope<T>>> {
    return this.queue.add(jobName, sanitizeSensitiveData(envelope), {
      ...this.defaultOptions,
      priority: envelope.priority,
      repeat: { pattern: cron },
      ...options,
    });
  }

  async dispatchBatch(jobs: { name: string; data: JobEnvelope<T>; opts?: BulkJobOptions }[]): Promise<Job<JobEnvelope<T>>[]> {
    const formattedJobs = jobs.map((job) => ({
      name: job.name,
      data: sanitizeSensitiveData(job.data),
      opts: {
        ...this.defaultOptions,
        priority: job.data.priority,
        ...job.opts,
      },
    }));
    return this.queue.addBulk(formattedJobs) as any;
  }
}
