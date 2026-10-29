import { createHash } from "node:crypto";
import type { ComponentBundleIntegrationMode } from "../../features/catalog/component-bundle";
import { normalizeMountPatternMm } from "../../features/compatibility/normalize-mount-pattern";
import {
  EscSpecificationsSchema,
  type EscSpecifications,
} from "../../features/catalog/esc-specifications";
import {
  IntegratedRadioReceiverSpecificationsSchema,
  IntegratedVideoTransmitterSpecificationsSchema,
  type IntegratedRadioReceiverSpecifications,
  type IntegratedVideoTransmitterSpecifications,
} from "../../features/catalog/aio-integrated-specifications";
import {
  FlightControllerSpecificationsSchema,
  type FlightControllerSpecifications,
} from "../../features/catalog/flight-controller-specifications";
import {
  FC_ESC_STACK_PUBLICATION_QUALITY_VERSION,
  type FcEscStackPublicationBlocker,
  type FcEscStackPublicationBlockerCode,
  type FcEscStackPublicationDraft,
  type FcEscStackPublicationIssueDetail,
  type FcEscStackPublicationPreparation,
  type FcEscStackPublicationWarning,
  type FcEscStackPublicationWarningCode,
  type PublishableFcEscStack,
} from "./fc-esc-stack-publication-types";

type NormalizedDraft = Readonly<{
  providerProductId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  mountPatternMm: string;
  fcEscConnection: string;
}>;

function normalizeRequiredText(value: string) {
  return value.trim();
}

function normalizeOptionalText(value: string | null) {
  if (value === null) return null;
  return value.trim() || null;
}

function isIntegrationMode(
  value: string,
): value is ComponentBundleIntegrationMode {
  return value === "two-board-stack" || value === "aio";
}

function normalizeDraft(draft: FcEscStackPublicationDraft): NormalizedDraft {
  return Object.freeze({
    providerProductId: normalizeRequiredText(draft.providerProductId),
    brand: normalizeRequiredText(draft.brand),
    model: normalizeRequiredText(draft.model),
    slug: normalizeRequiredText(draft.slug),
    description: normalizeOptionalText(draft.description),
    imageUrl: normalizeOptionalText(draft.imageUrl),
    mountPatternMm: normalizeRequiredText(draft.mountPatternMm),
    fcEscConnection: normalizeRequiredText(draft.fcEscConnection),
  });
}

function immutableDetails(
  details: Readonly<Record<string, FcEscStackPublicationIssueDetail>>,
) {
  return Object.freeze({ ...details });
}

function blocker(
  code: FcEscStackPublicationBlockerCode,
  message: string,
  fields: readonly string[],
  details: Readonly<Record<string, FcEscStackPublicationIssueDetail>> = {},
): FcEscStackPublicationBlocker {
  return Object.freeze({
    code,
    severity: "blocking",
    message,
    fields: Object.freeze([...fields]),
    details: immutableDetails(details),
    fingerprint: null,
  });
}

function warningFingerprint(
  providerProductId: string,
  code: FcEscStackPublicationWarningCode,
  details: Readonly<Record<string, FcEscStackPublicationIssueDetail>>,
) {
  const canonicalDetails = Object.fromEntries(
    Object.entries(details).sort(([left], [right]) => left.localeCompare(right)),
  );
  const canonical = JSON.stringify({
    version: FC_ESC_STACK_PUBLICATION_QUALITY_VERSION,
    scope: { providerProductId, bundleType: "fc-esc-stack" },
    code,
    details: canonicalDetails,
  });
  return `${FC_ESC_STACK_PUBLICATION_QUALITY_VERSION}:${createHash("sha256")
    .update(canonical)
    .digest("hex")}`;
}

