import {
  ComponentPublicationRegistryError,
  requireAvailableComponentPublicationCategoryDefinition,
  type AvailableComponentPublicationCategory,
} from "../component-publication-registry";
import {
  BatteryPublicationError,
} from "../battery-publication/battery-publication-errors";
import { EscPublicationError } from "../esc-publication/esc-publication-errors";
import { FlightControllerPublicationError } from "../flight-controller-publication/flight-controller-publication-errors";
import { FramePublicationError } from "../frame-publication";
import { MotorPublicationError } from "../motor-publication";
import {
  parseProviderProductComponentPublicationForm,
  ProviderProductComponentPublicationFormError,
} from "../provider-product-component-publication-form";
import { PropellerPublicationError } from "../propeller-publication";
import {
  createProviderProductComponentPublicationRevalidationPaths,
} from "./provider-product-component-publication-action-support";
import type {
  ExecuteProviderProductComponentPublicationActionInput,
  ExecuteProviderProductComponentPublicationActionResult,
  ProviderProductComponentPublicationActionErrorCode,
  ProviderProductComponentPublicationActionState,
} from "./provider-product-component-publication-action-types";

const UNKNOWN_PUBLICATION_MESSAGE =
  "Publication du composant impossible pour le moment.";

export const PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE =
  Object.freeze({
    kind: "idle",
  } as const);

function errorState({
  error,
  category,
}: {
  error: unknown;
  category?: AvailableComponentPublicationCategory;
}): ProviderProductComponentPublicationActionState {
  if (error instanceof ProviderProductComponentPublicationFormError) {
    return {
      kind: "error",
      category,
      code: error.code,
      message: error.message,
      issues: error.issues,
    };
  }

  if (
    error instanceof ComponentPublicationRegistryError ||
    error instanceof BatteryPublicationError ||
    error instanceof EscPublicationError ||
    error instanceof FlightControllerPublicationError ||
    error instanceof FramePublicationError ||
    error instanceof MotorPublicationError ||
    error instanceof PropellerPublicationError
  ) {
    return {
      kind: "error",
      category,
      code: error.code,
      message: error.message,
      issues: [],
    };
  }

  return {
    kind: "error",
    category,
    code: "publication-failed",
    message: UNKNOWN_PUBLICATION_MESSAGE,
    issues: [],
  };
}

function confirmationRequiredState(
  category: AvailableComponentPublicationCategory,
): ProviderProductComponentPublicationActionState {
  return {
    kind: "error",
    category,
    code: "confirmation-required",
    message: "Confirmez explicitement la publication.",
    issues: [
      {
        field: "confirmPublication",
        code: "confirmation-required",
        message: "Confirmation de publication requise.",
      },
    ],
  };
}

