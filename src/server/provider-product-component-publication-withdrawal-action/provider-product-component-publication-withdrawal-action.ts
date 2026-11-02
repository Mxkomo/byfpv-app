import {
  isComponentPublicationWithdrawalReasonCode,
} from "../component-publication-withdrawal/component-publication-withdrawal-reasons";
import {
  BatteryPublicationWithdrawalError,
} from "../battery-publication-withdrawal/battery-publication-withdrawal-errors";
import {
  EscPublicationWithdrawalError,
} from "../esc-publication-withdrawal/esc-publication-withdrawal-errors";
import { FlightControllerPublicationWithdrawalError } from "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal-errors";
import type {
  ComponentPublicationWithdrawalErrorCode,
} from "../component-publication-withdrawal/component-publication-withdrawal-errors";
import {
  ComponentPublicationWithdrawalRegistryError,
  requireAvailableComponentPublicationWithdrawalDefinition,
  type AvailableComponentPublicationWithdrawalCategory,
} from "../component-publication-withdrawal-registry";
import {
  FramePublicationWithdrawalError,
  type FramePublicationWithdrawalErrorCode,
} from "../frame-publication-withdrawal/frame-publication-withdrawal-errors";
import {
  MotorPublicationWithdrawalError,
  type MotorPublicationWithdrawalErrorCode,
} from "../motor-publication-withdrawal/motor-publication-withdrawal-errors";
import {
  PropellerPublicationWithdrawalError,
  type PropellerPublicationWithdrawalErrorCode,
} from "../propeller-publication-withdrawal/propeller-publication-withdrawal-errors";
import {
  normalizeProviderProductPublicationNote,
} from "../provider-product-publication/provider-product-publication";
import type {
  ExecuteProviderProductComponentPublicationWithdrawalActionInput,
  ExecuteProviderProductComponentPublicationWithdrawalActionResult,
  ProviderProductComponentPublicationWithdrawalActionErrorCode,
  ProviderProductComponentPublicationWithdrawalActionState,
} from "./provider-product-component-publication-withdrawal-action-types";

const UNKNOWN_WITHDRAWAL_MESSAGE =
  "Retrait du composant impossible pour le moment.";
const NOTE_FREE_WITHDRAWAL_FORM_FIELDS = new Set([
  "confirmWithdrawal",
  "reasonCode",
]);

function isReactServerActionTransportField(field: string): boolean {
  return field.startsWith("$ACTION_");
}

function noteFreeWithdrawalBusinessFieldNames(formData: FormData) {
  return [...formData.keys()].filter(
    (field) => !isReactServerActionTransportField(field),
  );
}

export const PROVIDER_PRODUCT_COMPONENT_PUBLICATION_WITHDRAWAL_INITIAL_STATE =
  Object.freeze({
    kind: "idle",
  } as const);

type SuccessfulWithdrawalRevalidationInput = Readonly<{
  category: AvailableComponentPublicationWithdrawalCategory;
  providerProductId: string;
  publicComponentHref: string | null;
}>;

export function createProviderProductComponentPublicationWithdrawalRevalidationPaths({
  category,
  providerProductId,
  publicComponentHref,
}: SuccessfulWithdrawalRevalidationInput): readonly string[] {
  const paths = [
    "/components",
    `/components/${category}`,
    `/builder/select/${category}`,
    `/review/${providerProductId}`,
    `/review/${providerProductId}/publication`,
    publicComponentHref,
  ].filter((path): path is string => path !== null);

  return Object.freeze([...new Set(paths)]);
}

function controlledWithdrawalMessage(
  code:
    | ComponentPublicationWithdrawalErrorCode
    | FramePublicationWithdrawalErrorCode
    | MotorPublicationWithdrawalErrorCode,
) {
  switch (code) {
    case "invalid-input":
      return "Le formulaire de retrait est invalide.";
    case "provider-product-not-found":
      return "Le produit fournisseur est introuvable.";
    case "publication-not-found":
    case "publication-not-linked":
      return "La publication est introuvable ou incomplète.";
    case "unsupported-category":
      return "La publication ne correspond pas à la catégorie attendue.";
    case "publication-not-published":
      return "Aucune publication active ne peut être retirée.";
    case "invalid-publication-state":
    case "invalid-component-state":
      return "L'état de publication est incohérent. Aucune modification n'a été effectuée.";
    case "public-component-not-found":
      return "Le composant public lié est introuvable.";
    case "publication-foundation-failed":
    case "repository-error":
    case "invalid-database-data":
      return UNKNOWN_WITHDRAWAL_MESSAGE;
  }
}