function warning(
  providerProductId: string,
  code: FcEscStackPublicationWarningCode,
  message: string,
  fields: readonly string[],
  details: Readonly<Record<string, FcEscStackPublicationIssueDetail>> = {},
): FcEscStackPublicationWarning {
  const frozenDetails = immutableDetails(details);
  return Object.freeze({
    code,
    severity: "warning",
    message,
    fields: Object.freeze([...fields]),
    details: frozenDetails,
    fingerprint: warningFingerprint(providerProductId, code, frozenDetails),
  });
}

function addBlocker(
  blockers: FcEscStackPublicationBlocker[],
  next: FcEscStackPublicationBlocker,
) {
  if (
    blockers.some(
      (current) =>
        current.code === next.code &&
        current.fields.join("\u0000") === next.fields.join("\u0000"),
    )
  ) {
    return;
  }
  blockers.push(next);
}

function validateCommonFields(
  draft: FcEscStackPublicationDraft,
  normalized: NormalizedDraft,
  blockers: FcEscStackPublicationBlocker[],
) {
  if (!normalized.providerProductId) {
    addBlocker(
      blockers,
      blocker(
        "missing-provider-product-id",
        "Le produit fournisseur est requis.",
        ["providerProductId"],
      ),
    );
  }
  if (draft.bundleType !== "fc-esc-stack") {
    addBlocker(
      blockers,
      blocker("invalid-bundle-type", "Le type de bundle est invalide.", [
        "bundleType",
      ]),
    );
  }
  if (
    draft.integrationMode !== "two-board-stack" &&
    draft.integrationMode !== "aio"
  ) {
    addBlocker(
      blockers,
      blocker(
        "invalid-integration-mode",
        "Le mode d'intégration est invalide.",
        ["integrationMode"],
      ),
    );
  }
  for (const [value, code, field, message] of [
    [normalized.brand, "missing-brand", "brand", "La marque est requise."],
    [normalized.model, "missing-model", "model", "Le modèle est requis."],
    [normalized.slug, "missing-slug", "slug", "Le slug est requis."],
    [
      normalized.mountPatternMm,
      "missing-mount-pattern",
      "mountPatternMm",
      "L'entraxe de montage est requis.",
    ],
  ] as const) {
    if (!value) addBlocker(blockers, blocker(code, message, [field]));
  }
  if (!normalized.fcEscConnection) {
    addBlocker(
      blockers,
      blocker(
        "invalid-connection",
        "La connexion entre le contrôleur de vol et l'ESC est requise.",
        ["fcEscConnection"],
      ),
    );
  }
  if (
    !Number.isFinite(draft.totalWeightGrams) ||
    draft.totalWeightGrams <= 0
  ) {
    addBlocker(
      blockers,
      blocker(
        "invalid-total-weight",
        "Le poids total doit être strictement positif.",
        ["totalWeightGrams"],
      ),
    );
  }
  if (
    draft.stackHeightMm !== null &&
    (!Number.isFinite(draft.stackHeightMm) || draft.stackHeightMm <= 0)
  ) {
    addBlocker(
      blockers,
      blocker(
        "invalid-stack-height",
        "La hauteur de stack doit être strictement positive lorsqu'elle est fournie.",
        ["stackHeightMm"],
      ),
    );
  }
}

function validateIntegration(
  draft: FcEscStackPublicationDraft,
  normalized: NormalizedDraft,
  blockers: FcEscStackPublicationBlocker[],
) {
  if (
    draft.integrationMode === "aio" &&
    normalized.fcEscConnection !== "integrated"
  ) {
    addBlocker(
      blockers,
      blocker(
        "invalid-connection",
        "Une stack AIO doit déclarer une connexion intégrée.",
        ["integrationMode", "fcEscConnection"],
      ),
    );
  }
  if (
    draft.integrationMode === "two-board-stack" &&
    normalized.fcEscConnection === "integrated"
  ) {
    addBlocker(
      blockers,
      blocker(
        "invalid-connection",
        "Une stack à deux cartes doit déclarer une connexion non intégrée.",
        ["integrationMode", "fcEscConnection"],
      ),
    );
  }
}

