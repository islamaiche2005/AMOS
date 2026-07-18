export interface IHealthIndicator {
  check(): Promise<HealthCheckResult>;
}

export interface HealthCheckResult {
  isHealthy: boolean;
  name: string;
  details?: Record<string, any>;
  error?: Error;
}
