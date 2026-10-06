// Builds a REAL review lot of video antennas absent from the catalog,
// MMCX first (the connector the catalog lacks most against its VTX).
// Reads the public Shopify product feeds (/products.json) of a few stores
// with the polite fetcher (robots.txt, 10 s per host, cache, hosts that
// refused once never contacted again). Writes nothing but the lot file.
//
//   node --env-file=.env.local --import tsx experiments/densification-extraction/discover-antennas.ts \
//     --lot antennes-mmcx-2026-10 [--max 45]
//
// One target = one product page × one (connector, polarization) read from the
// STRUCTURED variant titles (or the product title when it has one connector):
// the target's variant key comes from the store's data, never chosen by hand.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../../src/server/product-ingestion/database-config";
import { htmlToText } from "../../src/server/source-pages/html-text";
import { normalizeQuote, parseSpecQuote, type FrequencyRangeMhz } from "../../src/server/spec-quote-parsing/spec-quote-parsers";
import { FetchRefusedError, politeFetch } from "./fetcher";
import { shortModel } from "./short-model";

const DIR = import.meta.dirname;

// Brand stores first (their pages are manufacturer sources), then retailers.
const STORES: Array<{ origin: string; brand: string | null; maxPages: number }> = [
  { origin: "https://rushfpv.net", brand: "RushFPV", maxPages: 4 },
  { origin: "https://www.hglrc.com", brand: "HGLRC", maxPages: 4 },
  { origin: "https://www.diatone.us", brand: "Diatone", maxPages: 4 },
  { origin: "https://betafpv.com", brand: "BETAFPV", maxPages: 6 },
  { origin: "https://newbeedrone.com", brand: null, maxPages: 12 },
  { origin: "https://www.racedayquads.com", brand: null, maxPages: 12 },
  { origin: "https://pyrodrone.com", brand: null, maxPages: 12 },
];

type ShopifyProduct = {
  title: string;
  handle: string;
  vendor: string;
  product_type: string;
  tags: string[] | string;
  body_html: string | null;
  variants: Array<{ title: string; available?: boolean }>;
};

export type LotSource = {
  id: string;
  slug: string;
  category: "video-antenna";
  target: string;
  url: string;
  kind: "shopify";
  identity: { brand: string; model: string; variant: { connector: string; polarization?: string } };
  lot: string;
  store: string;
  variantTitles: string[];
};

const NOT_A_VIDEO_ANTENNA =
  /\b(?:elrs|expresslrs|receiver|crossfire|tracer|ghost|gps|gnss|radio|transmitter module|tx module|goggles?|camera|frame|motor|esc|battery|pigtail|adapter|extension cable|cable|connector kit|tool|bundle|kit|combo)\b/;
const ANTENNA = /\bantenn?as?\b|\blollipop\b|\bpagoda\b|\bstubby\b|\bpatch\b|\bcherry\b|\bhammer\b/;

function arg(name: string, fallback: string | null = null) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : fallback;
}

function single<T>(field: Parameters<typeof parseSpecQuote>[0], text: string): T | null {
  const parsed = parseSpecQuote(field, text);
  return parsed.kind === "value" ? (parsed.value as T) : null;
}

function videoBand(text: string) {
  const parsed = parseSpecQuote("frequencyRangeMhz", text);
  const ranges = parsed.kind === "value" ? [parsed.value] : parsed.kind === "ambiguous" ? parsed.values : [];
  return (ranges as FrequencyRangeMhz[]).some((range) => range.maxMhz >= 4800 && range.minMhz <= 6200);
}

// Same product written differently by two stores: "90°", "90 Deg." and
// "90 Degree" are one token; colours, pack counts and shop words are dropped.
const SHOP_WORDS = new Set(["fpv", "grey", "gray", "black", "red", "blue", "white", "set", "of", "2", "2pcs", "pcs", "pc", "choose", "your", "polarization", "omnidirectional", "omni", "5g", "5.8ghz", "5.8g", "connector"]);

function familyKey(brand: string, model: string, connector: string, polarization: string | null) {
  const words = tokens(model.replace(/90\s*(?:°|deg\.?|degrees?)/gi, " 90deg ").replace(/°/g, " "))
    .filter((token) => !VARIANT_WORDS.has(token) && !SHOP_WORDS.has(token));
  return `${normalizeQuote(brand)}|${[...new Set(words)].sort().join(" ")}|${connector}|${polarization ?? ""}`;
}

