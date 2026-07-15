# AliExpress Market Context

This tranche audits and introduces an explicit market request context for the
AliExpress Affiliate layer. It does not persist provider market offers and does
not change ingestion.

## Goal

ByFPV now has a shared market context with these country codes:

- FR
- BE
- DE
- ES
- IT
- NL
- PT
- PL

This context is a ByFPV request provenance value. It is not a price, currency,
language, or availability signal by itself.

## Audit Result

The local codebase already contained optional AliExpress parameters for the
three supported Affiliate operations. They were present in the validated client
implementation and covered by existing ordinary tests for current request
construction. No new provider parameter name was invented in this tranche.

| Operation | Parameter | Confirmed | Used |
| --- | --- | --- | --- |
| `aliexpress.affiliate.product.query` | `ship_to_country` | Existing validated client request construction and ingestion source pass-through | Yes |
| `aliexpress.affiliate.productdetail.get` | `country` | Existing ordinary test asserts `country=FR` for detail request | Yes |
| `aliexpress.affiliate.link.generate` | `ship_to_country` | Existing validated client request construction supports the optional parameter | Yes |
| `aliexpress.affiliate.product.query` | `target_currency` | Existing search request supports it independently | Yes, from ByFPV target-currency mapping |
| `aliexpress.affiliate.product.query` | `target_language` | Existing search request supports it independently | No market mapping |
| `aliexpress.affiliate.productdetail.get` | `target_currency` | Existing detail request supports it independently | Yes, from ByFPV target-currency mapping |
| `aliexpress.affiliate.productdetail.get` | `target_language` | Existing detail request supports it independently | No market mapping |

The audit did not confirm a single generic AliExpress `market` parameter. It
also did not confirm that country implies currency or language.

## Semantics

The ByFPV country context is treated only as a country request parameter for the
operation that supports it:

- product search uses `ship_to_country`;
- product detail uses `country`;
- affiliate link generation uses `ship_to_country`.

The following concepts remain separate:

- delivery/request country;
- target currency;
- target language;
- market-specific offer availability.

ByFPV now has one explicit application mapping from market to requested target
currency:

| Market | Requested currency |
| --- | --- |
| FR | EUR |
| BE | EUR |
| DE | EUR |
| ES | EUR |
| IT | EUR |
| NL | EUR |
| PT | EUR |
| PL | PLN |

This mapping means:

```text
For an AliExpress market-aware request, ask AliExpress for this target currency.
```

It does not mean:

```text
ByFPV converts a returned price locally.
```

There is no FX rate, no currency conversion API, and no multiplication or
rounding of provider prices in ByFPV.

## Type and Mapping

`AliExpressMarketRequestContext` contains:

```ts
{
  countryCode: MarketCountryCode;
}
```

`MarketCountryCode` is imported from `src/lib/market/market-context.ts`.
The AliExpress layer does not maintain a second country list.

`createAliExpressMarketRequestParameters(...)` maps the context to the confirmed
operation-specific parameters:

- product search: `ship_to_country` plus `target_currency`;
- product detail: `country` plus `target_currency`;
- affiliate link generation: `ship_to_country` only.

`target_currency` is intentionally not added to link generation because that
operation has not been confirmed to support it in this project.

The mapping never adds language, locale, or unconfirmed parameters.

## No Implicit FR

Legacy AliExpress calls remain non-market-aware. Absence of a market context
does not inject `FR` into AliExpress requests.

New market-aware calls are explicit:

- `searchProductsForMarket`
- `searchProductRecordsForMarket`
- `getProductDetailForMarket`
- `generateAffiliateLinksForMarket`

Each returns a `MarketScopedAliExpressResult<T>` with `requestedMarket` and
`requestedCurrency`.

`requestedMarket` means:

```text
ByFPV executed the request with this explicit market context.
```

It does not mean:

```text
AliExpress declared this product belongs to that market.
```

`requestedCurrency` means ByFPV asked AliExpress for that target currency. It
does not replace `result.price.currency`, which remains the currency actually
returned by AliExpress.

If ByFPV requests EUR and AliExpress returns USD, the provenance remains:

```text
requestedCurrency = EUR
returnedCurrency = USD
```

The returned value is not rewritten or converted.

## Signing

The market parameters are added to the business parameters before the existing
signature builder runs. The existing HMAC-SHA256 implementation is reused:

- `sign` is excluded from the material to sign;
- all signed parameters are sorted by the existing convention;
- no second signing implementation exists.

## Probe

Command:

```bash
npm run aliexpress:market-context:probe
```

The probe is disabled by default. It requires:

```text
ALIEXPRESS_MARKET_CONTEXT_PROBE=1
```

Without the flag it loads no AliExpress secrets and performs no network call.

The probe has two phases.

Phase A performs a small product search for `fpv motor` with:

- FR + EUR
- DE + EUR
- PL + PLN

Phase B selects the first product id returned by FR and requests the same
product detail for:

- FR + EUR
- DE + EUR
- PL + PLN

The logged summary is safe and aggregate:

- market;
- requested currency;
- request success flag;
- product count;
- first product external id;
- first product price amount;
- first product price currency;
- currency/request match flag;
- whether a product URL is present.

For same-product comparison it also logs the selected product id and one safe
summary per market.

The live probe has minimum success criteria when
`ALIEXPRESS_MARKET_CONTEXT_PROBE=1`:

- FR search must succeed;
- FR search must return at least one product id;
- same-product comparison must run;
- FR detail for the selected product id must succeed.
- `sameProductComparison.productId` must equal the product id selected by FR
  search;
- every successful detail response must return the requested product id.

DE and PL errors are tolerated as partial observations and are logged only as
safe categories. A critical FR failure makes the probe fail after the safe
summary has been built.

DE and PL may fail as API/network observations, but they may not succeed with a
different product id. A successful response for another product is not a valid
same-product comparison.

Same-product detail summaries include:

- `returnedExternalId`;
- `productIdMatchesRequest`.

This makes the requested product id and the returned product id explicit for
each market.

It never logs:

- raw payload;
- App Secret;
- signature;
- App Key;
- tracking ID;
- signed request body;
- cookies or authorization headers.

## No Persistence

This tranche never records provider market offers and never imports the market
offer repository from the probe.

It does not write:

- `private.provider_product_market_offers`;
- `private.provider_product_market_offer_observations`;
- ingestion staging tables.

## Limits Before Market-Aware Ingestion

Before future ingestion can persist an offer as market-aware, the pipeline must
know which explicit market context was used for the provider request and must
define separate availability rules from confirmed provider signals.

Presence in a search result is not treated as `available`, and absence from a
search page is not treated as `unavailable`.

Future market-aware ingestion may persist:

```text
requestedMarket = FR
requestedCurrency = EUR
price_amount = value actually returned by AliExpress
price_currency = currency actually returned by AliExpress
```

Before persisting, it must define an explicit rule for
`requestedCurrency != returnedCurrency`. The current preference is to never
rewrite currency and never silently convert. Currency mismatch should be
signaled or refused by an explicit future rule.

Currency conversion, availability decisions, and market offer population are
separate future tranches.
