import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  "src/server/frame-republication/postgres-frame-republication-repository.ts",
  "utf8",
);

describe("postgres frame republication transaction", () => {
  it("locks rows in the documented deterministic order", () => {
    const product = source.indexOf("const product = await loadProduct");
    const publication = source.indexOf("const publication = await loadPublication");
    const component = source.indexOf("const component = await loadComponent");
    const resolution = source.indexOf("const resolution = await loadResolution");
    const structuredSource = source.indexOf("const source = await loadSource");
    expect(product).toBeGreaterThan(-1);
    expect(product).toBeLessThan(publication);
    expect(publication).toBeLessThan(component);
    expect(component).toBeLessThan(resolution);
    expect(resolution).toBeLessThan(structuredSource);
    expect(source).toContain("for update of component");
    expect(source.match(/for update/g)?.length).toBeGreaterThanOrEqual(5);
  });

  it("uses the shared slug namespace advisory lock", () => {
    expect(source).toContain('"byfpv:public-component-slug:v1:"');
    expect(source).toContain("pg_advisory_xact_lock");
    expect(source).toContain("const ordered = [...new Set(slugs)].sort()");
  });

  it("performs no insert or update before the explicit reactivate operation", () => {
    const loader = source.slice(
      source.indexOf("async function loadSnapshot"),
      source.indexOf("function createTransaction"),
    );
    expect(loader).not.toMatch(/\binsert\s+into\b/i);
    expect(loader).not.toMatch(/\bupdate\s+(?:public|private)\./i);
  });

  it("loads snapshot lineage from the structured-source event that owns the extraction relation", () => {
    expect(source).toContain("event.source_snapshot_id as event_source_snapshot_id");
    expect(source).toContain("sourceSnapshotId: detail.event_source_snapshot_id");
    expect(source).toContain("event.extraction_id = ${source.current_extraction_id}");
  });

  it("updates the component, alias, publication and event in one transaction", () => {
    expect(source).toContain("update public.components");
    expect(source).toContain("insert into public.component_slug_aliases");
    expect(source).toContain("insert into private.public_component_identity_events");
    expect(source).toContain("update private.provider_product_publications");
    expect(source).toContain("insert into private.provider_product_publication_events");
    expect(source).toContain("previous_status, next_status");
    expect(source).toContain("'withdrawn', 'published'");
  });

  it("does not create publications, components, variants, sources or offers", () => {
    expect(source).not.toContain("insert into public.components");
    expect(source).not.toContain("insert into private.provider_product_publications");
    expect(source).not.toContain("provider_product_variants");
    expect(source).not.toContain("provider_product_market_offers");
    expect(source).not.toContain("insert into private.provider_product_structured_spec");
  });
});
