import { createClient } from "../../lib/supabase/server";
import { fetchAllRows } from "../../lib/supabase/fetch-all-rows";
import { z } from "zod";
import {
  getMarketCurrencyCode,
} from "../../lib/market/market-currency";
import {
  DEFAULT_MARKET_COUNTRY_CODE,
  type MarketCountryCode,
} from "../../lib/market/market-context";
import {
  EscSpecificationsSchema,
} from "./esc-specifications";
import {
  FlightControllerSpecificationsSchema,
} from "./flight-controller-specifications";
import {
  IntegratedRadioReceiverSpecificationsSchema,
  IntegratedVideoTransmitterSpecificationsSchema,
  type IntegratedRadioReceiverSpecifications,
  type IntegratedVideoTransmitterSpecifications,
} from "./aio-integrated-specifications";
import type { CatalogEsc } from "./esc-catalog";
import type { CatalogFlightController } from "./flight-controller-catalog";

const BundleItemSchema = z
  .object({
    role: z.enum(["flight-controller", "esc", "radio-receiver", "video-transmitter"]),
    specifications: z.unknown(),
  })
  .strict();

const BundleRowSchema = z
  .object({
    id: z.string().uuid(),
    brand: z.string().trim().min(1),
    model: z.string().trim().min(1),
    slug: z.string().trim().min(1),
    description: z.string().nullable(),
    image_url: z.string().nullable(),
    // Optional: rows selected before the tinywhoop segment omit it (read as
    // a two-board stack).
    integration_mode: z.enum(["two-board-stack", "aio"]).optional(),
    mount_pattern_mm: z.string().trim().min(1).optional(),
    fc_esc_connection: z.string().trim().min(1).optional(),
    stack_height_mm: z.number().finite().positive().nullable().optional(),
    total_weight_grams: z.number().finite().positive(),
    catalog_status: z.enum(["active", "withdrawn"]),
    // One flight-controller and one esc, plus — on an AIO only — at most one
    // integrated receiver and one integrated VTX (enforced by the database).
    component_bundle_items: z.array(BundleItemSchema).min(2).max(4),
  })
  .strict();

const BundleOfferRowSchema = z
  .object({
    public_bundle_id: z.string().uuid(),
    country_code: z.string().trim().min(1),
    availability_status: z.enum(["unknown", "available", "unavailable"]),
    price_amount: z.string().nullable(),
    price_currency: z.string().nullable(),
  })
  .strict();

export type CatalogFcEscStackMembers = Readonly<{
  esc: CatalogEsc;
  flightController: CatalogFlightController;
}>;

/** A stack is one catalog product. The synthetic members remain available only
 * to migrate selections persisted before the native stack route existed. */
export type CatalogFcEscStack = Readonly<{
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  mountPatternMm: string;
  fcEscConnection: string;
  stackHeightMm: number | null;
  totalWeightGrams: number;
  priceCents: number | null;
  market: MarketCountryCode;
  catalogStatus: "active" | "withdrawn";
  flightControllerSpecifications: import("./flight-controller-specifications").FlightControllerSpecifications;
  escSpecifications: import("./esc-specifications").EscSpecifications;
  /** "aio": one board (whoop AIO), which may also carry the receiver and
   * the VTX below — each replaces the Builder's own step when present.
   * Omitted = a two-board stack with nothing integrated (every stack built
   * before the tinywhoop segment). */
  integrationMode?: "two-board-stack" | "aio";
  integratedRadioReceiver?: IntegratedRadioReceiverSpecifications | null;
  integratedVideoTransmitter?: IntegratedVideoTransmitterSpecifications | null;
}>;


export class FcEscStackCatalogSupabaseError extends Error {
  constructor() {
    super("Impossible de charger le catalogue des stacks FC + ESC.");
    this.name = "FcEscStackCatalogSupabaseError";
  }
}

function memberId(bundleId: string, role: "flight-controller" | "esc") {
  return `bundle:${bundleId}:${role}`;
}

