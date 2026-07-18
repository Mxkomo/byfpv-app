import {
  normalizeProviderProductPublicationNote,
} from "../provider-product-publication/provider-product-publication";
import { MotorPublicationWithdrawalError } from "./motor-publication-withdrawal-errors";
import { isMotorPublicationWithdrawalReasonCode } from "./motor-publication-withdrawal-reasons";
import type {
  MotorPublicationWithdrawalReasonCode,
} from "./motor-publication-withdrawal-types";

const notePrefix = "withdrawal-reason:";
const encodedNotePrefix = "; note-uri:";

function normalizeOptionalNote(note: string | null | undefined) {
  try {
    return normalizeProviderProductPublicationNote(note);
  } catch {
    throw new MotorPublicationWithdrawalError(
      "invalid-input",
      "Note de retrait moteur invalide.",
    );
  }
}

function invalidPersistedNote(): never {
  throw new MotorPublicationWithdrawalError(
    "invalid-database-data",
    "Note de retrait moteur invalide.",
  );
}

function normalizePersistedDecodedNote(note: string) {
  try {
    return normalizeProviderProductPublicationNote(note);
  } catch {
    invalidPersistedNote();
  }
}

export function createMotorPublicationWithdrawalEventNote({
  reasonCode,
  note,
}: {
  reasonCode: MotorPublicationWithdrawalReasonCode;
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
    throw new MotorPublicationWithdrawalError(
      "invalid-input",
      "Note de retrait moteur invalide.",
    );
  }
}

export function parseMotorPublicationWithdrawalEventReason(
  note: string | null,
) {
  if (!note?.startsWith(notePrefix)) {
    invalidPersistedNote();
  }

  const payload = note.slice(notePrefix.length);
  const [reasonCandidate, encodedNote, extra] = payload.split(encodedNotePrefix);

  if (
    extra !== undefined ||
    !isMotorPublicationWithdrawalReasonCode(reasonCandidate)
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