function validateItems(
  draft: FcEscStackPublicationDraft,
  blockers: FcEscStackPublicationBlocker[],
) {
  const flightControllerItems = draft.items.filter(
    (item) => item.role === "flight-controller",
  );
  const escItems = draft.items.filter((item) => item.role === "esc");

  draft.items.forEach((item, index) => {
    if (
      item.role !== "flight-controller" &&
      item.role !== "esc" &&
      item.role !== "radio-receiver" &&
      item.role !== "video-transmitter"
    ) {
      addBlocker(
        blockers,
        blocker(
          "invalid-member-role",
          "Le rôle d'un membre de la stack est invalide.",
          [`items.${index}.role`],
        ),
      );
    }
  });

  if (flightControllerItems.length === 0) {
    addBlocker(
      blockers,
      blocker(
        "missing-flight-controller",
        "La projection Flight Controller est requise.",
        ["items.flightController"],
      ),
    );
  } else if (flightControllerItems.length > 1) {
    addBlocker(
      blockers,
      blocker(
        "duplicate-member-role",
        "Le rôle Flight Controller ne peut apparaître qu'une fois.",
        ["items.flightController"],
        { role: "flight-controller" },
      ),
    );
  }

  if (escItems.length === 0) {
    addBlocker(
      blockers,
      blocker("missing-esc", "La projection ESC est requise.", ["items.esc"]),
    );
  } else if (escItems.length > 1) {
    addBlocker(
      blockers,
      blocker(
        "duplicate-member-role",
        "Le rôle ESC ne peut apparaître qu'une fois.",
        ["items.esc"],
        { role: "esc" },
      ),
    );
  }

  const flightControllerResult = flightControllerItems[0]
    ? FlightControllerSpecificationsSchema.safeParse(
        flightControllerItems[0].specifications,
      )
    : null;
  const escResult = escItems[0]
    ? EscSpecificationsSchema.safeParse(escItems[0].specifications)
    : null;

  if (flightControllerResult && !flightControllerResult.success) {
    addBlocker(
      blockers,
      blocker(
        "invalid-flight-controller-specifications",
        "Les spécifications Flight Controller sont invalides.",
        ["items.flightController.specifications"],
      ),
    );
  }
  if (escResult && !escResult.success) {
    addBlocker(
      blockers,
      blocker(
        "invalid-esc-specifications",
        "Les spécifications ESC sont invalides.",
        ["items.esc.specifications"],
      ),
    );
  }

  // Integrated receiver / VTX: a whoop AIO only, at most one of each.
  const integrated = (
    role: "radio-receiver" | "video-transmitter",
    field: "radioReceiver" | "videoTransmitter",
  ) => {
    const items = draft.items.filter((item) => item.role === role);
    if (items.length === 0) return null;
    if (draft.integrationMode !== "aio") {
      addBlocker(
        blockers,
        blocker(
          "integrated-item-on-two-board-stack",
          "Seule une carte AIO peut intégrer un récepteur ou un émetteur vidéo.",
          [`items.${field}`],
          { role },
        ),
      );
      return null;
    }
    if (items.length > 1) {
      addBlocker(
        blockers,
        blocker(
          "duplicate-member-role",
          "Un rôle intégré ne peut apparaître qu'une fois.",
          [`items.${field}`],
          { role },
        ),
      );
      return null;
    }
    return items[0]!.specifications;
  };
  const radioReceiverSource = integrated("radio-receiver", "radioReceiver");
  const videoTransmitterSource = integrated("video-transmitter", "videoTransmitter");
  const radioReceiverResult =
    radioReceiverSource === null
      ? null
      : IntegratedRadioReceiverSpecificationsSchema.safeParse(radioReceiverSource);
  const videoTransmitterResult =
    videoTransmitterSource === null
      ? null
      : IntegratedVideoTransmitterSpecificationsSchema.safeParse(videoTransmitterSource);
  if (radioReceiverResult && !radioReceiverResult.success) {
    addBlocker(
      blockers,
      blocker(
        "invalid-integrated-radio-receiver-specifications",
        "Les spécifications du récepteur intégré sont invalides.",
        ["items.radioReceiver.specifications"],
      ),
    );
  }
  if (videoTransmitterResult && !videoTransmitterResult.success) {
    addBlocker(
      blockers,
      blocker(
        "invalid-integrated-video-transmitter-specifications",
        "Les spécifications de l'émetteur vidéo intégré sont invalides.",
        ["items.videoTransmitter.specifications"],
      ),
    );
  }

  return {
    flightControllerSpecifications:
      flightControllerResult?.success === true
        ? flightControllerResult.data
        : null,
    escSpecifications:
      escResult?.success === true ? escResult.data : null,
    radioReceiverSpecifications:
      radioReceiverResult?.success === true ? radioReceiverResult.data : null,
    videoTransmitterSpecifications:
      videoTransmitterResult?.success === true ? videoTransmitterResult.data : null,
  };
}

