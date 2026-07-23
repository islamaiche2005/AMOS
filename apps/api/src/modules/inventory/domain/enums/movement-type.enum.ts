export enum MovementType {
  RECEIVE = 'RECEIVE', // Stock arriving (e.g. from supplier or return)
  SALE = 'SALE',
  RETURN = 'RETURN',
  RESERVE = 'RESERVE', // Stock reserved for an order
  RELEASE = 'RELEASE', // Reserved stock released back to available
  CONSUME = 'CONSUME', // Stock leaving (e.g. shipped order or damaged)
  TRANSFER_IN = 'TRANSFER_IN', // Stock moved between warehouses
  TRANSFER_OUT = 'TRANSFER_OUT',
  ADJUSTMENT = 'ADJUSTMENT',
  LOSS = 'LOSS',
  DAMAGE = 'DAMAGE',
}
