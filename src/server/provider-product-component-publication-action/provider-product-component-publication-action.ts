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
  type ParsedProviderProductComponentPublicationForm,
} from "../provider-product-component-publication-form";
import { PropellerPublicationError } from "../propeller-publication";
import {
  createProviderProductComponentPublicationRevalidationPaths,
} from "./provider-product-component-publication-action-support";
import {
  hydrateProviderProductComponentPublicationFormFromStructuredSource,
} from "./provider-product-component-publication-structured-source";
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

function previewRequiredState(
  category: AvailableComponentPublicationCategory,
): ProviderProductComponentPublicationActionState {
  return {
    kind: "error",
    category,
    code: "preview-required",
    message: "Recalculez et validez la preview avant de publier.",
    issues: [
      {
        field: "intent",
        code: "preview-required",
        message: "Preview de publication valide requise.",
      },
    ],
  };
}

function matchesValidatedPreview({
  previousState,
  parsedForm,
  structuredSourceRevision,
}: {
  previousState: ProviderProductComponentPublicationActionState | undefined;
  parsedForm: ParsedProviderProductComponentPublicationForm;
  structuredSourceRevision: number;
}) {
  return (
    previousState?.kind === "validated-preview" &&
    previousState.category === parsedForm.category &&
    previousState.structuredSourceRevision === structuredSourceRevision &&
    JSON.stringify(previousState.parsedForm.executionArguments) ===
      JSON.stringify(parsedForm.executionArguments)
  );
}

function publicationExecutionArguments<
  TParsedForm extends ParsedProviderProductComponentPublicationForm,
>(
  parsedForm: TParsedForm,
  structuredSourceRevision: number | undefined,
): TParsedForm["executionArguments"] {
  if (structuredSourceRevision === undefined) {
    return parsedForm.executionArguments;
  }

  return {
    ...parsedForm.executionArguments,
    input: {
      ...parsedForm.executionArguments.input,
      structuredSourceRevision,
    },
  } as unknown as TParsedForm["executionArguments"];
}

