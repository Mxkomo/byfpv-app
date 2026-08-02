import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import type { FcEscStackAutomaticSpecs } from "../product-spec-extraction/product-spec-types";
import type { FcEscStackStructuredSpecSourceDraft } from "../provider-product-structured-spec-source";

export type FcEscStackReviewStructuredDraft = Readonly<
  Partial<
    Omit<
      FcEscStackStructuredSpecSourceDraft,
      "draftSourceVersion" | "bundleType" | "items"
    >
  >
> & {
  items: Readonly<{
    flightController: Partial<FlightControllerSpecifications>;
    esc: Partial<EscSpecifications>;
  }>;
};

function hasValue<T>(
  field: { value: T } | undefined,
): field is { value: T } {
  return field !== undefined && field.value !== undefined;
}

function isFcEscStackAutomaticSpecs(
  value: unknown,
): value is FcEscStackAutomaticSpecs {
  return typeof value === "object" && value !== null;
}

/** L'extraction automatique encode l'architecture ESC en "4in1"/"single" ;
 * le catalogue attend un libellé lisible ("4-en-1"). Suggestion seulement,
 * la valeur reste modifiable en Review. */
function suggestEscType(architecture: "single" | "4in1") {
  return architecture === "4in1" ? "4-en-1" : "1-en-1";
}

export function fcEscStackReviewDraftFromExtraction(
  specifications: unknown,
): FcEscStackReviewStructuredDraft {
  const specs = isFcEscStackAutomaticSpecs(specifications)
    ? specifications
    : null;
  const fc = specs?.flightController;
  const esc = specs?.esc;

  return {
    ...(hasValue(specs?.integrationMode)
      ? { integrationMode: specs?.integrationMode?.value }
      : {}),
    ...(hasValue(specs?.mountPatternMm)
      ? { mountPatternMm: specs?.mountPatternMm?.value }
      : {}),
    ...(hasValue(specs?.fcEscConnection)
      ? { fcEscConnection: specs?.fcEscConnection?.value }
      : {}),
    ...(hasValue(specs?.totalWeightGrams)
      ? { totalWeightGrams: specs?.totalWeightGrams?.value }
      : {}),
    items: {
      flightController: {
        ...(hasValue(fc?.mcu) ? { mcu: fc?.mcu?.value } : {}),
        ...(hasValue(fc?.gyro) ? { gyro: fc?.gyro?.value } : {}),
        ...(hasValue(fc?.inputCellMin)
          ? { min_battery_cells: fc?.inputCellMin?.value }
          : {}),
        ...(hasValue(fc?.inputCellMax)
          ? { max_battery_cells: fc?.inputCellMax?.value }
          : {}),
        ...(hasValue(fc?.uartCount)
          ? { uart_count: fc?.uartCount?.value }
          : {}),
        ...(hasValue(fc?.motorOutputCount)
          ? { motor_output_count: fc?.motorOutputCount?.value }
          : {}),
        ...(hasValue(fc?.firmware) ? { firmware: fc?.firmware?.value } : {}),
        ...(hasValue(fc?.hasOsd) ? { has_osd: fc?.hasOsd?.value } : {}),
        ...(hasValue(fc?.hasBarometer)
          ? { has_barometer: fc?.hasBarometer?.value }
          : {}),
        ...(hasValue(fc?.blackboxStorageMb)
          ? { blackbox_storage_mb: fc?.blackboxStorageMb?.value }
          : {}),
        ...(hasValue(fc?.fcWeightGrams)
          ? { fc_weight_grams: fc?.fcWeightGrams?.value }
          : {}),
      },
      esc: {
        ...(hasValue(esc?.architecture)
          ? { esc_type: suggestEscType(esc!.architecture!.value) }
          : {}),
        ...(hasValue(esc?.continuousCurrentA)
          ? { continuous_current_amps: esc?.continuousCurrentA?.value }
          : {}),
        ...(hasValue(esc?.burstCurrentA)
          ? { burst_current_amps: esc?.burstCurrentA?.value }
          : {}),
        ...(hasValue(esc?.inputCellMin)
          ? { min_battery_cells: esc?.inputCellMin?.value }
          : {}),
        ...(hasValue(esc?.inputCellMax)
          ? { max_battery_cells: esc?.inputCellMax?.value }
          : {}),
        ...(hasValue(esc?.motorOutputCount)
          ? { motor_output_count: esc?.motorOutputCount?.value }
          : {}),
        ...(hasValue(esc?.firmware)
          ? { firmware: esc?.firmware?.value }
          : {}),
        ...(hasValue(esc?.powerConnectorType)
          ? { power_connector_type: esc?.powerConnectorType?.value }
          : {}),
        ...(hasValue(esc?.escWeightGrams)
          ? { esc_weight_grams: esc?.escWeightGrams?.value }
          : {}),
      },
    },
  };
}