function controlledPropellerWithdrawalMessage(
  code: PropellerPublicationWithdrawalErrorCode,
) {
  switch (code) {
    case "invalid-withdrawal-reason":
      return "Choisissez un motif de retrait valide.";
    case "withdrawal-confirmation-required":
      return "Confirmez explicitement le retrait du catalogue.";
    case "publication-not-found":
    case "publication-not-published":
      return "Aucune publication active ne peut être retirée.";
    case "not-found":
      return "Le produit fournisseur est introuvable.";
    case "publication-component-link-missing":
      return "La publication est introuvable ou incomplète.";
    case "public-component-not-found":
      return "Le composant public lié est introuvable.";
    case "public-component-not-propeller":
      return "La publication ne correspond pas à la catégorie attendue.";
    case "public-component-already-withdrawn-inconsistent":
    case "publication-withdrawal-state-inconsistent":
      return "L'état de publication est incohérent. Aucune modification n'a été effectuée.";
    case "repository-error":
    case "invalid-input":
      return UNKNOWN_WITHDRAWAL_MESSAGE;
  }
}

function nominalErrorState({
  error,
  category,
}: {
  error:
    | BatteryPublicationWithdrawalError
    | EscPublicationWithdrawalError
    | FlightControllerPublicationWithdrawalError
    | ComponentPublicationWithdrawalRegistryError
    | FramePublicationWithdrawalError
    | MotorPublicationWithdrawalError
    | PropellerPublicationWithdrawalError;
  category?: AvailableComponentPublicationWithdrawalCategory;
}): ProviderProductComponentPublicationWithdrawalActionState {
  if (error instanceof ComponentPublicationWithdrawalRegistryError) {
    return {
      kind: "error",
      category,
      code: error.code,
      message:
        error.code === "withdrawal-unavailable"
          ? "Retrait indisponible pour cette catégorie."
          : "Catégorie de retrait invalide.",
    };
  }

  if (error instanceof PropellerPublicationWithdrawalError) {
    return {
      kind: "error",
      category,
      code: error.code,
      message: controlledPropellerWithdrawalMessage(error.code),
    };
  }

  return {
    kind: "error",
    category,
    code: error.code,
    message: controlledWithdrawalMessage(error.code),
  };
}

function unknownErrorState(
  category?: AvailableComponentPublicationWithdrawalCategory,
): ProviderProductComponentPublicationWithdrawalActionState {
  return {
    kind: "error",
    category,
    code: "withdrawal-failed",
    message: UNKNOWN_WITHDRAWAL_MESSAGE,
  };
}

function formErrorResult({
  category,
  code,
  message,
}: {
  category: AvailableComponentPublicationWithdrawalCategory;
  code: ProviderProductComponentPublicationWithdrawalActionErrorCode;
  message: string;
}): ExecuteProviderProductComponentPublicationWithdrawalActionResult {
  return {
    state: { kind: "error", category, code, message },
    revalidationPaths: [],
  };
}

