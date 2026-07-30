import {
  FC_ESC_STACK_PUBLICATION_REPOSITORY_ERROR_CODES,
  FcEscStackPublicationRepositoryError,
} from "./fc-esc-stack-publication-repository-errors";
import type { FcEscStackPublicationBlocker } from "./fc-esc-stack-publication-types";

export const FC_ESC_STACK_PUBLICATION_ERROR_CODES = [
  "draft-not-ready",
  ...FC_ESC_STACK_PUBLICATION_REPOSITORY_ERROR_CODES,
] as const;

export type FcEscStackPublicationErrorCode =
  (typeof FC_ESC_STACK_PUBLICATION_ERROR_CODES)[number];

export class FcEscStackPublicationError extends Error {
  readonly code: FcEscStackPublicationErrorCode;
  readonly blockers: readonly FcEscStackPublicationBlocker[];

  constructor(
    code: FcEscStackPublicationErrorCode,
    message: string,
    options: Readonly<{
      blockers?: readonly FcEscStackPublicationBlocker[];
    }> = {},
  ) {
    super(message);
    this.name = "FcEscStackPublicationError";
    this.code = code;
    this.blockers = Object.freeze([...(options.blockers ?? [])]);
  }
}

export function toFcEscStackPublicationError(
  error: unknown,
): FcEscStackPublicationError {
  if (error instanceof FcEscStackPublicationError) {
    return error;
  }

  if (error instanceof FcEscStackPublicationRepositoryError) {
    return new FcEscStackPublicationError(error.code, error.message);
  }

  return new FcEscStackPublicationError(
    "repository-error",
    "Publication de la stack FC/ESC impossible.",
  );
}