export function parseBundleOfferPriceCents({
  offer,
  market,
}: {
  offer: unknown;
  market: MarketCountryCode;
}) {
  if (offer === null || offer === undefined) return null;

  const parsed = BundleOfferRowSchema.safeParse(offer);

  if (
    !parsed.success ||
    parsed.data.country_code !== market ||
    parsed.data.availability_status !== "available"
  ) {
    return null;
  }

  const { price_amount: amount, price_currency: currency } = parsed.data;

  if (amount === null && currency === null) return null;
  if (
    amount === null ||
    currency !== getMarketCurrencyCode(market) ||
    !/^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.test(amount)
  ) {
    throw new FcEscStackCatalogSupabaseError();
  }

  const [integerPart, fraction = ""] = amount.split(".");
  const cents =
    BigInt(integerPart) * BigInt(100) +
    BigInt(fraction.padEnd(2, "0"));

  if (cents > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new FcEscStackCatalogSupabaseError();
  }

  return Number(cents);
}

export function mapFcEscStackRow(
  row: unknown,
  {
    offer = null,
    market = DEFAULT_MARKET_COUNTRY_CODE,
  }: {
    offer?: unknown;
    market?: MarketCountryCode;
  } = {},
): CatalogFcEscStackMembers {
  const parsed = BundleRowSchema.safeParse(row);

  if (!parsed.success) {
    throw new FcEscStackCatalogSupabaseError();
  }

  const bundle = parsed.data;
  const fcItem = bundle.component_bundle_items.find(
    (item) => item.role === "flight-controller",
  );
  const escItem = bundle.component_bundle_items.find(
    (item) => item.role === "esc",
  );
  const fc = FlightControllerSpecificationsSchema.safeParse(
    fcItem?.specifications,
  );
  const esc = EscSpecificationsSchema.safeParse(escItem?.specifications);

  if (!fc.success || !esc.success) {
    throw new FcEscStackCatalogSupabaseError();
  }

  const flightControllerId = memberId(bundle.id, "flight-controller");
  const escId = memberId(bundle.id, "esc");
  const priceCents = parseBundleOfferPriceCents({ offer, market });
  const common = {
    brand: bundle.brand,
    model: bundle.model,
    slug: bundle.slug,
    description: bundle.description,
    imageUrl: bundle.image_url,
    priceCents,
  };

  return {
    flightController: {
      id: flightControllerId,
      ...common,
      specifications: fc.data,
      bundleMembership: {
        bundleId: bundle.id,
        bundleSlug: bundle.slug,
        bundleBrand: bundle.brand,
        bundleModel: bundle.model,
        role: "flight-controller",
        counterpartId: escId,
        totalWeightGrams: bundle.total_weight_grams,
        priceCents,
        market,
        currency: getMarketCurrencyCode(market),
        catalogStatus: bundle.catalog_status,
      },
    },
    esc: {
      id: escId,
      ...common,
      specifications: esc.data,
      bundleMembership: {
        bundleId: bundle.id,
        bundleSlug: bundle.slug,
        bundleBrand: bundle.brand,
        bundleModel: bundle.model,
        role: "esc",
        counterpartId: flightControllerId,
        totalWeightGrams: bundle.total_weight_grams,
        priceCents,
        market,
        currency: getMarketCurrencyCode(market),
        catalogStatus: bundle.catalog_status,
      },
    },
  };
}

