import { z } from "zod";
import {
  normalizeProviderProductPublicationNote,
} from "../provider-product-publication/provider-product-publication";
import {
  FC_ESC_STACK_PUBLICATION_WITHDRAWAL_REASONS,
  type FcEscStackPublicationWithdrawalReasonCode,
} from "../fc-esc-stack-publication-withdrawal/fc-esc-stack-publication-withdrawal-types";
import type {
  ParsedProviderProductFcEscStackPublicationWithdrawalActionInput,
  ProviderProductFcEscStackPublicationWithdrawalActionIssue,
} from "./provider-product-fc-esc-stack-publication-withdrawal-action-types";

const FORM_FIELDS = [
  "providerProductId",
  "reasonCode",
  "note",
] as const;
const FORM_FIELD_SET = new Set<string>(FORM_FIELDS);

const requiredText = z.string().trim().min(1);
const optionalNote = z.preprocess(
  (value) =>
    value === null ||
    (typeof value === "string" && value.trim().length === 0)
      ? null
      : value,
  z.string().trim().nullable(),
);
const reasonCode = z.preprocess(
  (value) => (typeof value === "string" ? value.trim() : value),
  z.enum(FC_ESC_STACK_PUBLICATION_WITHDRAWAL_REASONS),
);

export class ProviderProductFcEscStackPublicationWithdrawalActionInputError extends Error {
  readonly code = "invalid-input" as const;
  readonly issues: readonly ProviderProductFcEscStackPublicationWithdrawalActionIssue[];

  constructor(
    issues: readonly ProviderProductFcEscStackPublicationWithdrawalActionIssue[],
  ) {
    super("Les valeurs du formulaire de retrait sont invalides.");
    this.name =
      "ProviderProductFcEscStackPublicationWithdrawalActionInputError";
    this.issues = Object.freeze(
      issues.map((issue) => Object.freeze({ ...issue })),
    );
  }
}

function inputIssue(
  field: string,
  code: string,
): ProviderProductFcEscStackPublicationWithdrawalActionIssue {
  return Object.freeze({
    field,
    code,
    message: "Valeur de formulaire invalide.",
  });
}

function assertSupportedSingleValueFields(formData: FormData) {
  const issues: ProviderProductFcEscStackPublicationWithdrawalActionIssue[] = [];

  for (const field of formData.keys()) {
    if (!FORM_FIELD_SET.has(field) && !field.startsWith("$ACTION_")) {
      issues.push(inputIssue(field, "unsupported-field"));
    }
  }

  for (const field of FORM_FIELDS) {
    if (formData.getAll(field).length > 1) {
      issues.push(inputIssue(field, "duplicate-field"));
    }
  }

  if (issues.length > 0) {
    throw new ProviderProductFcEscStackPublicationWithdrawalActionInputError(
      issues,
    );
  }
}

function safeIssues(
  issues: readonly z.core.$ZodIssue[],
): readonly ProviderProductFcEscStackPublicationWithdrawalActionIssue[] {
  return Object.freeze(
    issues.map((issue) =>
      inputIssue(
        issue.path.length > 0 ? issue.path.join(".") : "form",
        issue.code,
      ),
    ),
  );
}

function rawFormValues(formData: FormData) {
  return Object.fromEntries(
    FORM_FIELDS.map((field) => [field, formData.get(field)]),
  );
}

const FormSchema = z
  .object({
    providerProductId: requiredText,
    reasonCode,
    note: optionalNote,
  })
  .strict();

export function parseProviderProductFcEscStackPublicationWithdrawalActionInput(
  formData: FormData,
): ParsedProviderProductFcEscStackPublicationWithdrawalActionInput {
  assertSupportedSingleValueFields(formData);

  const result = FormSchema.safeParse(rawFormValues(formData));

  if (!result.success) {
    throw new ProviderProductFcEscStackPublicationWithdrawalActionInputError(
      safeIssues(result.error.issues),
    );
  }

  let note: string | null;
  try {
    note = normalizeProviderProductPublicationNote(result.data.note);
  } catch {
    throw new ProviderProductFcEscStackPublicationWithdrawalActionInputError([
      inputIssue("note", "invalid-value"),
    ]);
  }

  const normalizedReasonCode: FcEscStackPublicationWithdrawalReasonCode =
    result.data.reasonCode;

  return Object.freeze({
    providerProductId: result.data.providerProductId,
    reasonCode: normalizedReasonCode,
    note,
  });
}