function validateInternalCompatibility(
  normalized: NormalizedDraft,
  flightController: FlightControllerSpecifications | null,
  esc: EscSpecifications | null,
  blockers: FcEscStackPublicationBlocker[],
) {
  if (!flightController || !esc) return;

  if (
    normalizeMountPatternMm(flightController.mount_pattern_mm) !==
    normalizeMountPatternMm(normalized.mountPatternMm)
  ) {
    addBlocker(
      blockers,
      blocker(
        "mount-pattern-mismatch",
        "L'entraxe Flight Controller ne correspond pas à celui du bundle.",
        ["items.flightController.specifications.mount_pattern_mm"],
        { role: "flight-controller" },
      ),
    );
  }
  if (
    normalizeMountPatternMm(esc.mount_pattern_mm) !==
    normalizeMountPatternMm(normalized.mountPatternMm)
  ) {
    addBlocker(
      blockers,
      blocker(
        "mount-pattern-mismatch",
        "L'entraxe ESC ne correspond pas à celui du bundle.",
        ["items.esc.specifications.mount_pattern_mm"],
        { role: "esc" },
      ),
    );
  }

  const minimumBatteryCells = Math.max(
    flightController.min_battery_cells,
    esc.min_battery_cells,
  );
  const maximumBatteryCells = Math.min(
    flightController.max_battery_cells,
    esc.max_battery_cells,
  );
  if (minimumBatteryCells > maximumBatteryCells) {
    addBlocker(
      blockers,
      blocker(
        "battery-range-mismatch",
        "Les plages de cellules batterie des deux membres ne se recouvrent pas.",
        [
          "items.flightController.specifications.min_battery_cells",
          "items.flightController.specifications.max_battery_cells",
          "items.esc.specifications.min_battery_cells",
          "items.esc.specifications.max_battery_cells",
        ],
      ),
    );
  }
  if (flightController.motor_output_count < esc.motor_output_count) {
    addBlocker(
      blockers,
      blocker(
        "insufficient-motor-outputs",
        "Le Flight Controller ne fournit pas assez de sorties moteur pour l'ESC.",
        [
          "items.flightController.specifications.motor_output_count",
          "items.esc.specifications.motor_output_count",
        ],
      ),
    );
  }
}

function freezeSpecifications<TSpecifications extends object>(
  specifications: TSpecifications,
) {
  return Object.freeze({ ...specifications });
}

