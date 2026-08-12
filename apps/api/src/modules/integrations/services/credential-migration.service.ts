import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  CredentialCryptoService,
  CredentialValueClassification,
} from './credential-crypto.service';

export interface CredentialMigrationOptions {
  databaseUrl: string;
  dryRun: boolean;
  allowWrite?: boolean;
  batchSize?: number;
}

export interface CredentialMigrationSummary {
  dryRun: boolean;
  rowsScanned: number;
  plaintextValues: number;
  encryptedValues: number;
  malformedValues: number;
  migratedRows: number;
  failedRows: number;
}

@Injectable()
export class CredentialMigrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credentialCrypto: CredentialCryptoService,
  ) {}

  async run(options: CredentialMigrationOptions): Promise<CredentialMigrationSummary> {
    this.assertLocalTarget(options.databaseUrl);
    if (!options.dryRun && !options.allowWrite) {
      throw new BadRequestException('Credential migration writes require explicit approval');
    }
    const batchSize = Math.min(Math.max(options.batchSize ?? 100, 1), 500);
    const summary: CredentialMigrationSummary = {
      dryRun: options.dryRun,
      rowsScanned: 0,
      plaintextValues: 0,
      encryptedValues: 0,
      malformedValues: 0,
      migratedRows: 0,
      failedRows: 0,
    };
    let cursor: string | undefined;

    while (true) {
      const rows = await this.prisma.integrationCredential.findMany({
        orderBy: { id: 'asc' },
        take: batchSize,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        select: { id: true, tenantId: true, accessToken: true, refreshToken: true },
      });
      if (rows.length === 0) break;

      for (const row of rows) {
        summary.rowsScanned++;
        const accessClass = this.credentialCrypto.classify(row.accessToken);
        const refreshClass = row.refreshToken
          ? this.credentialCrypto.classify(row.refreshToken)
          : null;
        const classes = [accessClass, refreshClass].filter(Boolean) as CredentialValueClassification[];
        summary.plaintextValues += classes.filter((value) => value === CredentialValueClassification.PLAINTEXT).length;
        summary.encryptedValues += classes.filter((value) => value === CredentialValueClassification.ENCRYPTED).length;
        summary.malformedValues += classes.filter((value) => value === CredentialValueClassification.MALFORMED_ENCRYPTED).length;

        if (classes.includes(CredentialValueClassification.MALFORMED_ENCRYPTED)) {
          summary.failedRows++;
          continue;
        }
        if (options.dryRun || !classes.includes(CredentialValueClassification.PLAINTEXT)) continue;

        const accessToken = this.credentialCrypto.protect(row.accessToken);
        const refreshToken = row.refreshToken
          ? this.credentialCrypto.protect(row.refreshToken)
          : null;
        const update = await this.prisma.integrationCredential.updateMany({
          where: { id: row.id, tenantId: row.tenantId },
          data: { accessToken, refreshToken },
        });
        const verified = update.count === 1
          ? await this.prisma.integrationCredential.findFirst({
              where: { id: row.id, tenantId: row.tenantId },
              select: { accessToken: true, refreshToken: true },
            })
          : null;
        if (
          !verified ||
          this.credentialCrypto.classify(verified.accessToken) !== CredentialValueClassification.ENCRYPTED ||
          (verified.refreshToken && this.credentialCrypto.classify(verified.refreshToken) !== CredentialValueClassification.ENCRYPTED)
        ) {
          summary.failedRows++;
          continue;
        }
        summary.migratedRows++;
      }

      cursor = rows[rows.length - 1].id;
      if (rows.length < batchSize) break;
    }
    return summary;
  }

  private assertLocalTarget(databaseUrl: string): void {
    let target: URL;
    try {
      target = new URL(databaseUrl);
    } catch {
      throw new BadRequestException('Invalid database URL');
    }
    const database = target.pathname.replace(/^\//, '');
    if (target.hostname !== 'localhost' || (target.port || '5432') !== '5432' || database !== 'amos_dev') {
      throw new BadRequestException('Credential migration is restricted to localhost:5432/amos_dev');
    }
  }
}