export async function executeProviderProductComponentPublicationAction({
  category,
  providerProductId,
  formData,
  lifecycleService,
  evaluationService,
  structuredSpecSourceRepository,
  previousState,
}: ExecuteProviderProductComponentPublicationActionInput): Promise<ExecuteProviderProductComponentPublicationActionResult> {
  let parsedCategory: AvailableComponentPublicationCategory | undefined;

  try {
    const definition =
      requireAvailableComponentPublicationCategoryDefinition(category);

    if (
      typeof providerProductId !== "string" ||
      !providerProductId.trim()
    ) {
      throw new ProviderProductComponentPublicationFormError(
        "invalid-provider-product-id",
        "Identifiant du produit fournisseur invalide.",
      );
    }

    const normalizedProviderProductId = providerProductId.trim();
    const structuredSourceHydration = structuredSpecSourceRepository
      ? await hydrateProviderProductComponentPublicationFormFromStructuredSource({
            category: definition.category,
            providerProductId: normalizedProviderProductId,
            formData,
            repository: structuredSpecSourceRepository,
          })
      : null;
    const publicationFormData =
      structuredSourceHydration?.formData ?? formData;
    const parsedForm = parseProviderProductComponentPublicationForm({
      category: definition.category,
      providerProductId: normalizedProviderProductId,
      formData: publicationFormData,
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
              ...(structuredSourceHydration
                ? { structuredSourceRevision: structuredSourceHydration.revision }
                : {}),
            },
            revalidationPaths: [],
          };
        }
        case "fpv-camera": {
          const evaluation = await evaluationService.evaluate({
            category: "fpv-camera",
            parsedForm,
          });
          return {
            state: {
              kind: "validated-preview",
              category: "fpv-camera",
              parsedForm,
              evaluation,
              ...(structuredSourceHydration
                ? { structuredSourceRevision: structuredSourceHydration.revision }
                : {}),
            },
            revalidationPaths: [],
          };
        }
        case "video-transmitter": {
          const evaluation = await evaluationService.evaluate({
            category: "video-transmitter",
            parsedForm,
          });
          return {
            state: {
              kind: "validated-preview",
              category: "video-transmitter",
              parsedForm,
              evaluation,
              ...(structuredSourceHydration
                ? { structuredSourceRevision: structuredSourceHydration.revision }
                : {}),
            },
            revalidationPaths: [],
          };
        }
        case "video-antenna": {
          const evaluation = await evaluationService.evaluate({
            category: "video-antenna",
            parsedForm,
          });
          return {
            state: {
              kind: "validated-preview",
              category: "video-antenna",
              parsedForm,
              evaluation,
              ...(structuredSourceHydration
                ? { structuredSourceRevision: structuredSourceHydration.revision }
                : {}),
            },
            revalidationPaths: [],
          };
        }
        case "digital-vtx-system": {
          const evaluation = await evaluationService.evaluate({
            category: "digital-vtx-system",
            parsedForm,
          });
          return {
            state: {
              kind: "validated-preview",
              category: "digital-vtx-system",
              parsedForm,
              evaluation,
              ...(structuredSourceHydration
                ? { structuredSourceRevision: structuredSourceHydration.revision }
                : {}),
            },
            revalidationPaths: [],
          };
        }
        case "radio-receiver": {
          const evaluation = await evaluationService.evaluate({
            category: "radio-receiver",
            parsedForm,
          });
          return {
            state: {
              kind: "validated-preview",
              category: "radio-receiver",
              parsedForm,
              evaluation,
              ...(structuredSourceHydration
                ? { structuredSourceRevision: structuredSourceHydration.revision }
                : {}),
            },
            revalidationPaths: [],
          };
        }
        case "gps-module": {
          const evaluation = await evaluationService.evaluate({
            category: "gps-module",
            parsedForm,
          });
          return {
            state: {
              kind: "validated-preview",
              category: "gps-module",
              parsedForm,
              evaluation,
              ...(structuredSourceHydration
                ? { structuredSourceRevision: structuredSourceHydration.revision }
                : {}),
            },
            revalidationPaths: [],
          };
        }
        case "buzzer": {
          const evaluation = await evaluationService.evaluate({
            category: "buzzer",
            parsedForm,
          });
          return {
            state: {
              kind: "validated-preview",
              category: "buzzer",
              parsedForm,
              evaluation,
              ...(structuredSourceHydration
                ? { structuredSourceRevision: structuredSourceHydration.revision }
                : {}),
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
              ...(structuredSourceHydration
                ? { structuredSourceRevision: structuredSourceHydration.revision }
                : {}),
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
              ...(structuredSourceHydration
                ? { structuredSourceRevision: structuredSourceHydration.revision }
                : {}),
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
              ...(structuredSourceHydration
                ? { structuredSourceRevision: structuredSourceHydration.revision }
                : {}),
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
              technicalReference: evaluation.technicalReference,
              humanConfirmations: {
                identity:
                  parsedForm.executionArguments.input.humanConfirmations
                    ?.identity ?? false,
                specifications:
                  parsedForm.executionArguments.input.humanConfirmations
                    ?.specifications ?? false,
              },
              ...(structuredSourceHydration
                ? { structuredSourceRevision: structuredSourceHydration.revision }
                : {}),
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
              ...(structuredSourceHydration
                ? { structuredSourceRevision: structuredSourceHydration.revision }
                : {}),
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

    if (
      structuredSourceHydration &&
      !matchesValidatedPreview({
        previousState,
        parsedForm,
        structuredSourceRevision: structuredSourceHydration.revision,
      })
    ) {
      return {
        state: previewRequiredState(parsedForm.category),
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
          executionArguments: publicationExecutionArguments(
            parsedForm,
            structuredSourceHydration?.revision,
          ),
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
      case "fpv-camera": {
        const evaluation = await evaluationService.evaluate({
          category: "fpv-camera",
          parsedForm,
        });

        if (!evaluation.quality.canProceedToPublicationValidation) {
          return {
            state: {
              kind: "error",
              category: "fpv-camera",
              code: "publication-failed",
              message:
                "La validation du brouillon caméra FPV ne permet pas la publication.",
              issues: [],
            },
            revalidationPaths: [],
          };
        }

        const result = await lifecycleService.executePublication({
          category: "fpv-camera",
          executionArguments: publicationExecutionArguments(
            parsedForm,
            structuredSourceHydration?.revision,
          ),
        });

        return {
          state: { kind: "published", category: "fpv-camera", result },
          revalidationPaths:
            createProviderProductComponentPublicationRevalidationPaths({
              category: "fpv-camera",
              providerProductId:
                parsedForm.executionArguments.input.providerProductId,
              result,
            }),
        };
      }
      case "video-transmitter": {
        const evaluation = await evaluationService.evaluate({
          category: "video-transmitter",
          parsedForm,
        });

        if (!evaluation.quality.canProceedToPublicationValidation) {
          return {
            state: {
              kind: "error",
              category: "video-transmitter",
              code: "publication-failed",
              message:
                "La validation du brouillon émetteur vidéo ne permet pas la publication.",
              issues: [],
            },
            revalidationPaths: [],
          };
        }

        const result = await lifecycleService.executePublication({
          category: "video-transmitter",
          executionArguments: publicationExecutionArguments(
            parsedForm,
            structuredSourceHydration?.revision,
          ),
        });

        return {
          state: { kind: "published", category: "video-transmitter", result },
          revalidationPaths:
            createProviderProductComponentPublicationRevalidationPaths({
              category: "video-transmitter",
              providerProductId:
                parsedForm.executionArguments.input.providerProductId,
              result,
            }),
        };
      }
      case "video-antenna": {
        const evaluation = await evaluationService.evaluate({
          category: "video-antenna",
          parsedForm,
        });

        if (!evaluation.quality.canProceedToPublicationValidation) {
          return {
            state: {
              kind: "error",
              category: "video-antenna",
              code: "publication-failed",
              message:
                "La validation du brouillon antenne vidéo ne permet pas la publication.",
              issues: [],
            },
            revalidationPaths: [],
          };
        }

        const result = await lifecycleService.executePublication({
          category: "video-antenna",
          executionArguments: publicationExecutionArguments(
            parsedForm,
            structuredSourceHydration?.revision,
          ),
        });

        return {
          state: { kind: "published", category: "video-antenna", result },
          revalidationPaths:
            createProviderProductComponentPublicationRevalidationPaths({
              category: "video-antenna",
              providerProductId:
                parsedForm.executionArguments.input.providerProductId,
              result,
            }),
        };
      }
      case "digital-vtx-system": {
        const evaluation = await evaluationService.evaluate({
          category: "digital-vtx-system",
          parsedForm,
        });

        if (!evaluation.quality.canProceedToPublicationValidation) {
          return {
            state: {
              kind: "error",
              category: "digital-vtx-system",
              code: "publication-failed",
              message:
                "La validation du brouillon système vidéo numérique ne permet pas la publication.",
              issues: [],
            },
            revalidationPaths: [],
          };
        }

        const result = await lifecycleService.executePublication({
          category: "digital-vtx-system",
          executionArguments: publicationExecutionArguments(
            parsedForm,
            structuredSourceHydration?.revision,
          ),
        });

        return {
          state: { kind: "published", category: "digital-vtx-system", result },
          revalidationPaths:
            createProviderProductComponentPublicationRevalidationPaths({
              category: "digital-vtx-system",
              providerProductId:
                parsedForm.executionArguments.input.providerProductId,
              result,
            }),
        };
      }
      case "radio-receiver": {
        const evaluation = await evaluationService.evaluate({
          category: "radio-receiver",
          parsedForm,
        });

        if (!evaluation.quality.canProceedToPublicationValidation) {
          return {
            state: {
              kind: "error",
              category: "radio-receiver",
              code: "publication-failed",
              message:
                "La validation du brouillon récepteur radio ne permet pas la publication.",
              issues: [],
            },
            revalidationPaths: [],
          };
        }

        const result = await lifecycleService.executePublication({
          category: "radio-receiver",
          executionArguments: publicationExecutionArguments(
            parsedForm,
            structuredSourceHydration?.revision,
          ),
        });

        return {
          state: { kind: "published", category: "radio-receiver", result },
          revalidationPaths:
            createProviderProductComponentPublicationRevalidationPaths({
              category: "radio-receiver",
              providerProductId:
                parsedForm.executionArguments.input.providerProductId,
              result,
            }),
        };
      }
      case "gps-module": {
        const evaluation = await evaluationService.evaluate({
          category: "gps-module",
          parsedForm,
        });

        if (!evaluation.quality.canProceedToPublicationValidation) {
          return {
            state: {
              kind: "error",
              category: "gps-module",
              code: "publication-failed",
              message:
                "La validation du brouillon module GPS ne permet pas la publication.",
              issues: [],
            },
            revalidationPaths: [],
          };
        }

        const result = await lifecycleService.executePublication({
          category: "gps-module",
          executionArguments: publicationExecutionArguments(
            parsedForm,
            structuredSourceHydration?.revision,
          ),
        });

        return {
          state: { kind: "published", category: "gps-module", result },
          revalidationPaths:
            createProviderProductComponentPublicationRevalidationPaths({
              category: "gps-module",
              providerProductId:
                parsedForm.executionArguments.input.providerProductId,
              result,
            }),
        };
      }
      case "buzzer": {
        const evaluation = await evaluationService.evaluate({
          category: "buzzer",
          parsedForm,
        });

        if (!evaluation.quality.canProceedToPublicationValidation) {
          return {
            state: {
              kind: "error",
              category: "buzzer",
              code: "publication-failed",
              message:
                "La validation du brouillon buzzer ne permet pas la publication.",
              issues: [],
            },
            revalidationPaths: [],
          };
        }

        const result = await lifecycleService.executePublication({
          category: "buzzer",
          executionArguments: publicationExecutionArguments(
            parsedForm,
            structuredSourceHydration?.revision,
          ),
        });

        return {
          state: { kind: "published", category: "buzzer", result },
          revalidationPaths:
            createProviderProductComponentPublicationRevalidationPaths({
              category: "buzzer",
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
          executionArguments: publicationExecutionArguments(
            parsedForm,
            structuredSourceHydration?.revision,
          ),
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
          executionArguments: publicationExecutionArguments(
            parsedForm,
            structuredSourceHydration?.revision,
          ),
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
          executionArguments: publicationExecutionArguments(
            parsedForm,
            structuredSourceHydration?.revision,
          ),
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
        const validatedPreviewExecutionArguments =
          structuredSourceHydration &&
          previousState?.kind === "validated-preview" &&
          previousState.category === "motor"
            ? previousState.parsedForm.executionArguments
            : parsedForm.executionArguments;
        const result = await lifecycleService.executePublication({
          category: "motor",
          executionArguments: publicationExecutionArguments(
            {
              ...parsedForm,
              executionArguments: validatedPreviewExecutionArguments,
            },
            structuredSourceHydration?.revision,
          ),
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
          executionArguments: publicationExecutionArguments(
            parsedForm,
            structuredSourceHydration?.revision,
          ),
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
