import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createBuilderComponentDetailPath } from "../../../[locale]/builder/builder-component-detail";
import {
  safeParseBatterySpecifications,
  type BatterySpecifications,
} from "../../../../features/catalog/battery-specifications";
import {
  safeParseFpvCameraSpecifications,
  type FpvCameraSpecifications,
} from "../../../../features/catalog/fpv-camera-specifications";
import {
  safeParseEscSpecifications,
  type EscSpecifications,
} from "../../../../features/catalog/esc-specifications";
import {
  safeParseFlightControllerSpecifications,
  type FlightControllerSpecifications,
} from "../../../../features/catalog/flight-controller-specifications";
import {
  safeParseFrameSpecifications,
  type FrameSpecifications,
} from "../../../../features/catalog/frame-specifications";
import {
  safeParseMotorSpecifications,
  type MotorSpecifications,
} from "../../../../features/catalog/motor-specifications";
import {
  safeParsePropellerSpecifications,
  type PropellerSpecifications,
} from "../../../../features/catalog/propeller-specifications";
import { createReviewMarketOfferViewModel } from "@/app/review/provider-product-review-ui";
import { getReviewMarketCountryCode } from "@/lib/market/market-server";
import {
  PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE,
} from "@/server/provider-product-component-publication-action";
import {
  PROVIDER_PRODUCT_COMPONENT_PUBLICATION_WITHDRAWAL_INITIAL_STATE,
} from "@/server/provider-product-component-publication-withdrawal-action";
import {
  createPostgresProviderProductComponentPublicationEvaluationService,
} from "@/server/provider-product-component-publication-evaluation";
import {
  canUseProviderProductWithdrawalUi,
  isProviderProductPublicationUiEnabled,
} from "@/server/provider-product-publication/provider-product-publication-ui-access";
import type { ProviderProductPublicationUiState } from "@/server/provider-product-publication/provider-product-publication-ui-state";
import { saveProviderProductBatteryStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-battery-structured-spec-source-action";
import { saveProviderProductFpvCameraStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-fpv-camera-structured-spec-source-action";
import { saveProviderProductFcEscStackStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-fc-esc-stack-structured-spec-source-action";
import { saveProviderProductEscStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-esc-structured-spec-source-action";
import { saveProviderProductFlightControllerStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-flight-controller-structured-spec-source-action";
import { saveProviderProductFrameStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-frame-structured-spec-source-action";
import {
  analyzeFrameReviewVariants,
  parseFrameAutomaticExtraction,
} from "../../../../server/provider-product-review/provider-product-frame-review-preparation";
import { saveProviderProductMotorStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-motor-structured-spec-source-action";
import { saveProviderProductPropellerStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-propeller-structured-spec-source-action";
import { publishProviderProductFcEscStackCanonicalAction } from "@/server/provider-product-review/provider-product-fc-esc-stack-canonical-publication-action";
import { resolveProviderProductFcEscStackPublicationDraft } from "@/server/provider-product-review/provider-product-fc-esc-stack-publication-draft";
import { withdrawProviderProductFcEscStackPublicationAction } from "@/server/provider-product-review/provider-product-fc-esc-stack-publication-withdrawal-action";
import {
  getProviderProductReviewProduct,
} from "@/server/provider-product-review/provider-product-review";
import {
  ProviderProductReviewError,
} from "@/server/provider-product-review/provider-product-review-errors";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import {
  evaluateFrameCommercialConfigurationResolutionFreshness,
  unresolvedFrameVariantAmbiguities,
} from "../../../../server/frame-commercial-configuration-resolution/frame-commercial-configuration-resolution";
import {
  createPostgresFrameRepublicationRepository,
  getFrameRepublicationPreparation,
  isFrameRepublicationUiEnabled,
} from "../../../../server/frame-republication/index";
import {
  canRenderPropellerPublicationWithdrawal,
  getPropellerPublicationPageMode,
} from "./provider-publication-draft-ui";
import {
  submitProviderProductComponentPublicationAction,
} from "./provider-product-component-publication-action";
import {
  resolveBatteryInitialPublicationEvaluationFailure,
  resolveFpvCameraInitialPublicationEvaluationFailure,
  resolveGenericInitialPublicationEvaluationFailure,
  resolveEscInitialPublicationEvaluationFailure,
  resolveFlightControllerInitialPublicationEvaluationFailure,
  resolveFrameInitialPublicationEvaluationFailure,
  resolveMotorInitialPublicationEvaluationFailure,
  resolvePropellerInitialPublicationEvaluationFailure,
} from "./provider-product-component-publication-initial-evaluation-error";
import {
  canRenderGenericPublicationWithdrawal,
  canRenderFramePublicationWithdrawal,
  resolveProviderProductPublicationAvailability,
} from "./provider-product-component-publication-page-routing";
import {
  submitProviderProductComponentPublicationWithdrawalAction,
} from "./provider-product-component-publication-withdrawal-action";
import { ProviderProductFcEscStackCanonicalPublicationForm } from "./provider-product-fc-esc-stack-canonical-publication-form";
import { ProviderProductFcEscStackStructuredSpecSourceForm } from "./provider-product-fc-esc-stack-structured-spec-source-form";
import {
  ProviderProductFcEscStackPublicationControls,
  shouldRenderProviderProductFcEscStackPublicationControls,
} from "./provider-product-fc-esc-stack-publication-controls";
import {
  ProviderProductComponentPublicationWithdrawalForm,
} from "./provider-product-component-publication-withdrawal-form";
import { ProviderProductBatteryPublicationForm } from "./provider-product-battery-publication-form";
import { ProviderProductBatteryStructuredSpecSourceForm } from "./provider-product-battery-structured-spec-source-form";
import {
  loadInitialBatteryPublicationEvaluation,
} from "./provider-product-battery-publication";
import { ProviderProductFpvCameraPublicationForm } from "./provider-product-fpv-camera-publication-form";
import { ProviderProductFpvCameraStructuredSpecSourceForm } from "./provider-product-fpv-camera-structured-spec-source-form";
import {
  loadInitialFpvCameraPublicationEvaluation,
} from "./provider-product-fpv-camera-publication";
import { saveProviderProductVideoTransmitterStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-video-transmitter-structured-spec-source-action";
import { saveProviderProductVideoAntennaStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-video-antenna-structured-spec-source-action";
import { saveProviderProductDigitalVtxSystemStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-digital-vtx-system-structured-spec-source-action";
import { saveProviderProductRadioReceiverStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-radio-receiver-structured-spec-source-action";
import { saveProviderProductGpsModuleStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-gps-module-structured-spec-source-action";
import { saveProviderProductBuzzerStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-buzzer-structured-spec-source-action";
import { buildFieldDefinitions } from "@/server/generic-component-publication/generic-component-publication-config";
import { VIDEO_TRANSMITTER_PUBLICATION_CONFIG } from "@/server/generic-component-publication-configs/video-transmitter-config";
import { VIDEO_ANTENNA_PUBLICATION_CONFIG } from "@/server/generic-component-publication-configs/video-antenna-config";
import { DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG } from "@/server/generic-component-publication-configs/digital-vtx-system-config";
import { RADIO_RECEIVER_PUBLICATION_CONFIG } from "@/server/generic-component-publication-configs/radio-receiver-config";
import { GPS_MODULE_PUBLICATION_CONFIG } from "@/server/generic-component-publication-configs/gps-module-config";
import { BUZZER_PUBLICATION_CONFIG } from "@/server/generic-component-publication-configs/buzzer-config";
import { GenericStructuredSpecSourceForm } from "./generic-structured-spec-source-form";
import { GenericComponentPublicationForm } from "./generic-component-publication-form";
import {
  loadInitialGenericPublicationEvaluation,
  resolveGenericStructuredSpecDraftFromEvaluation,
} from "./generic-component-publication-initial-evaluation";
import { ProviderProductEscPublicationForm } from "./provider-product-esc-publication-form";
import { ProviderProductEscStructuredSpecSourceForm } from "./provider-product-esc-structured-spec-source-form";
import {
  loadInitialEscPublicationEvaluation,
} from "./provider-product-esc-publication";
import { ProviderProductFlightControllerPublicationForm } from "./provider-product-flight-controller-publication-form";
import { ProviderProductFlightControllerStructuredSpecSourceForm } from "./provider-product-flight-controller-structured-spec-source-form";
import {
  loadInitialFlightControllerPublicationEvaluation,
} from "./provider-product-flight-controller-publication";
import { ProviderProductFramePublicationForm } from "./provider-product-frame-publication-form";
import { ProviderProductFrameStructuredSpecSourceForm } from "./provider-product-frame-structured-spec-source-form";
import {
  loadInitialFramePublicationEvaluation,
} from "./provider-product-frame-publication";
import { republishProviderProductFrameAction } from "./provider-product-frame-republication-action";
import { PROVIDER_PRODUCT_FRAME_REPUBLICATION_INITIAL_STATE } from "./provider-product-frame-republication-action-state";
import { ProviderProductFrameRepublicationForm } from "./provider-product-frame-republication-form";
import { ProviderProductMotorPublicationForm } from "./provider-product-motor-publication-form";
import { ProviderProductMotorStructuredSpecSourceForm } from "./provider-product-motor-structured-spec-source-form";
import {
  loadInitialMotorPublicationEvaluation,
} from "./provider-product-motor-publication";
import { createMotorPublicationVariantResolutionKey } from "../../../../server/motor-publication/motor-publication-source";
import { ProviderProductPropellerPublicationForm } from "./provider-product-propeller-publication-form";
import { ProviderProductPropellerStructuredSpecSourceForm } from "./provider-product-propeller-structured-spec-source-form";
import {
  loadInitialPropellerPublicationEvaluation,
} from "./provider-product-propeller-publication";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Préparer la publication | ByFPV",
};

function draftFieldValue<T>(
  field: import("@/server/provider-publication-readiness").DraftField<T>,
): T | undefined {
  return field.status === "missing" ? undefined : field.value;
}

function resolveBatteryStructuredSpecDraftFromEvaluation(
  evaluation: Awaited<
    ReturnType<typeof loadInitialBatteryPublicationEvaluation>
  >["evaluation"],
): BatterySpecifications | null {
  const specifications = evaluation.draft.specifications;
  const parsed = safeParseBatterySpecifications({
    chemistry: draftFieldValue(specifications.chemistry),
    cell_count: draftFieldValue(specifications.cell_count),
    capacity_mah: draftFieldValue(specifications.capacity_mah),
    continuous_discharge_c: draftFieldValue(
      specifications.continuous_discharge_c,
    ),
    burst_discharge_c: draftFieldValue(specifications.burst_discharge_c),
    connector_type: draftFieldValue(specifications.connector_type),
    battery_weight_grams: draftFieldValue(
      specifications.battery_weight_grams,
    ),
  });

  return parsed.success ? parsed.data : null;
}

function resolveFpvCameraStructuredSpecDraftFromEvaluation(
  evaluation: Awaited<
    ReturnType<typeof loadInitialFpvCameraPublicationEvaluation>
  >["evaluation"],
): FpvCameraSpecifications | null {
  const specifications = evaluation.draft.specifications;
  const parsed = safeParseFpvCameraSpecifications({
    camera_type: draftFieldValue(specifications.camera_type) ?? null,
    video_system: draftFieldValue(specifications.video_system),
    sensor_type: draftFieldValue(specifications.sensor_type) ?? null,
    aspect_ratio: draftFieldValue(specifications.aspect_ratio),
    video_resolution: draftFieldValue(specifications.video_resolution),
    frame_rate_fps: draftFieldValue(specifications.frame_rate_fps) ?? null,
    field_of_view_degrees:
      draftFieldValue(specifications.field_of_view_degrees) ?? null,
    min_input_voltage_volts: draftFieldValue(
      specifications.min_input_voltage_volts,
    ),
    max_input_voltage_volts: draftFieldValue(
      specifications.max_input_voltage_volts,
    ),
    camera_format: draftFieldValue(specifications.camera_format) ?? null,
    camera_width_mm: draftFieldValue(specifications.camera_width_mm) ?? null,
    low_light_supported:
      draftFieldValue(specifications.low_light_supported) ?? null,
    camera_weight_grams:
      draftFieldValue(specifications.camera_weight_grams) ?? null,
    video_ecosystem: draftFieldValue(specifications.video_ecosystem) ?? null,
  });

  return parsed.success ? parsed.data : null;
}

function resolveEscStructuredSpecDraftFromEvaluation(
  evaluation: Awaited<ReturnType<typeof loadInitialEscPublicationEvaluation>>["evaluation"],
): EscSpecifications | null {
  const specifications = evaluation.draft.specifications;
  const parsed = safeParseEscSpecifications({
    esc_type: draftFieldValue(specifications.esc_type),
    motor_output_count: draftFieldValue(specifications.motor_output_count),
    continuous_current_amps: draftFieldValue(specifications.continuous_current_amps),
    burst_current_amps: draftFieldValue(specifications.burst_current_amps),
    min_battery_cells: draftFieldValue(specifications.min_battery_cells),
    max_battery_cells: draftFieldValue(specifications.max_battery_cells),
    mount_pattern_mm: draftFieldValue(specifications.mount_pattern_mm),
    firmware: draftFieldValue(specifications.firmware),
    power_connector_type: draftFieldValue(specifications.power_connector_type),
    esc_weight_grams: draftFieldValue(specifications.esc_weight_grams),
  });

  return parsed.success ? parsed.data : null;
}

function resolveFlightControllerStructuredSpecDraftFromEvaluation(
  evaluation: Awaited<
    ReturnType<typeof loadInitialFlightControllerPublicationEvaluation>
  >["evaluation"],
): FlightControllerSpecifications | null {
  const specifications = evaluation.draft.specifications;
  const parsed = safeParseFlightControllerSpecifications({
    controller_type: draftFieldValue(specifications.controller_type),
    mcu: draftFieldValue(specifications.mcu),
    gyro: draftFieldValue(specifications.gyro),
    uart_count: draftFieldValue(specifications.uart_count),
    motor_output_count: draftFieldValue(specifications.motor_output_count),
    min_battery_cells: draftFieldValue(specifications.min_battery_cells),
    max_battery_cells: draftFieldValue(specifications.max_battery_cells),
    mount_pattern_mm: draftFieldValue(specifications.mount_pattern_mm),
    firmware: draftFieldValue(specifications.firmware),
    has_osd: draftFieldValue(specifications.has_osd),
    blackbox_storage_mb: draftFieldValue(specifications.blackbox_storage_mb),
    has_barometer: draftFieldValue(specifications.has_barometer),
    fc_weight_grams: draftFieldValue(specifications.fc_weight_grams),
  });

  return parsed.success ? parsed.data : null;
}

function resolveFrameStructuredSpecDraftFromEvaluation(
  evaluation: Awaited<
    ReturnType<typeof loadInitialFramePublicationEvaluation>
  >["evaluation"],
): FrameSpecifications | null {
  const specifications = evaluation.draft.specifications;
  const parsed = safeParseFrameSpecifications({
    wheelbase_mm: draftFieldValue(specifications.wheelbase_mm),
    max_prop_size_inches: draftFieldValue(
      specifications.max_prop_size_inches,
    ),
    motor_mount_patterns_mm: draftFieldValue(
      specifications.motor_mount_patterns_mm,
    ),
    stack_mount_patterns_mm: draftFieldValue(
      specifications.stack_mount_patterns_mm,
    ),
    camera_widths_mm: draftFieldValue(specifications.camera_widths_mm),
    frame_weight_grams: draftFieldValue(specifications.frame_weight_grams),
    frame_format: draftFieldValue(specifications.frame_format),
  });

  return parsed.success ? parsed.data : null;
}

function resolveMotorStructuredSpecDraftFromEvaluation(
  evaluation: Awaited<
    ReturnType<typeof loadInitialMotorPublicationEvaluation>
  >["evaluation"],
): MotorSpecifications | null {
  const specifications = evaluation.draft.specifications;
  const parsed = safeParseMotorSpecifications({
    stator_width_mm: draftFieldValue(specifications.stator_width_mm),
    stator_height_mm: draftFieldValue(specifications.stator_height_mm),
    kv: draftFieldValue(specifications.kv),
    mount_pattern_mm: draftFieldValue(specifications.mount_pattern_mm),
    propeller_mount_type: draftFieldValue(
      specifications.propeller_mount_type,
    ),
    shaft_diameter_mm: draftFieldValue(specifications.shaft_diameter_mm),
    motor_weight_grams: draftFieldValue(specifications.motor_weight_grams),
    min_battery_cells: draftFieldValue(specifications.min_battery_cells),
    max_battery_cells: draftFieldValue(specifications.max_battery_cells),
  });

  return parsed.success ? parsed.data : null;
}

function resolvePropellerStructuredSpecDraftFromEvaluation(
  evaluation: Awaited<
    ReturnType<typeof loadInitialPropellerPublicationEvaluation>
  >["evaluation"],
): PropellerSpecifications | null {
  const specifications = evaluation.draft.specifications;
  const parsed = safeParsePropellerSpecifications({
    diameter_inches: draftFieldValue(specifications.diameter_inches),
    pitch_inches: draftFieldValue(specifications.pitch_inches),
    blade_count: draftFieldValue(specifications.blade_count),
    shaft_hole_mm: draftFieldValue(specifications.shaft_hole_mm),
    hub_thickness_mm: draftFieldValue(specifications.hub_thickness_mm),
    material: draftFieldValue(specifications.material),
    mount_type: draftFieldValue(specifications.mount_type),
    propeller_weight_grams: draftFieldValue(
      specifications.propeller_weight_grams,
    ),
  });

  return parsed.success ? parsed.data : null;
}

function getRuntimeOrNotFound() {
  try {
    return getProviderProductReviewRuntime();
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) {
      notFound();
    }

    throw error;
  }
}

function UnsupportedDraftMessage({
  providerProductId,
  message,
}: {
  providerProductId: string;
  message: string;
}) {
  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-4xl flex-col gap-6">
        <Link
          href={`/review/${providerProductId}`}
          className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
        >
          Retour à la fiche review
        </Link>
        <div className="rounded-md border border-zinc-200 bg-white p-5">
          <p className="text-sm font-semibold uppercase text-zinc-500">
            Préparer la publication
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-normal text-zinc-950">
            Brouillon non disponible
          </h1>
          <p className="mt-4 text-sm font-semibold text-zinc-700">{message}</p>
        </div>
      </section>
    </main>
  );
}

function ExistingPublicationState({
  providerProductId,
  publicationState,
  publicationEnabled,
  withdrawalEnabled,
}: {
  providerProductId: string;
  publicationState: Exclude<ProviderProductPublicationUiState, { kind: "none" }>;
  publicationEnabled: boolean;
  withdrawalEnabled: boolean;
}) {
  const href =
    publicationState.publicationStatus === "published" &&
    publicationState.publicComponentSlug &&
    publicationState.publicComponentCategorySlug
      ? createBuilderComponentDetailPath(
          publicationState.publicComponentCategorySlug,
          publicationState.publicComponentSlug,
        )
      : null;
  const title =
    publicationState.publicationStatus === "published"
      ? "Composant publié"
      : publicationState.publicationStatus === "withdrawn"
        ? "Publication retirée"
        : publicationState.publicComponentId
          ? "Liaison existante"
          : "Publication préparée";
  const message =
    publicationState.publicationStatus === "published"
      ? "Ce produit fournisseur est déjà publié. Cette page ne propose pas une deuxième création."
      : publicationState.publicationStatus === "withdrawn"
        ? "Cette publication a été retirée et ne peut pas être republiée depuis cette interface."
        : publicationState.publicComponentId
          ? "Une liaison avec un composant public existe déjà. Cette interface ne crée pas de deuxième composant."
          : "Une publication non publiée existe sans composant lié. Le formulaire peut encore être utilisé.";

  if (
    publicationState.publicationStatus === "unpublished" &&
    !publicationState.publicComponentId
  ) {
    return null;
  }

  const framePublicComponentSlug =
    publicationState.publicComponentSlug;
  const frameWithdrawalVisible =
    href !== null &&
    framePublicComponentSlug !== null &&
    canRenderFramePublicationWithdrawal({
      publicationEnabled,
      withdrawalEnabled,
      publicationStatus: publicationState.publicationStatus,
      publicComponentId: publicationState.publicComponentId,
      publicComponentCategory:
        publicationState.publicComponentCategorySlug,
    });
  const motorWithdrawalVisible =
    canRenderGenericPublicationWithdrawal({
      category: "motor",
      publicationEnabled,
      withdrawalEnabled,
      publicationStatus: publicationState.publicationStatus,
      publicComponentId: publicationState.publicComponentId,
      publicComponentCategory:
        publicationState.publicComponentCategorySlug,
    });
  const batteryWithdrawalVisible =
    canRenderGenericPublicationWithdrawal({
      category: "battery",
      publicationEnabled,
      withdrawalEnabled,
      publicationStatus: publicationState.publicationStatus,
      publicComponentId: publicationState.publicComponentId,
      publicComponentCategory:
        publicationState.publicComponentCategorySlug,
    });
  const escWithdrawalVisible =
    canRenderGenericPublicationWithdrawal({
      category: "esc",
      publicationEnabled,
      withdrawalEnabled,
      publicationStatus: publicationState.publicationStatus,
      publicComponentId: publicationState.publicComponentId,
      publicComponentCategory:
        publicationState.publicComponentCategorySlug,
    });
  const flightControllerWithdrawalVisible =
    canRenderGenericPublicationWithdrawal({
      category: "flight-controller",
      publicationEnabled,
      withdrawalEnabled,
      publicationStatus: publicationState.publicationStatus,
      publicComponentId: publicationState.publicComponentId,
      publicComponentCategory:
        publicationState.publicComponentCategorySlug,
    });
  const propellerWithdrawalVisible =
    canRenderPropellerPublicationWithdrawal({
      withdrawalEnabled:
        withdrawalEnabled &&
        publicationState.publicComponentCategorySlug === "propeller",
      publicationState,
    });
  const genericWithdrawalCategory = frameWithdrawalVisible
    ? "frame"
    : motorWithdrawalVisible
      ? "motor"
      : propellerWithdrawalVisible
        ? "propeller"
        : batteryWithdrawalVisible
          ? "battery"
          : escWithdrawalVisible
            ? "esc"
            : flightControllerWithdrawalVisible
              ? "flight-controller"
              : null;

  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-4xl flex-col gap-6">
        <Link
          href={`/review/${providerProductId}`}
          className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
        >
          Retour à la fiche review
        </Link>
        {genericWithdrawalCategory ? (
          <ProviderProductComponentPublicationWithdrawalForm
            action={submitProviderProductComponentPublicationWithdrawalAction.bind(
              null,
              genericWithdrawalCategory,
              providerProductId,
              href,
            )}
            category={genericWithdrawalCategory}
            publicComponentSlug={publicationState.publicComponentSlug}
            publicComponentHref={href}
            initialState={
              PROVIDER_PRODUCT_COMPONENT_PUBLICATION_WITHDRAWAL_INITIAL_STATE
            }
          />
        ) : (
          <div className="rounded-md border border-zinc-200 bg-white p-5">
            <p className="text-sm font-semibold uppercase text-zinc-500">
              Publication fournisseur
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-normal text-zinc-950">
              {title}
            </h1>
            <p className="mt-4 text-sm font-semibold text-zinc-700">{message}</p>
            {publicationState.publicComponentSlug ? (
              <p className="mt-4 text-sm font-semibold text-zinc-700">
                Slug public : {publicationState.publicComponentSlug}
              </p>
            ) : null}
            {href ? (
              <Link
                href={href}
                className="mt-5 inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 bg-zinc-950 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
              >
                Voir le composant public
              </Link>
            ) : null}
          </div>
        )}
      </section>
    </main>
  );
}

export default async function ProviderPublicationDraftPage({
  params,
}: {
  params: Promise<{ providerProductId: string }>;
}) {
  const { providerProductId } = await params;
  const runtime = getRuntimeOrNotFound();
  const publicationState =
    await runtime.publicationReadModel.getPublicationUiState({
      providerProductId,
    });
  const publicationEnabled = isProviderProductPublicationUiEnabled(process.env);
  const withdrawalEnabled = canUseProviderProductWithdrawalUi(process.env);
  const republicationEnabled = isFrameRepublicationUiEnabled(process.env);

  if (
    shouldRenderProviderProductFcEscStackPublicationControls(publicationState)
  ) {
    return (
      <main className="min-h-screen px-6 py-10 sm:px-10">
        <section className="mx-auto flex max-w-4xl flex-col gap-6">
          <Link
            href={`/review/${providerProductId}`}
            className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            Retour à la fiche review
          </Link>
          <ProviderProductFcEscStackPublicationControls
            providerProductId={providerProductId}
            publicationState={publicationState.fcEscStackPublication}
            withdrawalEnabled={withdrawalEnabled}
            withdrawalAction={
              withdrawProviderProductFcEscStackPublicationAction
            }
          />
        </section>
      </main>
    );
  }

  const pageMode = getPropellerPublicationPageMode(publicationState);

  if (
    publicationState.kind === "publication" &&
    publicationState.publicationStatus === "withdrawn" &&
    publicationState.publicComponentCategorySlug === "frame" &&
    republicationEnabled
  ) {
    const preparation = await getFrameRepublicationPreparation({
      repository: createPostgresFrameRepublicationRepository({
        config: { databaseUrl: runtime.databaseUrl },
        sql: runtime.sql,
      }),
      providerProductId,
    });

    return (
      <main className="min-h-screen bg-zinc-950 px-6 py-10 sm:px-10">
        <section className="mx-auto flex max-w-4xl flex-col gap-6">
          <Link
            href={`/review/${providerProductId}`}
            className="text-sm font-semibold text-zinc-200 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            Retour à la fiche Review
          </Link>
          <ProviderProductFrameRepublicationForm
            action={republishProviderProductFrameAction.bind(
              null,
              providerProductId,
            )}
            initialState={PROVIDER_PRODUCT_FRAME_REPUBLICATION_INITIAL_STATE}
            preparation={preparation}
          />
        </section>
      </main>
    );
  }

  if (publicationState.kind === "publication" && pageMode !== "form") {
    return (
      <ExistingPublicationState
        providerProductId={providerProductId}
        publicationState={publicationState}
        publicationEnabled={publicationEnabled}
        withdrawalEnabled={withdrawalEnabled}
      />
    );
  }

  const activeMarket = await getReviewMarketCountryCode();
  const product = await getProviderProductReviewProduct({
    repository: runtime.repository,
    providerProductId,
    marketCountryCode: activeMarket,
  }).catch((error) => {
    if (
      error instanceof ProviderProductReviewError &&
      error.code === "not-found"
    ) {
      notFound();
    }

    throw error;
  });
  const publicationAvailability =
    resolveProviderProductPublicationAvailability({
      reviewStatus: product.reviewStatus,
      reviewedCategory: product.reviewedCategory,
      structuredSource: product.structuredSpecSource,
    });
  const pageRoute =
    publicationAvailability.kind === "ready"
      ? publicationAvailability.route
      : null;
  const reviewMarketOffer = createReviewMarketOfferViewModel({
    marketOffer: product.marketOffer,
    activeMarket,
  });
  const publicationMarketOffer = {
    marketLabel: reviewMarketOffer.marketLabel,
    formattedPrice: product.marketOffer?.price
      ? reviewMarketOffer.priceLabel
      : "Prix indisponible",
    affiliateHref: reviewMarketOffer.purchaseUrl,
    affiliateDisplayValue: reviewMarketOffer.affiliateUrl,
    availabilityLabel: reviewMarketOffer.availabilityLabel,
    scope: reviewMarketOffer.scope,
  };
  const fcEscStackDraftSource =
    resolveProviderProductFcEscStackPublicationDraft(product);

  if (publicationAvailability.kind !== "ready") {
    return (
      <UnsupportedDraftMessage
        providerProductId={providerProductId}
        message={publicationAvailability.message}
      />
    );
  }

  if (pageRoute === "fc-esc-stack") {
    if (!publicationEnabled) {
      return (
        <UnsupportedDraftMessage
          providerProductId={providerProductId}
          message="Publication fournisseur désactivée."
        />
      );
    }

    const existingStructuredSource =
      await runtime.structuredSpecSourceRepository.getFcEscStackSource(
        providerProductId,
      );
    if (!existingStructuredSource) {
      return (
        <UnsupportedDraftMessage
          providerProductId={providerProductId}
          message="La source technique structurée FC + ESC est manquante."
        />
      );
    }
    const initialDraft =
      existingStructuredSource?.specs ??
      (fcEscStackDraftSource.kind === "available"
        ? fcEscStackDraftSource.draft
        : null);

    return (
      <main className="min-h-screen px-6 py-10 sm:px-10">
        <section className="mx-auto flex max-w-5xl flex-col gap-6">
          <Link
            href={`/review/${providerProductId}`}
            className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            Retour à la fiche review
          </Link>
          <ProviderProductFcEscStackStructuredSpecSourceForm
            action={saveProviderProductFcEscStackStructuredSpecSourceAction}
            providerProductId={providerProductId}
            initialDraft={initialDraft}
          />
          {existingStructuredSource ? (
            <p className="text-xs text-zinc-500">
              Source privée mise à jour le{" "}
              {existingStructuredSource.updatedAt.toISOString()}.
            </p>
          ) : null}
          {fcEscStackDraftSource.kind === "available" ? (
            <ProviderProductFcEscStackCanonicalPublicationForm
              key={`fc-esc-stack-${providerProductId}-${existingStructuredSource?.revision ?? "none"}`}
              action={publishProviderProductFcEscStackCanonicalAction}
              extractionId={fcEscStackDraftSource.extractionId}
              extractorVersion={fcEscStackDraftSource.extractorVersion}
              draft={fcEscStackDraftSource.draft}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
            />
          ) : null}
        </section>
      </main>
    );
  }

  switch (pageRoute) {
    case "generic-battery": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation =
        await loadInitialBatteryPublicationEvaluation({
          providerProductId,
          evaluationService,
        }).catch((error) => {
          const failure =
            resolveBatteryInitialPublicationEvaluationFailure(error);

          if (failure === "not-found") {
            notFound();
          }

          return null;
        });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon batterie est temporairement indisponible."
          />
        );
      }

      const existingStructuredSource =
        await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "battery",
        );
      const { evaluation } = initialEvaluation;
      const structuredSpecInitialDraft =
        existingStructuredSource?.specs ??
        resolveBatteryStructuredSpecDraftFromEvaluation(evaluation);
      const action =
        submitProviderProductComponentPublicationAction.bind(
          null,
          "battery",
          providerProductId,
        );
      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Publication non enregistrée
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication batterie
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                Les données techniques de référence sont la source unique des
                spécifications publiées. L’aperçu ne permet de modifier que
                l’identité publique et les confirmations de publication.
              </p>
            </header>

            <ProviderProductBatteryStructuredSpecSourceForm
              action={saveProviderProductBatteryStructuredSpecSourceAction}
              providerProductId={providerProductId}
              initialDraft={structuredSpecInitialDraft}
            />
            {existingStructuredSource ? (
              <p className="text-xs text-zinc-500">
                Source privée de la batterie, révision{" "}
                {existingStructuredSource.revision}, mise à jour le{" "}
                {existingStructuredSource.updatedAt.toISOString()}.
              </p>
            ) : null}
            <ProviderProductBatteryPublicationForm
              key={`battery-${providerProductId}-${existingStructuredSource?.revision ?? "none"}`}
              action={action}
              initialState={
                PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE
              }
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
            />
          </section>
        </main>
      );
    }
    case "generic-fpv-camera": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation =
        await loadInitialFpvCameraPublicationEvaluation({
          providerProductId,
          evaluationService,
        }).catch((error) => {
          const failure =
            resolveFpvCameraInitialPublicationEvaluationFailure(error);

          if (failure === "not-found") {
            notFound();
          }

          return null;
        });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon caméra FPV est temporairement indisponible."
          />
        );
      }

      const existingStructuredSource =
        await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "fpv-camera",
        );
      const { evaluation } = initialEvaluation;
      const structuredSpecInitialDraft =
        existingStructuredSource?.specs ??
        resolveFpvCameraStructuredSpecDraftFromEvaluation(evaluation);
      const action =
        submitProviderProductComponentPublicationAction.bind(
          null,
          "fpv-camera",
          providerProductId,
        );
      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Publication non enregistrée
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication caméra FPV
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                Les données techniques de référence sont la source unique des
                spécifications publiées. L’aperçu ne permet de modifier que
                l’identité publique et les confirmations de publication.
              </p>
            </header>

            <ProviderProductFpvCameraStructuredSpecSourceForm
              action={saveProviderProductFpvCameraStructuredSpecSourceAction}
              providerProductId={providerProductId}
              initialDraft={structuredSpecInitialDraft}
            />
            {existingStructuredSource ? (
              <p className="text-xs text-zinc-500">
                Source privée de la caméra FPV, révision{" "}
                {existingStructuredSource.revision}, mise à jour le{" "}
                {existingStructuredSource.updatedAt.toISOString()}.
              </p>
            ) : null}
            <ProviderProductFpvCameraPublicationForm
              key={`fpv-camera-${providerProductId}-${existingStructuredSource?.revision ?? "none"}`}
              action={action}
              initialState={
                PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE
              }
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
            />
          </section>
        </main>
      );
    }
    case "generic-video-transmitter": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation = await loadInitialGenericPublicationEvaluation({
        category: "video-transmitter",
        providerProductId,
        evaluationService,
      }).catch((error) => {
        const failure = resolveGenericInitialPublicationEvaluationFailure(error);

        if (failure === "not-found") {
          notFound();
        }

        return null;
      });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon émetteur vidéo est temporairement indisponible."
          />
        );
      }

      const existingStructuredSource =
        await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "video-transmitter",
        );
      const { evaluation } = initialEvaluation;
      const videoTransmitterFields = buildFieldDefinitions(
        VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
      );
      const structuredSpecInitialDraft =
        existingStructuredSource?.specs ??
        resolveGenericStructuredSpecDraftFromEvaluation(
          VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
          evaluation,
        );
      const action = submitProviderProductComponentPublicationAction.bind(
        null,
        "video-transmitter",
        providerProductId,
      );
      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Publication non enregistrée
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication émetteur vidéo
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                Les données techniques de référence sont la source unique des
                spécifications publiées. L’aperçu ne permet de modifier que
                l’identité publique et les confirmations de publication.
              </p>
            </header>

            <GenericStructuredSpecSourceForm
              action={saveProviderProductVideoTransmitterStructuredSpecSourceAction}
              providerProductId={providerProductId}
              categoryDisplayName={
                VIDEO_TRANSMITTER_PUBLICATION_CONFIG.categoryDisplayName
              }
              fields={videoTransmitterFields}
              initialDraft={structuredSpecInitialDraft}
            />
            {existingStructuredSource ? (
              <p className="text-xs text-zinc-500">
                Source privée de l’émetteur vidéo, révision{" "}
                {existingStructuredSource.revision}, mise à jour le{" "}
                {existingStructuredSource.updatedAt.toISOString()}.
              </p>
            ) : null}
            <GenericComponentPublicationForm
              key={`video-transmitter-${providerProductId}-${existingStructuredSource?.revision ?? "none"}`}
              category="video-transmitter"
              categoryDisplayName={
                VIDEO_TRANSMITTER_PUBLICATION_CONFIG.categoryDisplayName
              }
              fields={videoTransmitterFields}
              action={action}
              initialState={PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE}
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
            />
          </section>
        </main>
      );
    }
    case "generic-video-antenna": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation = await loadInitialGenericPublicationEvaluation({
        category: "video-antenna",
        providerProductId,
        evaluationService,
      }).catch((error) => {
        const failure = resolveGenericInitialPublicationEvaluationFailure(error);

        if (failure === "not-found") {
          notFound();
        }

        return null;
      });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon antenne vidéo est temporairement indisponible."
          />
        );
      }

      const existingStructuredSource =
        await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "video-antenna",
        );
      const { evaluation } = initialEvaluation;
      const videoAntennaFields = buildFieldDefinitions(
        VIDEO_ANTENNA_PUBLICATION_CONFIG,
      );
      const structuredSpecInitialDraft =
        existingStructuredSource?.specs ??
        resolveGenericStructuredSpecDraftFromEvaluation(
          VIDEO_ANTENNA_PUBLICATION_CONFIG,
          evaluation,
        );
      const action = submitProviderProductComponentPublicationAction.bind(
        null,
        "video-antenna",
        providerProductId,
      );
      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Publication non enregistrée
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication antenne vidéo
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                Les données techniques de référence sont la source unique des
                spécifications publiées. L’aperçu ne permet de modifier que
                l’identité publique et les confirmations de publication.
              </p>
            </header>

            <GenericStructuredSpecSourceForm
              action={saveProviderProductVideoAntennaStructuredSpecSourceAction}
              providerProductId={providerProductId}
              categoryDisplayName={
                VIDEO_ANTENNA_PUBLICATION_CONFIG.categoryDisplayName
              }
              fields={videoAntennaFields}
              initialDraft={structuredSpecInitialDraft}
            />
            {existingStructuredSource ? (
              <p className="text-xs text-zinc-500">
                Source privée de l’antenne vidéo, révision{" "}
                {existingStructuredSource.revision}, mise à jour le{" "}
                {existingStructuredSource.updatedAt.toISOString()}.
              </p>
            ) : null}
            <GenericComponentPublicationForm
              key={`video-antenna-${providerProductId}-${existingStructuredSource?.revision ?? "none"}`}
              category="video-antenna"
              categoryDisplayName={
                VIDEO_ANTENNA_PUBLICATION_CONFIG.categoryDisplayName
              }
              fields={videoAntennaFields}
              action={action}
              initialState={PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE}
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
            />
          </section>
        </main>
      );
    }
    case "generic-digital-vtx-system": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation = await loadInitialGenericPublicationEvaluation({
        category: "digital-vtx-system",
        providerProductId,
        evaluationService,
      }).catch((error) => {
        const failure = resolveGenericInitialPublicationEvaluationFailure(error);

        if (failure === "not-found") {
          notFound();
        }

        return null;
      });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon système vidéo numérique est temporairement indisponible."
          />
        );
      }

      const existingStructuredSource =
        await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "digital-vtx-system",
        );
      const { evaluation } = initialEvaluation;
      const digitalVtxSystemFields = buildFieldDefinitions(
        DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
      );
      const structuredSpecInitialDraft =
        existingStructuredSource?.specs ??
        resolveGenericStructuredSpecDraftFromEvaluation(
          DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
          evaluation,
        );
      const action = submitProviderProductComponentPublicationAction.bind(
        null,
        "digital-vtx-system",
        providerProductId,
      );
      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Publication non enregistrée
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication système vidéo numérique
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                Les données techniques de référence sont la source unique des
                spécifications publiées. L’aperçu ne permet de modifier que
                l’identité publique et les confirmations de publication.
              </p>
            </header>

            <GenericStructuredSpecSourceForm
              action={saveProviderProductDigitalVtxSystemStructuredSpecSourceAction}
              providerProductId={providerProductId}
              categoryDisplayName={
                DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG.categoryDisplayName
              }
              fields={digitalVtxSystemFields}
              initialDraft={structuredSpecInitialDraft}
            />
            {existingStructuredSource ? (
              <p className="text-xs text-zinc-500">
                Source privée du système vidéo numérique, révision{" "}
                {existingStructuredSource.revision}, mise à jour le{" "}
                {existingStructuredSource.updatedAt.toISOString()}.
              </p>
            ) : null}
            <GenericComponentPublicationForm
              key={`digital-vtx-system-${providerProductId}-${existingStructuredSource?.revision ?? "none"}`}
              category="digital-vtx-system"
              categoryDisplayName={
                DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG.categoryDisplayName
              }
              fields={digitalVtxSystemFields}
              action={action}
              initialState={PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE}
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
            />
          </section>
        </main>
      );
    }
    case "generic-radio-receiver": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation = await loadInitialGenericPublicationEvaluation({
        category: "radio-receiver",
        providerProductId,
        evaluationService,
      }).catch((error) => {
        const failure = resolveGenericInitialPublicationEvaluationFailure(error);

        if (failure === "not-found") {
          notFound();
        }

        return null;
      });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon récepteur radio est temporairement indisponible."
          />
        );
      }

      const existingStructuredSource =
        await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "radio-receiver",
        );
      const { evaluation } = initialEvaluation;
      const radioReceiverFields = buildFieldDefinitions(
        RADIO_RECEIVER_PUBLICATION_CONFIG,
      );
      const structuredSpecInitialDraft =
        existingStructuredSource?.specs ??
        resolveGenericStructuredSpecDraftFromEvaluation(
          RADIO_RECEIVER_PUBLICATION_CONFIG,
          evaluation,
        );
      const action = submitProviderProductComponentPublicationAction.bind(
        null,
        "radio-receiver",
        providerProductId,
      );
      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Publication non enregistrée
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication récepteur radio
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                Les données techniques de référence sont la source unique des
                spécifications publiées. L’aperçu ne permet de modifier que
                l’identité publique et les confirmations de publication.
              </p>
            </header>

            <GenericStructuredSpecSourceForm
              action={saveProviderProductRadioReceiverStructuredSpecSourceAction}
              providerProductId={providerProductId}
              categoryDisplayName={
                RADIO_RECEIVER_PUBLICATION_CONFIG.categoryDisplayName
              }
              fields={radioReceiverFields}
              initialDraft={structuredSpecInitialDraft}
            />
            {existingStructuredSource ? (
              <p className="text-xs text-zinc-500">
                Source privée du récepteur radio, révision{" "}
                {existingStructuredSource.revision}, mise à jour le{" "}
                {existingStructuredSource.updatedAt.toISOString()}.
              </p>
            ) : null}
            <GenericComponentPublicationForm
              key={`radio-receiver-${providerProductId}-${existingStructuredSource?.revision ?? "none"}`}
              category="radio-receiver"
              categoryDisplayName={
                RADIO_RECEIVER_PUBLICATION_CONFIG.categoryDisplayName
              }
              fields={radioReceiverFields}
              action={action}
              initialState={PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE}
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
            />
          </section>
        </main>
      );
    }
    case "generic-gps-module": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation = await loadInitialGenericPublicationEvaluation({
        category: "gps-module",
        providerProductId,
        evaluationService,
      }).catch((error) => {
        const failure = resolveGenericInitialPublicationEvaluationFailure(error);

        if (failure === "not-found") {
          notFound();
        }

        return null;
      });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon module GPS est temporairement indisponible."
          />
        );
      }

      const existingStructuredSource =
        await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "gps-module",
        );
      const { evaluation } = initialEvaluation;
      const gpsModuleFields = buildFieldDefinitions(
        GPS_MODULE_PUBLICATION_CONFIG,
      );
      const structuredSpecInitialDraft =
        existingStructuredSource?.specs ??
        resolveGenericStructuredSpecDraftFromEvaluation(
          GPS_MODULE_PUBLICATION_CONFIG,
          evaluation,
        );
      const action = submitProviderProductComponentPublicationAction.bind(
        null,
        "gps-module",
        providerProductId,
      );
      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Publication non enregistrée
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication module GPS
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                Les données techniques de référence sont la source unique des
                spécifications publiées. L’aperçu ne permet de modifier que
                l’identité publique et les confirmations de publication.
              </p>
            </header>

            <GenericStructuredSpecSourceForm
              action={saveProviderProductGpsModuleStructuredSpecSourceAction}
              providerProductId={providerProductId}
              categoryDisplayName={
                GPS_MODULE_PUBLICATION_CONFIG.categoryDisplayName
              }
              fields={gpsModuleFields}
              initialDraft={structuredSpecInitialDraft}
            />
            {existingStructuredSource ? (
              <p className="text-xs text-zinc-500">
                Source privée du module GPS, révision{" "}
                {existingStructuredSource.revision}, mise à jour le{" "}
                {existingStructuredSource.updatedAt.toISOString()}.
              </p>
            ) : null}
            <GenericComponentPublicationForm
              key={`gps-module-${providerProductId}-${existingStructuredSource?.revision ?? "none"}`}
              category="gps-module"
              categoryDisplayName={
                GPS_MODULE_PUBLICATION_CONFIG.categoryDisplayName
              }
              fields={gpsModuleFields}
              action={action}
              initialState={PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE}
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
            />
          </section>
        </main>
      );
    }
    case "generic-buzzer": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation = await loadInitialGenericPublicationEvaluation({
        category: "buzzer",
        providerProductId,
        evaluationService,
      }).catch((error) => {
        const failure = resolveGenericInitialPublicationEvaluationFailure(error);

        if (failure === "not-found") {
          notFound();
        }

        return null;
      });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon buzzer est temporairement indisponible."
          />
        );
      }

      const existingStructuredSource =
        await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "buzzer",
        );
      const { evaluation } = initialEvaluation;
      const buzzerFields = buildFieldDefinitions(BUZZER_PUBLICATION_CONFIG);
      const structuredSpecInitialDraft =
        existingStructuredSource?.specs ??
        resolveGenericStructuredSpecDraftFromEvaluation(
          BUZZER_PUBLICATION_CONFIG,
          evaluation,
        );
      const action = submitProviderProductComponentPublicationAction.bind(
        null,
        "buzzer",
        providerProductId,
      );
      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Publication non enregistrée
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication buzzer
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                Les données techniques de référence sont la source unique des
                spécifications publiées. L’aperçu ne permet de modifier que
                l’identité publique et les confirmations de publication.
              </p>
            </header>

            <GenericStructuredSpecSourceForm
              action={saveProviderProductBuzzerStructuredSpecSourceAction}
              providerProductId={providerProductId}
              categoryDisplayName={
                BUZZER_PUBLICATION_CONFIG.categoryDisplayName
              }
              fields={buzzerFields}
              initialDraft={structuredSpecInitialDraft}
            />
            {existingStructuredSource ? (
              <p className="text-xs text-zinc-500">
                Source privée du buzzer, révision{" "}
                {existingStructuredSource.revision}, mise à jour le{" "}
                {existingStructuredSource.updatedAt.toISOString()}.
              </p>
            ) : null}
            <GenericComponentPublicationForm
              key={`buzzer-${providerProductId}-${existingStructuredSource?.revision ?? "none"}`}
              category="buzzer"
              categoryDisplayName={
                BUZZER_PUBLICATION_CONFIG.categoryDisplayName
              }
              fields={buzzerFields}
              action={action}
              initialState={PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE}
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
            />
          </section>
        </main>
      );
    }
    case "generic-esc": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation =
        await loadInitialEscPublicationEvaluation({
          providerProductId,
          evaluationService,
        }).catch((error) => {
          const failure =
            resolveEscInitialPublicationEvaluationFailure(error);

          if (failure === "not-found") {
            notFound();
          }

          return null;
        });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon ESC est temporairement indisponible."
          />
        );
      }

      const existingStructuredSource =
        await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "esc",
        );
      const { evaluation } = initialEvaluation;
      const structuredSpecInitialDraft =
        existingStructuredSource?.specs ??
        resolveEscStructuredSpecDraftFromEvaluation(evaluation);
      const action =
        submitProviderProductComponentPublicationAction.bind(
          null,
          "esc",
          providerProductId,
        );
      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Publication non enregistrée
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication ESC
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                Les données techniques de référence sont la source unique des
                spécifications publiées. L’aperçu ne permet de modifier que
                l’identité publique et les confirmations de publication.
              </p>
            </header>

            <ProviderProductEscStructuredSpecSourceForm
              action={saveProviderProductEscStructuredSpecSourceAction}
              providerProductId={providerProductId}
              initialDraft={structuredSpecInitialDraft}
            />
            {existingStructuredSource ? (
              <p className="text-xs text-zinc-500">
                Source privée ESC, révision {existingStructuredSource.revision},
                mise à jour le {existingStructuredSource.updatedAt.toISOString()}.
              </p>
            ) : null}
            <ProviderProductEscPublicationForm
              key={`esc-${providerProductId}-${existingStructuredSource?.revision ?? "none"}`}
              action={action}
              initialState={
                PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE
              }
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
            />
          </section>
        </main>
      );
    }
    case "generic-flight-controller": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation =
        await loadInitialFlightControllerPublicationEvaluation({
          providerProductId,
          evaluationService,
        }).catch((error) => {
          const failure =
            resolveFlightControllerInitialPublicationEvaluationFailure(error);

          if (failure === "not-found") {
            notFound();
          }

          return null;
        });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon contrôleur de vol est temporairement indisponible."
          />
        );
      }

      const existingStructuredSource =
        await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "flight-controller",
        );
      const { evaluation } = initialEvaluation;
      const structuredSpecInitialDraft =
        existingStructuredSource?.specs ??
        resolveFlightControllerStructuredSpecDraftFromEvaluation(evaluation);
      const action =
        submitProviderProductComponentPublicationAction.bind(
          null,
          "flight-controller",
          providerProductId,
        );

      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Publication non enregistrée
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication du contrôleur de vol
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                Les données techniques de référence sont la source unique des
                spécifications publiées. L’aperçu ne permet de modifier que
                l’identité publique et les confirmations de publication.
              </p>
            </header>

            <ProviderProductFlightControllerStructuredSpecSourceForm
              action={
                saveProviderProductFlightControllerStructuredSpecSourceAction
              }
              providerProductId={providerProductId}
              initialDraft={structuredSpecInitialDraft}
            />
            {existingStructuredSource ? (
              <p className="text-xs text-zinc-500">
                Source privée du contrôleur de vol, révision{" "}
                {existingStructuredSource.revision}, mise à jour le{" "}
                {existingStructuredSource.updatedAt.toISOString()}.
              </p>
            ) : null}
            <ProviderProductFlightControllerPublicationForm
              key={`flight-controller-${providerProductId}-${existingStructuredSource?.revision ?? "none"}`}
              action={action}
              initialState={
                PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE
              }
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
            />
          </section>
        </main>
      );
    }
    case "generic-frame": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation =
        await loadInitialFramePublicationEvaluation({
          providerProductId,
          evaluationService,
        }).catch((error) => {
          const failure =
            resolveFrameInitialPublicationEvaluationFailure(error);

          if (failure === "not-found") {
            notFound();
          }

          return null;
        });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon frame est temporairement indisponible."
          />
        );
      }

      const existingStructuredSource =
        await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "frame",
        );
      const { evaluation } = initialEvaluation;
      const structuredSpecInitialDraft =
        existingStructuredSource?.specs ??
        resolveFrameStructuredSpecDraftFromEvaluation(evaluation);
      const automaticFrameExtraction =
        product.automaticSpecExtraction?.category === "frame"
          ? parseFrameAutomaticExtraction(product.automaticSpecExtraction.specs)
          : null;
      const frameVariantAnalysis = analyzeFrameReviewVariants({
        title: product.title,
        classification: product.classification,
      });
      const frameCommercialResolution =
        await runtime.frameCommercialConfigurationResolutionRepository.getCurrentResolution(
          providerProductId,
        );
      const frameCommercialResolutionFreshness =
        evaluateFrameCommercialConfigurationResolutionFreshness({
          providerProductId,
          sourceSnapshotId: product.sourceSnapshotId ?? null,
          analysis: frameVariantAnalysis,
          resolution: frameCommercialResolution,
        });
      const unresolvedFrameAmbiguities = unresolvedFrameVariantAmbiguities({
        analysis: frameVariantAnalysis,
        resolutionFresh: frameCommercialResolutionFreshness.fresh,
      });
      const action =
        submitProviderProductComponentPublicationAction.bind(
          null,
          "frame",
          providerProductId,
        );

      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Publication non enregistrée
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication frame
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                Les données techniques de référence sont la source unique des
                spécifications publiées. L’aperçu ne permet de modifier que
                l’identité publique et les confirmations de publication.
              </p>
            </header>

            <ProviderProductFrameStructuredSpecSourceForm
              action={saveProviderProductFrameStructuredSpecSourceAction}
              providerProductId={providerProductId}
              initialDraft={structuredSpecInitialDraft}
              automaticExtraction={automaticFrameExtraction}
              sourceSnapshotId={product.sourceSnapshotId ?? ""}
              automaticExtractionId={
                product.automaticSpecExtraction?.id ?? ""
              }
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
              variantAmbiguities={unresolvedFrameAmbiguities}
              detectedCommercialConfigurations={
                frameVariantAnalysis.detectedCommercialConfigurations
              }
            />
            {existingStructuredSource ? (
              <p className="text-xs text-zinc-500">
                Source privée de la frame, révision{" "}
                {existingStructuredSource.revision}, mise à jour le{" "}
                {existingStructuredSource.updatedAt.toISOString()}.
              </p>
            ) : null}
            <ProviderProductFramePublicationForm
              key={`frame-${providerProductId}-${existingStructuredSource?.revision ?? "none"}`}
              action={action}
              initialState={
                PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE
              }
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
            />
          </section>
        </main>
      );
    }
    case "generic-motor": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation =
        await loadInitialMotorPublicationEvaluation({
          providerProductId,
          evaluationService,
        }).catch((error) => {
          const failure =
            resolveMotorInitialPublicationEvaluationFailure(error);

          if (failure === "not-found") {
            notFound();
          }

          return null;
        });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon moteur est temporairement indisponible."
          />
        );
      }

      const existingStructuredSource =
        await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "motor",
        );
      const { evaluation } = initialEvaluation;
      const structuredSpecInitialDraft =
        existingStructuredSource?.specs ??
        resolveMotorStructuredSpecDraftFromEvaluation(evaluation);
      const action =
        submitProviderProductComponentPublicationAction.bind(
          null,
          "motor",
          providerProductId,
        );
      const motorVariantResolutionKey =
        createMotorPublicationVariantResolutionKey(product.variantResolution);

      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Publication non enregistrée
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication moteur
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                Les données techniques de référence sont la source unique des
                spécifications publiées. L’aperçu ne permet de modifier que
                l’identité publique et les confirmations de publication.
              </p>
            </header>

            <ProviderProductMotorStructuredSpecSourceForm
              action={saveProviderProductMotorStructuredSpecSourceAction}
              providerProductId={providerProductId}
              initialDraft={structuredSpecInitialDraft}
            />
            {existingStructuredSource ? (
              <p className="text-xs text-zinc-500">
                Source privée du moteur, révision{" "}
                {existingStructuredSource.revision}, mise à jour le{" "}
                {existingStructuredSource.updatedAt.toISOString()}.
              </p>
            ) : null}
            <ProviderProductMotorPublicationForm
              key={`motor-${providerProductId}-${existingStructuredSource?.revision ?? "none"}-${motorVariantResolutionKey}`}
              action={action}
              initialState={
                PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE
              }
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
              variantResolutionKey={motorVariantResolutionKey}
            />
          </section>
        </main>
      );
    }
    case "generic-propeller": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation =
        await loadInitialPropellerPublicationEvaluation({
          providerProductId,
          evaluationService,
        }).catch((error) => {
          const failure =
            resolvePropellerInitialPublicationEvaluationFailure(error);

          if (failure === "not-found") {
            notFound();
          }

          return null;
        });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon hélice est temporairement indisponible."
          />
        );
      }

      const existingStructuredSource =
        await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "propeller",
        );
      const { evaluation } = initialEvaluation;
      const structuredSpecInitialDraft =
        existingStructuredSource?.specs ??
        resolvePropellerStructuredSpecDraftFromEvaluation(evaluation);
      const action =
        submitProviderProductComponentPublicationAction.bind(
          null,
          "propeller",
          providerProductId,
        );

      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Publication non enregistrée
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication hélice
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                Les données techniques de référence sont la source unique des
                spécifications publiées. L’aperçu ne permet de modifier que
                l’identité publique et les confirmations de publication.
              </p>
            </header>

            <ProviderProductPropellerStructuredSpecSourceForm
              action={saveProviderProductPropellerStructuredSpecSourceAction}
              providerProductId={providerProductId}
              initialDraft={structuredSpecInitialDraft}
            />
            {existingStructuredSource ? (
              <p className="text-xs text-zinc-500">
                Source privée de l’hélice, révision{" "}
                {existingStructuredSource.revision}, mise à jour le{" "}
                {existingStructuredSource.updatedAt.toISOString()}.
              </p>
            ) : null}
            <ProviderProductPropellerPublicationForm
              key={`propeller-${providerProductId}-${existingStructuredSource?.revision ?? "none"}`}
              action={action}
              initialState={
                PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE
              }
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
              structuredSourceRevision={
                existingStructuredSource?.revision ?? null
              }
            />
          </section>
        </main>
      );
    }
    default:
      return (
        <UnsupportedDraftMessage
          providerProductId={providerProductId}
          message="Cette catégorie ne dispose pas encore d'un parcours de publication."
        />
      );
  }
}
