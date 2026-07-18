import {
  normalizeProviderProductPublicationNote,
} from "../provider-product-publication/provider-product-publication";
import { ComponentPublicationWithdrawalError } from "./component-publication-withdrawal-errors";
import { isComponentPublicationWithdrawalReasonCode } from "./component-publication-withdrawal-reasons";
import type {
  ComponentPublicationWithdrawalReasonCode,
} from "./component-publication-withdrawal-types";

const notePrefix = "withdrawal-reason:";
const encodedNotePrefix = "; note-uri:";

function normalizeOptionalNote(note: string | null | undefined) {
  try {
    return normalizeProviderProductPublicationNote(note);
  } catch {
    throw new ComponentPublicationWithdrawalError(
      "invalid-input",
      "Note de retrait invalide.",
    );
  }
}

function invalidPersistedNote(): never {
  throw new ComponentPublicationWithdrawalError(
    "invalid-database-data",
    "Note de retrait invalide.",
  );
}

function normalizePersistedDecodedNote(note: string) {
  try {
    return normalizeProviderProductPublicationNote(note);
  } catch {
    invalidPersistedNote();
  }
}

export function createComponentPublicationWithdrawalEventNote({
  reasonCode,
  note,
}: {
  reasonCode: ComponentPublicationWithdrawalReasonCode;
  note: string | null | undefined;
}) {
  const normalizedNote = normalizeOptionalNote(note);
  const structuredNote = normalizedNote
    ? `${notePrefix}${reasonCode}${encodedNotePrefix}${encodeURIComponent(
        normalizedNote,
      )}`
    : `${notePrefix}${reasonCode}`;

  try {
    return normalizeProviderProductPublicationNote(structuredNote) ?? "";
  } catch {
    throw new ComponentPublicationWithdrawalError(
      "invalid-input",
      "Note de retrait invalide.",
    );
  }
}

export function parseComponentPublicationWithdrawalEventReason(
  note: string | null,
) {
  if (!note?.startsWith(notePrefix)) {
    invalidPersistedNote();
  }

  const payload = note.slice(notePrefix.length);
  const [reasonCandidate, encodedNote, extra] = payload.split(encodedNotePrefix);

  if (
    extra !== undefined ||
    !isComponentPublicationWithdrawalReasonCode(reasonCandidate)
  ) {
    invalidPersistedNote();
  }

  if (encodedNote !== undefined) {
    if (!encodedNote || encodedNote.includes(";") || /\s/.test(encodedNote)) {
      invalidPersistedNote();
    }

    let decoded: string;

    try {
      decoded = decodeURIComponent(encodedNote);
    } catch {
      invalidPersistedNote();
    }

    const normalizedDecoded = normalizePersistedDecodedNote(decoded);

    if (
      normalizedDecoded === null ||
      encodeURIComponent(normalizedDecoded) !== encodedNote
    ) {
      invalidPersistedNote();
    }
  }

  return reasonCandidate;
}