export function mapCatalogFcEscStackRow(
  row: unknown,
  options: { offer?: unknown; market?: MarketCountryCode } = {},
): CatalogFcEscStack {
  const parsed = BundleRowSchema.safeParse(row);
  if (!parsed.success) throw new FcEscStackCatalogSupabaseError();
  const bundle = parsed.data;
  const flightController = bundle.component_bundle_items.find(
    (item) => item.role === "flight-controller",
  );
  const esc = bundle.component_bundle_items.find((item) => item.role === "esc");
  const fcSpecifications = FlightControllerSpecificationsSchema.safeParse(
    flightController?.specifications,
  );
  const escSpecifications = EscSpecificationsSchema.safeParse(esc?.specifications);
  if (!fcSpecifications.success || !escSpecifications.success) {
    throw new FcEscStackCatalogSupabaseError();
  }
  const integrationMode = bundle.integration_mode ?? "two-board-stack";
  const radioReceiverItem = bundle.component_bundle_items.find(
    (item) => item.role === "radio-receiver",
  );
  const videoTransmitterItem = bundle.component_bundle_items.find(
    (item) => item.role === "video-transmitter",
  );
  if ((radioReceiverItem || videoTransmitterItem) && integrationMode !== "aio") {
    throw new FcEscStackCatalogSupabaseError();
  }
  const integratedRadioReceiver = radioReceiverItem
    ? IntegratedRadioReceiverSpecificationsSchema.safeParse(radioReceiverItem.specifications)
    : null;
  const integratedVideoTransmitter = videoTransmitterItem
    ? IntegratedVideoTransmitterSpecificationsSchema.safeParse(videoTransmitterItem.specifications)
    : null;
  if (
    (integratedRadioReceiver && !integratedRadioReceiver.success) ||
    (integratedVideoTransmitter && !integratedVideoTransmitter.success)
  ) {
    throw new FcEscStackCatalogSupabaseError();
  }
  const market = options.market ?? DEFAULT_MARKET_COUNTRY_CODE;
  if (
    bundle.mount_pattern_mm === undefined ||
    bundle.fc_esc_connection === undefined ||
    bundle.stack_height_mm === undefined
  ) {
    throw new FcEscStackCatalogSupabaseError();
  }
  return {
    id: bundle.id,
    brand: bundle.brand,
    model: bundle.model,
    slug: bundle.slug,
    description: bundle.description,
    imageUrl: bundle.image_url,
    mountPatternMm: bundle.mount_pattern_mm,
    fcEscConnection: bundle.fc_esc_connection,
    stackHeightMm: bundle.stack_height_mm,
    totalWeightGrams: bundle.total_weight_grams,
    priceCents: parseBundleOfferPriceCents({ offer: options.offer, market }),
    market,
    catalogStatus: bundle.catalog_status,
    flightControllerSpecifications: fcSpecifications.data,
    escSpecifications: escSpecifications.data,
    integrationMode,
    integratedRadioReceiver: integratedRadioReceiver?.data ?? null,
    integratedVideoTransmitter: integratedVideoTransmitter?.data ?? null,
  };
}

// Validated field by field in mapCatalogFcEscStackRow (the bundle) and
// parseBundleOfferPriceCents (its offer); only the embedded offer list is
// split off beforehand.
type FcEscStackBundleRow = {
  component_bundle_market_offers?: unknown[] | null;
} & Record<string, unknown>;

export async function getFcEscStacks(
  options: {
    market?: MarketCountryCode;
    catalogStatus?: "active" | "withdrawn";
  } = {},
): Promise<CatalogFcEscStack[]> {
  const market = options.market ?? DEFAULT_MARKET_COUNTRY_CODE;
  const catalogStatus = options.catalogStatus ?? "active";
  const supabase = await createClient();
  // Each stack's offers for this market come embedded in the same request
  // (filtered on the embedded table only, so stacks without an offer are
  // kept) instead of a second `.in("public_bundle_id", ids)` query whose URL
  // grows with the catalog.
  const { data, error } = await fetchAllRows<FcEscStackBundleRow>((from, to) =>
    supabase
      .from("component_bundles")
      .select(
        "id, brand, model, slug, description, image_url, integration_mode, mount_pattern_mm, fc_esc_connection, stack_height_mm, total_weight_grams, catalog_status, component_bundle_items(role, specifications), component_bundle_market_offers(public_bundle_id, country_code, availability_status, price_amount, price_currency)",
        { count: "exact" },
      )
      .eq("bundle_type", "fc-esc-stack")
      .eq("catalog_status", catalogStatus)
      .eq("is_fixture", false)
      .eq("component_bundle_market_offers.country_code", market)
      .order("model", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to),
  );
  if (error) throw new FcEscStackCatalogSupabaseError();
  return (data ?? []).map(({ component_bundle_market_offers: offers, ...row }) =>
    // Last offer wins, as with the former per-bundle Map.
    mapCatalogFcEscStackRow(row, { market, offer: offers?.at(-1) }),
  );
}
