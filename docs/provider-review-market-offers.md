# Provider Review Market Offers

## Objective

The provider review UI now reads the active ByFPV market server-side and displays
the current provider market offer for that country when one exists.

Pipeline:

```text
byfpv_market cookie
  -> getActiveMarketCountryCode()
  -> review queue/detail read
  -> private.provider_product_market_offers for provider_product_id + market
  -> explicit market offer display
```

This tranche is read-only. It creates no migration, performs no write, and does
not change review statuses.

## Active Market

The active market is still read server-side from the shared market context. The
same `MarketCountryCode` source of truth is used for:

- public market selector;
- `/review`;
- `/review/[providerProductId]`;
- future market-specific offer selection.

No React state or browser-side private database access is added.

## Queue Projection

The PostgreSQL review queue query now receives `marketCountryCode` and performs
a single `LEFT JOIN`:

```text
private.provider_products.id
  = private.provider_product_market_offers.provider_product_id

private.provider_product_market_offers.country_code
  = active market
```

This avoids N+1 reads. The projection selects only the fields needed by the
review UI:

- `country_code`
- `availability_status`
- `price_amount`
- `price_currency`
- `product_url`
- `affiliate_url`
- `current_observed_at`

It does not expose `content_hash`, raw payloads, snapshots, secrets, or internal
persistence metadata.

## Detail Projection

The detail page uses the same active market and the same repository projection.
It displays a dedicated `Offre du marché` block with:

- market label;
- observed price;
- availability;
- last observation date;
- market purchase link if present.

## Market Offer vs Global Historical Price

The market offer comes from:

```text
private.provider_product_market_offers
```

for:

```text
provider_product_id + country_code
```

The existing `private.provider_products.price_amount` and
`private.provider_products.price_currency` remain a global/historical supplier
price. The UI labels it as:

```text
Prix fournisseur global historique
```

It is never shown as the selected market price.

## No Silent Fallback

If no market offer exists for the active market, the UI displays:

```text
Aucune offre observée pour ce marché
```

It does not silently fall back to the global historical supplier price.
Absence of an observed offer also means there is no observed availability data;
it is not rendered as `unavailable`.

## Availability

Availability is rendered honestly:

- `unknown` -> `Non déterminée`
- `available` -> `Disponible`
- `unavailable` -> `Indisponible`

The current AliExpress market-offer ingestion mostly records `unknown`; the UI
does not reinterpret it as available.

## URLs

For the market offer purchase link:

1. `affiliateUrl` is preferred when present;
2. otherwise `productUrl` is used;
3. otherwise the UI displays that no market link was observed.

The global supplier URL remains separate and is not used as a market-offer
fallback.

## Dates

The UI displays the market offer `current_observed_at` as the last observation
date.

It does not display `first_seen_at` or `content_hash`.

## Market Switching

Changing the market through the existing selector updates the shared
`byfpv_market` cookie. The server then reloads queue/detail reads for the new
market.

Example:

- FR selected -> FR offer displayed when present.
- PL selected -> PL offer displayed when present.
- No offer -> explicit absence state.

## Non-Goals

This tranche does not:

- convert currencies;
- infer availability;
- run market-offer ingestion;
- write provider offers;
- mutate `review_status`;
- mutate `reviewed_category`;
- mutate classification or specs;
- create a migration;
- expose private data to the browser.
