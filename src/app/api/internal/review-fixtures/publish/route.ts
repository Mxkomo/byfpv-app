import { NextResponse } from "next/server";
import {
  executeProviderProductComponentPublicationAction,
  PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE,
} from "@/server/provider-product-component-publication-action";
import { createPostgresProviderProductComponentPublicationEvaluationService } from "@/server/provider-product-component-publication-evaluation";
import { createPostgresProviderProductComponentLifecycleService } from "@/server/provider-product-component-lifecycle";
import { publishProviderProductFcEscStackCanonicalAction } from "@/server/provider-product-review/provider-product-fc-esc-stack-canonical-publication-action";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { assertLocalFixtureRequest } from "./local-fixture-request-guard";
import builderSupportProducts from "../../../../../../scripts/fixtures/builder-golden-path-components.json";

const NOMINAL_PRODUCTS = [
  { id: "20000000-0000-4000-8000-000000000001", category: "frame", slug: "byfpv-test-lab-apex-evo-5", model: "Apex EVO 5", priceCents: 3990 },
  { id: "20000000-0000-4000-8000-000000000002", category: "propeller", slug: "byfpv-test-lab-5x4-3x3", model: "5x4.3x3", priceCents: 390 },
  { id: "20000000-0000-4000-8000-000000000003", category: "motor", slug: "byfpv-test-lab-2207-1950kv", model: "2207 1950KV", priceCents: 1790 },
  { id: "20000000-0000-4000-8000-000000000004", category: "battery", slug: "byfpv-test-lab-6s-1300mah", model: "6S 1300mAh", priceCents: 2990 },
  { id: "20000000-0000-4000-8000-000000000005", category: "esc", slug: "byfpv-test-lab-spark-55a-4-in-1-esc", model: "Spark 55A 4-in-1 ESC", priceCents: 5490 },
  { id: "20000000-0000-4000-8000-000000000006", category: "flight-controller", slug: "byfpv-test-lab-navi-f7-flight-controller", model: "Navi F7 Flight Controller", priceCents: 4990 },
  { id: "20000000-0000-4000-8000-000000000007", category: "fc-esc-stack", slug: "byfpv-test-lab-core-f7-55a-stack", model: "Core F7 55A Stack", priceCents: null },
] as const;

function publicationForm({
  intent,
  product,
  structuredSourceRevision,
  acknowledgedWarnings = [],
}: {
  intent: "preview" | "publish";
  product: (typeof NOMINAL_PRODUCTS)[number];
  structuredSourceRevision: number;
  acknowledgedWarnings?: readonly string[];
}) {
  const formData = new FormData();
  formData.set("intent", intent);
  formData.set("brand", "ByFPV Test Lab");
  formData.set("model", product.model);
  formData.set("slug", product.slug);
  formData.set(
    "description",
    "Composant fictif déterministe destiné aux validations locales ByFPV.",
  );
  formData.set("imageUrl", "");
  formData.set("structuredSourceRevision", String(structuredSourceRevision));
  for (const warning of acknowledgedWarnings) {
    formData.append("qualityWarningAcknowledgement", warning);
  }
  if (intent === "publish") formData.set("confirmPublication", "on");
  return formData;
}

function publicationFailureMessage(state: { kind: string; message?: string }) {
  return state.message ?? "Le workflow de publication n'a pas produit l’état attendu.";
}

function unacknowledgedWarningCodes(quality: {
  unacknowledgedWarnings?: readonly { code: string }[];
  missingAcknowledgementCodes?: readonly string[];
}) {
  return quality.unacknowledgedWarnings
    ? quality.unacknowledgedWarnings.map((warning) => warning.code)
    : (quality.missingAcknowledgementCodes ?? []);
}

