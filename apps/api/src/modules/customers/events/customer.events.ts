
export class CustomerCreatedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly customerId: string,
    public readonly payload: any,
  ) {}
}

export class CustomerUpdatedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly customerId: string,
    public readonly payload: any,
  ) {}
}

export class CustomerMergedEvent {
  constructor(
    public readonly tenantId: string,
    public readonly sourceCustomerId: string,
    public readonly targetCustomerId: string,
  ) {}
}