export async function executeProviderProductComponentPublicationWithdrawalAction({
  category,
  providerProductId,
  publicComponentHref,
  formData,
  lifecycleService,
}: ExecuteProviderProductComponentPublicationWithdrawalActionInput): Promise<ExecuteProviderProductComponentPublicationWithdrawalActionResult> {
  let parsedCategory:
    | AvailableComponentPublicationWithdrawalCategory
    | undefined;

  try {
    const definition =
      requireAvailableComponentPublicationWithdrawalDefinition(category);
    parsedCategory = definition.category;

    if (
      typeof providerProductId !== "string" ||
      providerProductId.trim() === ""
    ) {
      return formErrorResult({
        category: definition.category,
        code: "invalid-provider-product-id",
        message: "Identifiant du produit fournisseur invalide.",
      });
    }

    if (
      (definition.category === "battery" ||
        definition.category === "esc" ||
        definition.category === "flight-controller") &&
      noteFreeWithdrawalBusinessFieldNames(formData).some(
        (field) => !NOTE_FREE_WITHDRAWAL_FORM_FIELDS.has(field),
      )
    ) {
      return formErrorResult({
        category: definition.category,
        code: "invalid-input",
        message: "Le formulaire de retrait est invalide.",
      });
    }

    if (formData.get("confirmWithdrawal") !== "on") {
      return formErrorResult({
        category: definition.category,
        code: "confirmation-required",
        message: "Confirmez explicitement le retrait du catalogue.",
      });
    }

    const reasonCode = formData.get("reasonCode");

    if (
      typeof reasonCode !== "string" ||
      !isComponentPublicationWithdrawalReasonCode(reasonCode)
    ) {
      return formErrorResult({
        category: definition.category,
        code: "invalid-withdrawal-reason",
        message: "Choisissez un motif de retrait valide.",
      });
    }

    switch (definition.category) {
      case "battery": {
        const result = await lifecycleService.executeWithdrawal({
          category: "battery",
          executionArguments: {
            input: { providerProductId, reasonCode },
          },
        });

        return {
          state: { kind: "withdrawn", category: "battery", result },
          revalidationPaths: result.changed
            ? createProviderProductComponentPublicationWithdrawalRevalidationPaths(
                {
                  category: "battery",
                  providerProductId,
                  publicComponentHref,
                },
              )
            : [],
        };
      }
      case "esc": {
        const result = await lifecycleService.executeWithdrawal({
          category: "esc",
          executionArguments: {
            input: { providerProductId, reasonCode },
          },
        });

        return {
          state: { kind: "withdrawn", category: "esc", result },
          revalidationPaths: result.changed
            ? createProviderProductComponentPublicationWithdrawalRevalidationPaths(
                {
                  category: "esc",
                  providerProductId,
                  publicComponentHref,
                },
              )
            : [],
        };
      }
      case "flight-controller": {
        const result = await lifecycleService.executeWithdrawal({
          category: "flight-controller",
          executionArguments: {
            input: { providerProductId, reasonCode },
          },
        });

        return {
          state: {
            kind: "withdrawn",
            category: "flight-controller",
            result,
          },
          revalidationPaths: result.changed
            ? createProviderProductComponentPublicationWithdrawalRevalidationPaths(
                {
                  category: "flight-controller",
                  providerProductId,
                  publicComponentHref,
                },
              )
            : [],
        };
      }
      case "frame": {
        const result = await lifecycleService.executeWithdrawal({
          category: "frame",
          executionArguments: {
            input: { providerProductId, reasonCode },
          },
        });

        return {
          state: { kind: "withdrawn", category: "frame", result },
          revalidationPaths: result.changed
            ? createProviderProductComponentPublicationWithdrawalRevalidationPaths(
                {
                  category: "frame",
                  providerProductId,
                  publicComponentHref,
                },
              )
            : [],
        };
      }
      case "motor": {
        const rawNote = formData.get("note");

        if (rawNote !== null && typeof rawNote !== "string") {
          return formErrorResult({
            category: "motor",
            code: "invalid-input",
            message: "Le formulaire de retrait est invalide.",
          });
        }

        let note: string | null;

        try {
          note = normalizeProviderProductPublicationNote(rawNote);
        } catch {
          return formErrorResult({
            category: "motor",
            code: "invalid-input",
            message: "Le formulaire de retrait est invalide.",
          });
        }

        const result = await lifecycleService.executeWithdrawal({
          category: "motor",
          executionArguments: {
            input: { providerProductId, reasonCode, note },
          },
        });

        return {
          state: { kind: "withdrawn", category: "motor", result },
          revalidationPaths: result.changed
            ? createProviderProductComponentPublicationWithdrawalRevalidationPaths(
                {
                  category: "motor",
                  providerProductId,
                  publicComponentHref,
                },
              )
            : [],
        };
      }
      case "propeller": {
        const result = await lifecycleService.executeWithdrawal({
          category: "propeller",
          executionArguments: {
            input: { providerProductId, reasonCode },
          },
        });

        return {
          state: { kind: "withdrawn", category: "propeller", result },
          revalidationPaths: result.changed
            ? createProviderProductComponentPublicationWithdrawalRevalidationPaths(
                {
                  category: "propeller",
                  providerProductId,
                  publicComponentHref,
                },
              )
            : [],
        };
      }
      default:
        return assertNever(definition);
    }
  } catch (error) {
    const state =
      error instanceof BatteryPublicationWithdrawalError ||
      error instanceof EscPublicationWithdrawalError ||
      error instanceof FlightControllerPublicationWithdrawalError ||
      error instanceof ComponentPublicationWithdrawalRegistryError ||
      error instanceof FramePublicationWithdrawalError ||
      error instanceof MotorPublicationWithdrawalError ||
      error instanceof PropellerPublicationWithdrawalError
        ? nominalErrorState({ error, category: parsedCategory })
        : unknownErrorState(parsedCategory);

    return { state, revalidationPaths: [] };
  }
}

function assertNever(value: never): never {
  void value;
  throw new Error("Unsupported component publication withdrawal category.");
}