function publishableStack(
  draft: FcEscStackPublicationDraft,
  normalized: NormalizedDraft,
  integrationMode: ComponentBundleIntegrationMode,
  flightControllerSpecifications: FlightControllerSpecifications,
  escSpecifications: EscSpecifications,
  radioReceiverSpecifications: IntegratedRadioReceiverSpecifications | null,
  videoTransmitterSpecifications: IntegratedVideoTransmitterSpecifications | null,
): PublishableFcEscStack {
  const flightController = Object.freeze({
    role: "flight-controller" as const,
    specifications: freezeSpecifications(flightControllerSpecifications),
  });
  const esc = Object.freeze({
    role: "esc" as const,
    specifications: freezeSpecifications(escSpecifications),
  });
  return Object.freeze({
    bundleType: "fc-esc-stack",
    integrationMode,
    brand: normalized.brand,
    model: normalized.model,
    slug: normalized.slug,
    description: normalized.description,
    imageUrl: normalized.imageUrl,
    mountPatternMm: normalized.mountPatternMm,
    fcEscConnection: normalized.fcEscConnection,
    stackHeightMm: draft.stackHeightMm,
    totalWeightGrams: draft.totalWeightGrams,
    catalogStatus: "active",
    withdrawnAt: null,
    items: Object.freeze({
      flightController,
      esc,
      ...(radioReceiverSpecifications
        ? {
            radioReceiver: Object.freeze({
              role: "radio-receiver" as const,
              specifications: freezeSpecifications(radioReceiverSpecifications),
            }),
          }
        : {}),
      ...(videoTransmitterSpecifications
        ? {
            videoTransmitter: Object.freeze({
              role: "video-transmitter" as const,
              specifications: freezeSpecifications(videoTransmitterSpecifications),
            }),
          }
        : {}),
    }),
  });
}

function evaluateQuality(
  draft: FcEscStackPublicationDraft,
  normalized: NormalizedDraft,
  blockers: readonly FcEscStackPublicationBlocker[],
  ready: boolean,
) {
  const warnings: FcEscStackPublicationWarning[] = [];
  if (normalized.description === null) {
    warnings.push(
      warning(
        normalized.providerProductId,
        "missing-description",
        "La stack ne possède pas de description.",
        ["description"],
      ),
    );
  }
  if (normalized.imageUrl === null) {
    warnings.push(
      warning(
        normalized.providerProductId,
        "missing-image",
        "La stack ne possède pas d'image.",
        ["imageUrl"],
      ),
    );
  }
  if (
    draft.integrationMode === "two-board-stack" &&
    draft.stackHeightMm === null
  ) {
    warnings.push(
      warning(
        normalized.providerProductId,
        "missing-stack-height",
        "La hauteur de la stack à deux cartes n'est pas renseignée.",
        ["stackHeightMm"],
      ),
    );
  }
  return Object.freeze({
    version: FC_ESC_STACK_PUBLICATION_QUALITY_VERSION,
    blockers,
    warnings: Object.freeze(warnings),
    canProceedToPublicationValidation: ready,
  });
}

export function prepareFcEscStackPublication(
  draft: FcEscStackPublicationDraft,
): FcEscStackPublicationPreparation {
  const normalized = normalizeDraft(draft);
  const blockers: FcEscStackPublicationBlocker[] = [];

  validateCommonFields(draft, normalized, blockers);
  validateIntegration(draft, normalized, blockers);
  const {
    flightControllerSpecifications,
    escSpecifications,
    radioReceiverSpecifications,
    videoTransmitterSpecifications,
  } = validateItems(draft, blockers);
  validateInternalCompatibility(
    normalized,
    flightControllerSpecifications,
    escSpecifications,
    blockers,
  );

  const frozenBlockers = Object.freeze([...blockers]);
  const integrationMode = isIntegrationMode(draft.integrationMode)
    ? draft.integrationMode
    : null;
  const readiness =
    frozenBlockers.length === 0 &&
    integrationMode !== null &&
    flightControllerSpecifications !== null &&
    escSpecifications !== null
      ? Object.freeze({
          ready: true as const,
          blockers: Object.freeze([]) as readonly [],
          publishable: publishableStack(
            draft,
            normalized,
            integrationMode,
            flightControllerSpecifications,
            escSpecifications,
            radioReceiverSpecifications,
            videoTransmitterSpecifications,
          ),
        })
      : Object.freeze({
          ready: false as const,
          blockers: frozenBlockers,
          publishable: null,
        });

  return Object.freeze({
    readiness,
    quality: evaluateQuality(
      draft,
      normalized,
      readiness.blockers,
      readiness.ready,
    ),
  });
}