export async function executeProviderProductComponentPublicationAction({
  category,
  providerProductId,
  formData,
  lifecycleService,
  evaluationService,
}: ExecuteProviderProductComponentPublicationActionInput): Promise<ExecuteProviderProductComponentPublicationActionResult> {
  let parsedCategory: AvailableComponentPublicationCategory | undefined;

  try {
    const definition =
      requireAvailableComponentPublicationCategoryDefinition(category);

    if (typeof providerProductId !== "string") {
      throw new ProviderProductComponentPublicationFormError(
        "invalid-provider-product-id",
        "Identifiant du produit fournisseur invalide.",
      );
    }

    const parsedForm = parseProviderProductComponentPublicationForm({
      category: definition.category,
      providerProductId,
      formData,
    });
    parsedCategory = parsedForm.category;

    if (parsedForm.intent === "preview") {
      switch (parsedForm.category) {
        case "battery": {
          const evaluation = await evaluationService.evaluate({
            category: "battery",
            parsedForm,
          });

          return {
            state: {
              kind: "validated-preview",
              category: "battery",
              parsedForm,
              evaluation,
            },
            revalidationPaths: [],
          };
        }
        case "esc": {
          const evaluation = await evaluationService.evaluate({
            category: "esc",
            parsedForm,
          });
          return {
            state: {
              kind: "validated-preview",
              category: "esc",
              parsedForm,
              evaluation,
            },
            revalidationPaths: [],
          };
        }
        case "flight-controller": {
          const evaluation = await evaluationService.evaluate({
            category: "flight-controller",
            parsedForm,
          });
          return {
            state: {
              kind: "validated-preview",
              category: "flight-controller",
              parsedForm,
              evaluation,
            },
            revalidationPaths: [],
          };
        }
        case "frame": {
          const evaluation = await evaluationService.evaluate({
            category: "frame",
            parsedForm,
          });

          return {
            state: {
              kind: "validated-preview",
              category: "frame",
              parsedForm,
              evaluation,
            },
            revalidationPaths: [],
          };
        }
        case "motor": {
          const evaluation = await evaluationService.evaluate({
            category: "motor",
            parsedForm,
          });

          return {
            state: {
              kind: "validated-preview",
              category: "motor",
              parsedForm,
              evaluation,
            },
            revalidationPaths: [],
          };
        }
        case "propeller": {
          const evaluation = await evaluationService.evaluate({
            category: "propeller",
            parsedForm,
          });

          return {
            state: {
              kind: "validated-preview",
              category: "propeller",
              parsedForm,
              evaluation,
            },
            revalidationPaths: [],
          };
        }
        default:
          return assertNever(parsedForm);
      }
    }

    if (!parsedForm.confirmed) {
      return {
        state: confirmationRequiredState(parsedForm.category),
        revalidationPaths: [],
      };
    }

    switch (parsedForm.category) {
      case "battery": {
        const evaluation = await evaluationService.evaluate({
          category: "battery",
          parsedForm,
        });

        if (!evaluation.quality.canProceedToPublicationValidation) {
          return {
            state: {
              kind: "error",
              category: "battery",
              code: "publication-failed",
              message:
                "La validation du brouillon batterie ne permet pas la publication.",
              issues: [],
            },
            revalidationPaths: [],
          };
        }

        const result = await lifecycleService.executePublication({
          category: "battery",
          executionArguments: parsedForm.executionArguments,
        });

        return {
          state: { kind: "published", category: "battery", result },
          revalidationPaths:
            createProviderProductComponentPublicationRevalidationPaths({
              category: "battery",
              providerProductId:
                parsedForm.executionArguments.input.providerProductId,
              result,
            }),
        };
      }
      case "esc": {
        const evaluation = await evaluationService.evaluate({
          category: "esc",
          parsedForm,
        });
        if (!evaluation.quality.canProceedToPublicationValidation) {
          return {
            state: {
              kind: "error",
              category: "esc",
              code: "publication-failed",
              message:
                "La validation du brouillon ESC ne permet pas la publication.",
              issues: [],
            },
            revalidationPaths: [],
          };
        }
        const result = await lifecycleService.executePublication({
          category: "esc",
          executionArguments: parsedForm.executionArguments,
        });
        return {
          state: { kind: "published", category: "esc", result },
          revalidationPaths:
            createProviderProductComponentPublicationRevalidationPaths({
              category: "esc",
              providerProductId:
                parsedForm.executionArguments.input.providerProductId,
              result,
            }),
        };
      }
      case "flight-controller": {
        const evaluation = await evaluationService.evaluate({
          category: "flight-controller",
          parsedForm,
        });
        if (!evaluation.quality.canProceedToPublicationValidation) {
          return {
            state: {
              kind: "error",
              category: "flight-controller",
              code: "publication-failed",
              message:
                "La validation du brouillon Flight Controller ne permet pas la publication.",
              issues: [],
            },
            revalidationPaths: [],
          };
        }
        const result = await lifecycleService.executePublication({
          category: "flight-controller",
          executionArguments: parsedForm.executionArguments,
        });
        return {
          state: {
            kind: "published",
            category: "flight-controller",
            result,
          },
          revalidationPaths:
            createProviderProductComponentPublicationRevalidationPaths({
              category: "flight-controller",
              providerProductId:
                parsedForm.executionArguments.input.providerProductId,
              result,
            }),
        };
      }
      case "frame": {
        const result = await lifecycleService.executePublication({
          category: "frame",
          executionArguments: parsedForm.executionArguments,
        });

        return {
          state: { kind: "published", category: "frame", result },
          revalidationPaths:
            createProviderProductComponentPublicationRevalidationPaths({
              category: "frame",
              providerProductId:
                parsedForm.executionArguments.input.providerProductId,
              result,
            }),
        };
      }
      case "motor": {
        const result = await lifecycleService.executePublication({
          category: "motor",
          executionArguments: parsedForm.executionArguments,
        });

        return {
          state: { kind: "published", category: "motor", result },
          revalidationPaths:
            createProviderProductComponentPublicationRevalidationPaths({
              category: "motor",
              providerProductId:
                parsedForm.executionArguments.input.providerProductId,
              result,
            }),
        };
      }
      case "propeller": {
        const result = await lifecycleService.executePublication({
          category: "propeller",
          executionArguments: parsedForm.executionArguments,
        });

        return {
          state: { kind: "published", category: "propeller", result },
          revalidationPaths:
            createProviderProductComponentPublicationRevalidationPaths({
              category: "propeller",
              providerProductId:
                parsedForm.executionArguments.input.providerProductId,
              result,
            }),
        };
      }
      default:
        return assertNever(parsedForm);
    }
  } catch (error) {
    return {
      state: errorState({ error, category: parsedCategory }),
      revalidationPaths: [],
    };
  }
}

function assertNever(value: never): never {
  void value;
  throw new Error("Unsupported component publication action category.");
}

export type { ProviderProductComponentPublicationActionErrorCode };
