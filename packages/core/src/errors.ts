import type { ThreadformDiagnostic } from "./types.js";

export class ThreadformValidationError extends Error {
  readonly diagnostics: ThreadformDiagnostic[];

  constructor(diagnostics: ThreadformDiagnostic[]) {
    super(
      `Threadform found ${diagnostics.length} invalid published Discussion${diagnostics.length === 1 ? "" : "s"}.`,
    );
    this.name = "ThreadformValidationError";
    this.diagnostics = diagnostics;
  }
}

export class ThreadformLimitError extends Error {
  readonly limit: string;
  readonly maximum: number;
  readonly observed: number;

  constructor(limit: string, maximum: number, observed: number) {
    super(`Threadform exceeded ${limit}: observed ${observed}, maximum ${maximum}.`);
    this.name = "ThreadformLimitError";
    this.limit = limit;
    this.maximum = maximum;
    this.observed = observed;
  }
}

export class ThreadformConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ThreadformConfigError";
  }
}

export class ThreadformFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ThreadformFetchError";
  }
}
