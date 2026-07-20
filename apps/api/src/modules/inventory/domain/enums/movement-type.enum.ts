export enum MovementType {
  IN = 'IN', // Stock arriving (e.g. from supplier or return)
  OUT = 'OUT', // Stock leaving (e.g. shipped order or damaged)
  RESERVE = 'RESERVE', // Stock reserved for an order
  RELEASE = 'RELEASE', // Reserved stock released back to available
  TRANSFER = 'TRANSFER', // Stock moved between warehouses
}
