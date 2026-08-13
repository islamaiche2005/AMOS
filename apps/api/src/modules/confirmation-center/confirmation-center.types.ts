export enum ConfirmationAttemptOutcome {
  ANSWERED = 'ANSWERED',
  NO_ANSWER = 'NO_ANSWER',
  BUSY = 'BUSY',
  UNREACHABLE = 'UNREACHABLE',
  CALLBACK_REQUESTED = 'CALLBACK_REQUESTED',
}

export enum ConfirmationAttemptChannel {
  PHONE = 'PHONE',
  MANUAL = 'MANUAL',
}
