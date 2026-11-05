import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@amos/database';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly configuredDatasourceUrl: string | undefined;

  constructor() {
    const configuredDatasourceUrl = process.env.DATABASE_URL;
    super({
      log: ['error', 'warn'],
    });
    this.configuredDatasourceUrl = configuredDatasourceUrl;
  }

  /**
   * Returns the datasource value captured when this Prisma client was constructed.
   * This is intentionally internal-only and callers must never log or serialize it.
   */
  getConfiguredDatasourceUrl(): string | undefined {
    return this.configuredDatasourceUrl;
  }

  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log('Successfully connected to the database');
    } catch {
      this.logger.error('Failed to connect to the database');
      // Depending on the requirement, you might want to throw the error
      // to prevent the app from starting up if the DB is unavailable.
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Disconnected from the database');
  }
}