export async function POST(request: Request) {
  try {
    assertLocalFixtureRequest(request);
    const runtime = getProviderProductReviewRuntime();
    const config = { databaseUrl: runtime.databaseUrl };
    const lifecycleService = createPostgresProviderProductComponentLifecycleService({
      config,
      sql: runtime.sql,
    });
    const evaluationService =
      createPostgresProviderProductComponentPublicationEvaluationService({
        config,
        sql: runtime.sql,
      });
    const outcomes: Array<{ category: string; status: string; slug?: string }> = [];

    for (const product of NOMINAL_PRODUCTS) {
      const publicationState =
        await runtime.publicationReadModel.getPublicationUiState({
          providerProductId: product.id,
        });
      const isAlreadyPublished =
        publicationState.kind === "publication" &&
        publicationState.publicationStatus === "published";

      if (isAlreadyPublished) {
        outcomes.push({
          category: product.category,
          status: "already-published",
          slug:
            product.category === "fc-esc-stack"
              ? publicationState.fcEscStackPublication.state === "published"
                ? publicationState.fcEscStackPublication.slug
                : undefined
              : publicationState.publicComponentSlug ?? undefined,
        });
        continue;
      }

      if (product.category === "fc-esc-stack") {
        const source = await runtime.structuredSpecSourceRepository.getFcEscStackSource(product.id);
        if (!source?.currentExtractionId) throw new Error("La source structurée de la stack nominale est introuvable.");
        const previewForm = new FormData();
        previewForm.set("providerProductId", product.id);
        previewForm.set("intent", "preview");
        previewForm.set("extractionId", source.currentExtractionId);
        previewForm.set("structuredSourceRevision", String(source.revision));
        const preview = await publishProviderProductFcEscStackCanonicalAction(null, previewForm);
        if (!preview.ok) throw new Error(`${product.category}: ${preview.message}`);
        const publishForm = new FormData();
        publishForm.set("providerProductId", product.id);
        publishForm.set("intent", "publish");
        publishForm.set("extractionId", source.currentExtractionId);
        publishForm.set("structuredSourceRevision", String(source.revision));
        publishForm.set("confirmPublication", "on");
        const published = await publishProviderProductFcEscStackCanonicalAction(preview, publishForm);
        if (!published.ok) throw new Error(`${product.category}: ${published.message}`);
        outcomes.push({ category: product.category, status: published.kind, slug: published.slug });
        continue;
      }

      const source = await runtime.structuredSpecSourceRepository.getSource(
        product.id,
        product.category,
      );
      if (!source) throw new Error(`${product.category}: source structurée introuvable.`);

      const preview = await executeProviderProductComponentPublicationAction({
        category: product.category,
        providerProductId: product.id,
        formData: publicationForm({
          intent: "preview",
          product,
          structuredSourceRevision: source.revision,
        }),
        lifecycleService,
        evaluationService,
        structuredSpecSourceRepository: runtime.structuredSpecSourceRepository,
        previousState: PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE,
      });
      if (preview.state.kind !== "validated-preview") {
        throw new Error(`${product.category}: ${publicationFailureMessage(preview.state)}`);
      }
      const acknowledgedWarnings = unacknowledgedWarningCodes(
        preview.state.evaluation.quality,
      );
      const acknowledgedPreview = acknowledgedWarnings.length === 0
        ? preview
        : await executeProviderProductComponentPublicationAction({
            category: product.category,
            providerProductId: product.id,
            formData: publicationForm({
              intent: "preview",
              product,
              structuredSourceRevision: source.revision,
              acknowledgedWarnings,
            }),
            lifecycleService,
            evaluationService,
            structuredSpecSourceRepository: runtime.structuredSpecSourceRepository,
            previousState: PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE,
          });
      if (acknowledgedPreview.state.kind !== "validated-preview") {
        throw new Error(`${product.category}: ${publicationFailureMessage(acknowledgedPreview.state)}`);
      }
      const published = await executeProviderProductComponentPublicationAction({
        category: product.category,
        providerProductId: product.id,
        formData: publicationForm({
          intent: "publish",
          product,
          structuredSourceRevision: source.revision,
          acknowledgedWarnings,
        }),
        lifecycleService,
        evaluationService,
        structuredSpecSourceRepository: runtime.structuredSpecSourceRepository,
        previousState: acknowledgedPreview.state,
      });
      if (published.state.kind !== "published") {
        throw new Error(`${product.category}: ${publicationFailureMessage(published.state)}`);
      }
      outcomes.push({ category: product.category, status: published.state.kind, slug: product.slug });
    }

    await runtime.sql.begin(async (transaction) => {
      for (const product of NOMINAL_PRODUCTS) {
        if (product.priceCents !== null) {
          await transaction`
            update public.components component
            set
              price_cents = ${product.priceCents},
              updated_at = now()
            from private.provider_product_publications publication
            where publication.provider_product_id = ${product.id}
              and publication.public_component_id = component.id
              and publication.publication_status = 'published'
          `;
        }

        // These IDs only ever publish "ByFPV Test Lab" fixtures through this
        // localhost-only route (see local-fixture-request-guard.ts); the
        // shared publication pipeline never sets is_fixture itself, so it
        // must be flagged here or a fresh reseed would leak them into the
        // Builder as if they were real components.
        if (product.category === "fc-esc-stack") {
          await transaction`
            update public.component_bundles bundle
            set is_fixture = true
            from private.provider_product_publications publication
            where publication.provider_product_id = ${product.id}
              and publication.public_bundle_id = bundle.id
              and publication.publication_status = 'published'
          `;
        } else {
          await transaction`
            update public.components component
            set is_fixture = true
            from private.provider_product_publications publication
            where publication.provider_product_id = ${product.id}
              and publication.public_component_id = component.id
              and publication.publication_status = 'published'
          `;
        }
      }

      for (const product of builderSupportProducts) {
        await transaction`
          insert into public.components (
            id, category_id, brand, model, slug, description, image_url,
            price_cents, specifications, catalog_status, withdrawn_at,
            is_fixture, created_at, updated_at
          )
          select
            ${product.publicComponentId}, category.id, 'ByFPV Test Lab',
            ${product.model}, ${product.slug},
            'Composant fictif déterministe du golden path Builder.',
            null, ${product.priceCents},
            ${transaction.json(product.specifications)}, 'active', null,
            true, now(), now()
          from public.component_categories category
          where category.slug = ${product.key}
          on conflict (id) do update
          set
            category_id = excluded.category_id,
            brand = excluded.brand,
            model = excluded.model,
            slug = excluded.slug,
            description = excluded.description,
            image_url = excluded.image_url,
            price_cents = excluded.price_cents,
            specifications = excluded.specifications,
            catalog_status = excluded.catalog_status,
            withdrawn_at = excluded.withdrawn_at,
            is_fixture = excluded.is_fixture,
            updated_at = excluded.updated_at
        `;
        await transaction`
          insert into private.provider_product_publications (
            id, provider_product_id, public_component_id, public_bundle_id,
            publication_status, structured_spec_source_event_id, created_at,
            updated_at, published_at, withdrawn_at
          ) values (
            ${product.publicationId}, ${product.providerProductId},
            ${product.publicComponentId}, null, 'published', null,
            now(), now(), now(), null
          )
          on conflict (provider_product_id) do update
          set
            public_component_id = excluded.public_component_id,
            public_bundle_id = null,
            publication_status = 'published',
            updated_at = excluded.updated_at,
            published_at = coalesce(
              private.provider_product_publications.published_at,
              excluded.published_at
            ),
            withdrawn_at = null
        `;
        outcomes.push({
          category: product.key,
          status: "published",
          slug: product.slug,
        });
      }
    });

    return NextResponse.json({ ok: true, outcomes });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: error instanceof Error ? error.message : "Publication locale impossible." },
      { status: 400 },
    );
  }
}
