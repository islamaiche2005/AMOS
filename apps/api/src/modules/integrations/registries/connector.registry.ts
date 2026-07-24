import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { IConnector } from '../interfaces/connector.interface';

@Injectable()
export class ConnectorRegistry {
  private readonly logger = new Logger(ConnectorRegistry.name);
  private readonly connectors = new Map<string, IConnector>();

  register(connector: IConnector): void {
    const id = connector.getId();
    if (this.connectors.has(id)) {
      this.logger.warn(`Connector with ID ${id} is already registered. Overwriting.`);
    }
    this.connectors.set(id, connector);
    this.logger.log(`Registered connector: ${connector.getMetadata().name} (${id})`);
  }

  get(id: string): IConnector {
    const connector = this.connectors.get(id);
    if (!connector) {
      throw new NotFoundException(`Connector with ID ${id} not found.`);
    }
    return connector;
  }

  getAll(): IConnector[] {
    return Array.from(this.connectors.values());
  }
}