function tokens(text: string) {
  return normalizeQuote(text).split(/[^a-z0-9.]+/).filter(Boolean);
}

// Brands written at the start of a title: a store may sell other brands
// (BETAFPV sells Foxeer antennas), so the title wins over the store.
const KNOWN_BRANDS = ["Foxeer", "TBS", "TrueRC", "Lumenier", "XILO", "GEPRC", "RushFPV", "HGLRC", "Diatone", "BETAFPV", "Flyfish RC", "Maple Wireless", "iFlight", "Caddx", "DJI", "Walksnail", "Axisflying", "Emax", "Happymodel", "Runcam", "Pandarc", "VAS", "ImmersionRC"];

function clean(text: string) {
  return text.replace(/[\u200b-\u200f\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim();
}

function brandOf(title: string, vendor: string, storeBrand: string | null) {
  const head = normalizeQuote(title);
  const named = KNOWN_BRANDS.find((brand) => head.startsWith(normalizeQuote(brand)));
  return named ?? storeBrand ?? clean(vendor);
}

// Words that describe the variant, not the product family.
const VARIANT_WORDS = new Set(["mmcx", "sma", "rp", "rpsma", "ufl", "u.fl", "ipex", "ipx", "rhcp", "lhcp", "linear", "5.8g", "5.8ghz", "5.8", "ghz", "antenna", "antennas"]);

type CatalogAntenna = { brand: string; model: string; connector: string; polarization: string | null };

// In the catalog when a component of the same brand has all its family
// tokens in the product title, the same connector, and no other polarization.
function inCatalog(catalog: CatalogAntenna[], brand: string, title: string, connector: string, polarization: string | null) {
  const titleTokens = new Set(tokens(title));
  return catalog.find((component) => {
    if (normalizeQuote(component.brand) !== normalizeQuote(brand)) return false;
    if (single<string>("connector", component.connector) !== connector) return false;
    if (component.polarization && polarization && component.polarization !== polarization) return false;
    const words = tokens(component.model).filter((token) => !VARIANT_WORDS.has(token) && !/^\d+mm$/.test(token));
    // A lone digit is part of how a family is written ("Lollipop 4 V4" is
    // sold as "Lollipop V4") — unless it is what tells the family apart
    // ("AXII 2" vs "AXII Duality").
    const named = words.filter((token) => !/^\d$/.test(token));
    const family = named.length >= 2 ? named : words;
    return family.length > 0 && family.every((token) => titleTokens.has(token));
  });
}

async function fetchProducts(origin: string, maxPages: number): Promise<ShopifyProduct[]> {
  const products: ShopifyProduct[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    let response;
    try {
      response = await politeFetch(`${origin}/products.json?limit=250&page=${page}`);
    } catch (error) {
      if (error instanceof FetchRefusedError) {
        console.error(`[discover] ${origin}: ${error.message}`);
        break;
      }
      throw error;
    }
    if (response.status !== 200) break;
    const batch = (JSON.parse(response.body) as { products: ShopifyProduct[] }).products;
    products.push(...batch);
    if (batch.length < 250) break;
  }
  return products;
}

async function main() {
  const lot = arg("lot");
  const max = Number(arg("max", "45"));
  if (!lot) throw new Error("--lot is required");

  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });
  let catalog: CatalogAntenna[];
  try {
    await sql`set default_transaction_read_only = on`;
    const rows = (await sql`
      select c.brand, c.model, coalesce(c.specifications->>'connector_type', '') as connector,
             c.specifications->>'polarization' as polarization
      from public.components c join public.component_categories k on k.id = c.category_id
      where k.slug = 'video-antenna' and c.brand <> 'ByFPV Demo'
    `) as Array<{ brand: string; model: string; connector: string; polarization: string | null }>;
    catalog = rows.map((row) => ({ ...row, polarization: row.polarization ? single<string>("polarization", row.polarization) : single<string>("polarization", row.model) }));
  } finally {
    await sql.end();
  }

  const known = new Set(
    (JSON.parse(await readFile(path.join(DIR, "sources.json"), "utf8")) as Array<{ url: string }>).map((source) => new URL(source.url).pathname.replace(/\/$/, "")),
  );

  const targets: Array<LotSource & { mmcx: boolean; manufacturer: boolean }> = [];
  const excluded: string[] = [];
  const duplicates: string[] = [];
  const seenFamilies = new Set<string>();

  for (const store of STORES) {
    const products = await fetchProducts(store.origin, store.maxPages);
    console.error(`[discover] ${store.origin}: ${products.length} produits`);
    for (const product of products) {
      const tags = Array.isArray(product.tags) ? product.tags.join(" ") : product.tags;
      const head = normalizeQuote(`${product.title} ${product.product_type} ${tags}`);
      if (!ANTENNA.test(head) || NOT_A_VIDEO_ANTENNA.test(normalizeQuote(product.title))) continue;
      const body = htmlToText(product.body_html ?? "");
      if (!videoBand(`${product.title}\n${product.variants.map((variant) => variant.title).join("\n")}\n${body}`)) continue;
      const url = `${store.origin}/products/${product.handle}`;
      if (known.has(`/products/${product.handle}`)) continue;

      const title = clean(product.title);
      const brand = brandOf(title, product.vendor, store.brand);
      const productConnector = single<string>("connector", title);
      const productPolarization = single<string>("polarization", title);
      const groups = new Map<string, { connector: string; polarization: string | null; titles: string[] }>();
      for (const variant of product.variants) {
        const connector = single<string>("connector", variant.title) ?? productConnector;
        const polarization = single<string>("polarization", variant.title) ?? productPolarization;
        if (!connector) continue;
        const key = `${connector}|${polarization ?? ""}`;
        const group = groups.get(key) ?? { connector, polarization, titles: [] };
        group.titles.push(variant.title);
        groups.set(key, group);
      }

      for (const group of groups.values()) {
        // The product's identity, not the shop title (short-model.ts).
        const model = shortModel(title, brand);
        const family = familyKey(brand, model, group.connector, group.polarization);
        if (seenFamilies.has(family)) {
          duplicates.push(`${brand} ${title} (${new URL(store.origin).host})`);
          continue;
        }
        const match = inCatalog(catalog, brand, title, group.connector, group.polarization);
        if (match) {
          excluded.push(`${brand} ${title} [${group.connector}${group.polarization ? ` ${group.polarization}` : ""}] ≈ catalogue « ${match.brand} ${match.model} »`);
          continue;
        }
        seenFamilies.add(family);
        const label = `${brand} ${model}, ${group.connector.toUpperCase()}${group.polarization ? `, ${group.polarization.toUpperCase()}` : ""}`;
        targets.push({
          id: "",
          slug: `${lot}:${product.handle}:${group.connector}:${group.polarization ?? "na"}`,
          category: "video-antenna",
          target: label,
          url,
          kind: "shopify",
          identity: {
            brand,
            model,
            variant: { connector: group.connector, ...(group.polarization ? { polarization: group.polarization } : {}) },
          },
          lot,
          store: store.origin,
          variantTitles: group.titles,
          mmcx: group.connector === "mmcx",
          manufacturer: store.brand !== null && normalizeQuote(store.brand) === normalizeQuote(brand),
        });
      }
    }
  }

  // MMCX first, manufacturer pages first, then the rest; at most `max`.
  const ordered = [...targets].sort(
    (a, b) => Number(b.mmcx) - Number(a.mmcx) || Number(b.manufacturer) - Number(a.manufacturer) || a.target.localeCompare(b.target),
  );
  const chosen = ordered.slice(0, max).map(({ mmcx: _mmcx, manufacturer: _manufacturer, ...source }, index) => ({
    ...source,
    id: `L${String(index + 1).padStart(3, "0")}`,
  }));

  await mkdir(path.join(DIR, "lots"), { recursive: true });
  await writeFile(path.join(DIR, "lots", `${lot}.json`), `${JSON.stringify(chosen, null, 1)}\n`);
  console.log(`${targets.length} cibles trouvées (dont ${targets.filter((target) => target.mmcx).length} MMCX), ${chosen.length} retenues ; ${excluded.length} écartées car déjà au catalogue :`);
  for (const line of excluded) console.log(`  ≈ ${line}`);
  console.log(`${duplicates.length} doublons d'un autre magasin écartés :`);
  for (const line of duplicates) console.log(`  = ${line}`);
  for (const source of chosen) console.log(`  ${source.id} ${source.target}  (${new URL(source.store).host})`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
