export interface ITracing {
  startSpan(name: string, tags?: Record<string, string>): ISpan;
  getCurrentSpan(): ISpan | undefined;
}

export interface ISpan {
  setTag(key: string, value: string): void;
  finish(): void;
  context(): any; // e.g. OpenTracing SpanContext
}
