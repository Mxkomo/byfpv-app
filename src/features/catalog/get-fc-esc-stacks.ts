import { createClient } from "../../lib/supabase/server";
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
import type { CatalogEsc } from "./esc-catalog";
import type { CatalogFlightController } from "./flight-controller-catalog";

const BundleItemSchema = z
  .object({
    role: z.enum(["flight-controller", "esc"]),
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
    mount_pattern_mm: z.string().trim().min(1).optional(),
    fc_esc_connection: z.string().trim().min(1).optional(),
    stack_height_mm: z.number().finite().positive().nullable().optional(),
    total_weight_grams: z.number().finite().positive(),
    catalog_status: z.enum(["active", "withdrawn"]),
    component_bundle_items: z.array(BundleItemSchema).length(2),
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
  };
}


export async function getFcEscStackMembers({
  market = DEFAULT_MARKET_COUNTRY_CODE,
}: {
  market?: MarketCountryCode;
} = {}): Promise<
  CatalogFcEscStackMembers[]
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("component_bundles")
    .select(
      "id, brand, model, slug, description, image_url, mount_pattern_mm, fc_esc_connection, stack_height_mm, total_weight_grams, catalog_status, component_bundle_items(role, specifications)",
    )
    .eq("bundle_type", "fc-esc-stack")
    .order("model", { ascending: true });

  if (error) {
    throw new FcEscStackCatalogSupabaseError();
  }

  const bundleIds = (data ?? []).map((bundle) => bundle.id);
  const offersByBundleId = new Map<string, unknown>();

  if (bundleIds.length > 0) {
    const { data: offers, error: offersError } = await supabase
      .from("component_bundle_market_offers")
      .select(
        "public_bundle_id, country_code, availability_status, price_amount, price_currency",
      )
      .in("public_bundle_id", bundleIds)
      .eq("country_code", market);

    if (offersError) {
      throw new FcEscStackCatalogSupabaseError();
    }

    for (const offer of offers ?? []) {
      if (typeof offer.public_bundle_id === "string") {
        offersByBundleId.set(offer.public_bundle_id, offer);
      }
    }
  }

  return (data ?? []).map((row) =>
    mapFcEscStackRow(row, {
      offer: offersByBundleId.get(row.id),
      market,
    }),
  );
}

export async function getFcEscStacks(
  options: { market?: MarketCountryCode } = {},
): Promise<CatalogFcEscStack[]> {
  const market = options.market ?? DEFAULT_MARKET_COUNTRY_CODE;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("component_bundles")
    .select(
      "id, brand, model, slug, description, image_url, mount_pattern_mm, fc_esc_connection, stack_height_mm, total_weight_grams, catalog_status, component_bundle_items(role, specifications)",
    )
    .eq("bundle_type", "fc-esc-stack")
    .order("model", { ascending: true });
  if (error) throw new FcEscStackCatalogSupabaseError();
  const ids = (data ?? []).map((row) => row.id);
  const offersByBundleId = new Map<string, unknown>();
  if (ids.length > 0) {
    const { data: offers, error: offersError } = await supabase
      .from("component_bundle_market_offers")
      .select("public_bundle_id, country_code, availability_status, price_amount, price_currency")
      .in("public_bundle_id", ids)
      .eq("country_code", market);
    if (offersError) throw new FcEscStackCatalogSupabaseError();
    for (const offer of offers ?? []) offersByBundleId.set(offer.public_bundle_id, offer);
  }
  return (data ?? []).map((row) =>
    mapCatalogFcEscStackRow(row, { market, offer: offersByBundleId.get(row.id) }),
  );
}
