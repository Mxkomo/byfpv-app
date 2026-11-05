import type { JSONValue, Sql } from "postgres";
import { isReviewCandidateCategory, type ReviewCandidateCategory } from "./review-candidate-fields";
import {
  AIO_INTEGRATED_PARTS,
  inconsistentAioParts,
  planAioPartAbsence,
  type AioIntegratedPart,
} from "./review-candidate-integrated";
import {
  ReviewCandidateError,
  type ReviewCandidateClaim,
  type ReviewCandidateDetail,
  type ReviewCandidateDocument,
  type ReviewCandidateField,
  type ReviewCandidateStatus,
  type ReviewCandidateSummary,
  type ReviewFieldDecision,
  type ReviewFieldDecisionWrite,
  type ReviewFieldStatus,
} from "./review-candidate-types";

type CandidateRow = {
  id: string;
  batch: string;
  category: string;
  target_label: string;
  identity: Record<string, unknown>;
  status: ReviewCandidateStatus;
  review_started_at: Date | null;
  review_finished_at: Date | null;
  field_count: number;
  decided_count: number;
  proved_count: number;
  document_count: number;
};

type EventRow = { candidate_id: string; event_type: string; created_at: Date };

const PROVED: ReviewFieldStatus[] = ["proved-manufacturer", "proved-2-sources", "proved-1"];

// Review time = sum of the [started or reopened → finished] intervals.
export function reviewSecondsFromEvents(events: readonly Pick<EventRow, "event_type" | "created_at">[]) {
  let total = 0;
  let openedAt: Date | null = null;
  let finished = false;
  for (const event of [...events].sort((a, b) => a.created_at.getTime() - b.created_at.getTime())) {
    if (event.event_type === "review-started" || event.event_type === "review-reopened") {
      openedAt ??= event.created_at;
    } else if (event.event_type === "review-finished" && openedAt) {
      total += (event.created_at.getTime() - openedAt.getTime()) / 1000;
      openedAt = null;
      finished = true;
    }
  }
  return finished ? Math.round(total) : null;
}

function category(value: string): ReviewCandidateCategory {
  if (!isReviewCandidateCategory(value)) throw new Error(`unknown review candidate category ${value}`);
  return value;
}

function toSummary(row: CandidateRow, events: readonly EventRow[]): ReviewCandidateSummary {
  return {
    id: row.id,
    batch: row.batch,
    category: category(row.category),
    targetLabel: row.target_label,
    status: row.status,
    reviewStartedAt: row.review_started_at,
    reviewFinishedAt: row.review_finished_at,
    fieldCount: Number(row.field_count),
    decidedCount: Number(row.decided_count),
    provedCount: Number(row.proved_count),
    documentCount: Number(row.document_count),
    reviewSeconds: reviewSecondsFromEvents(events.filter((event) => event.candidate_id === row.id)),
  };
}

export function createPostgresReviewCandidateRepository({ sql }: { sql: Sql }) {
  async function candidateRows(where: { batch?: string; id?: string }) {
    return (await sql`
      select c.id, c.batch, c.category, c.target_label, c.identity, c.status,
             c.review_started_at, c.review_finished_at,
             (select count(*) from private.review_candidate_fields f where f.candidate_id = c.id)::int as field_count,
             (select count(*) from private.review_candidate_fields f where f.candidate_id = c.id and f.decision is not null)::int as decided_count,
             (select count(*) from private.review_candidate_fields f where f.candidate_id = c.id
                and f.consolidated_status in ${sql(PROVED)})::int as proved_count,
             (select count(*) from private.review_candidate_documents d where d.candidate_id = c.id)::int as document_count
      from private.review_candidates c
      where (${where.batch ?? null}::text is null or c.batch = ${where.batch ?? null})
        and (${where.id ?? null}::uuid is null or c.id = ${where.id ?? null})
      order by c.batch, c.target_label
    `) as CandidateRow[];
  }

  async function eventRows(candidateIds: readonly string[]) {
    if (candidateIds.length === 0) return [];
    return (await sql`
      select candidate_id, event_type, created_at
      from private.review_candidate_events
      where candidate_id in ${sql(candidateIds as string[])}
    `) as EventRow[];
  }

  return {
    async listBatches() {
      // unsourced: values entered without a source, to audit and replace.
      return (await sql`
        select c.batch, count(*)::int as total,
               count(*) filter (where c.status in ('validated', 'rejected'))::int as done,
               coalesce(sum((select count(*) from private.review_candidate_fields f
                             where f.candidate_id = c.id and f.decision = 'unsourced')), 0)::int as unsourced
        from private.review_candidates c group by c.batch order by c.batch
      `) as Array<{ batch: string; total: number; done: number; unsourced: number }>;
    },

    async listCandidates(batch?: string): Promise<ReviewCandidateSummary[]> {
      const rows = await candidateRows({ batch });
      const events = await eventRows(rows.map((row) => row.id));
      return rows.map((row) => toSummary(row, events));
    },

    async getCandidate(id: string): Promise<ReviewCandidateDetail | null> {
      const [row] = await candidateRows({ id });
      if (!row) return null;
      const events = await eventRows([row.id]);
      const documents = (await sql`
        select id, source_key, url, domain, role, http_status, text, text_sha256, fetched_at, variant_titles
        from private.review_candidate_documents where candidate_id = ${id} order by source_key
      `) as Array<{
        id: string; source_key: string; url: string; domain: string; role: "manufacturer" | "retailer";
        http_status: number; text: string; text_sha256: string; fetched_at: Date; variant_titles: string[] | null;
      }>;
      const fields = (await sql`
        select id, field, position, compatibility, consolidated_status, consolidated_value, claims,
               decision, decided_value, human_quote, human_quote_document_id, human_quote_verified, unsourced_justification, erratum_id, decided_at
        from private.review_candidate_fields where candidate_id = ${id} order by position
      `) as Array<{
        id: string; field: string; position: number; compatibility: boolean; consolidated_status: ReviewFieldStatus;
        consolidated_value: unknown; claims: ReviewCandidateClaim[]; decision: ReviewFieldDecision | null;
        decided_value: unknown; human_quote: string | null; human_quote_document_id: string | null;
        human_quote_verified: boolean | null; unsourced_justification: string | null; erratum_id: string | null; decided_at: Date | null;
      }>;

      return {
        candidate: { ...toSummary(row, events), identity: row.identity },
        documents: documents.map(
          (document): ReviewCandidateDocument => ({
            id: document.id,
            sourceKey: document.source_key,
            url: document.url,
            domain: document.domain,
            role: document.role,
            httpStatus: document.http_status,
            text: document.text,
            textSha256: document.text_sha256,
            fetchedAt: document.fetched_at,
            variantTitles: document.variant_titles,
          }),
        ),
        fields: fields.map(
          (field): ReviewCandidateField => ({
            id: field.id,
            field: field.field,
            position: field.position,
            compatibility: field.compatibility,
            consolidatedStatus: field.consolidated_status,
            consolidatedValue: field.consolidated_value,
            claims: field.claims,
            decision: field.decision,
            decidedValue: field.decided_value,
            humanQuote: field.human_quote,
            humanQuoteDocumentId: field.human_quote_document_id,
            humanQuoteVerified: field.human_quote_verified,
            unsourcedJustification: field.unsourced_justification,
            erratumId: field.erratum_id,
            decidedAt: field.decided_at,
          }),
        ),
      };
    },

    async startReview(id: string) {
      await sql.begin(async (transaction) => {
        const [row] = (await transaction`
          select status from private.review_candidates where id = ${id} for update
        `) as Array<{ status: ReviewCandidateStatus }>;
        if (!row) throw new ReviewCandidateError("not-found", "Fiche introuvable.");
        if (row.status === "in-review") return;
        const reopening = row.status === "validated" || row.status === "rejected";
        await transaction`
          update private.review_candidates
          set status = 'in-review', review_started_at = coalesce(review_started_at, now()),
              review_finished_at = null, updated_at = now()
          where id = ${id}
        `;
        await transaction`
          insert into private.review_candidate_events (candidate_id, event_type)
          values (${id}, ${reopening ? "review-reopened" : "review-started"})
        `;
      });
    },

    async decideField(id: string, field: string, write: ReviewFieldDecisionWrite) {
      await sql.begin(async (transaction) => {
        const [row] = (await transaction`
          select status from private.review_candidates where id = ${id} for update
        `) as Array<{ status: ReviewCandidateStatus }>;
        if (!row) throw new ReviewCandidateError("not-found", "Fiche introuvable.");
        if (row.status !== "in-review") throw new ReviewCandidateError("not-in-review", "Commencez la revue avant de décider.");
        const updated = await transaction`
          update private.review_candidate_fields
          set decision = ${write.decision},
              decided_value = ${write.decidedValue === null ? null : transaction.json(write.decidedValue as JSONValue)},
              human_quote = ${write.humanQuote},
              human_quote_document_id = ${write.humanQuoteDocumentId},
              human_quote_verified = ${write.humanQuoteVerified},
              unsourced_justification = ${write.unsourcedJustification ?? null},
              erratum_id = ${write.erratumId ?? null},
              decided_at = now()
          where candidate_id = ${id} and field = ${field}
        `;
        if (updated.count === 0) throw new ReviewCandidateError("unknown-field", "Champ inconnu.");
        await transaction`
          insert into private.review_candidate_events (candidate_id, field, event_type, payload)
          values (${id}, ${field}, 'field-decision',
                  ${transaction.json({ decision: write.decision, value: write.decidedValue, ...write.eventPayload } as JSONValue)})
        `;
      });
    },

    // A source page added by the reviewer during the review (downloaded by
    // src/server/source-pages/fetch-source-page.ts). Stored like the
    // pipeline's sources, under source_key "ajout-N"; the same URL is never
    // stored twice for a fiche.
    async addDocument(
      id: string,
      page: {
        url: string;
        role: "manufacturer" | "retailer";
        httpStatus: number;
        text: string;
        textSha256: string;
        fetchedAt: Date;
        variantTitles: readonly string[] | null;
      },
    ): Promise<string> {
      return sql.begin(async (transaction) => {
        const [row] = (await transaction`
          select status from private.review_candidates where id = ${id} for update
        `) as Array<{ status: ReviewCandidateStatus }>;
        if (!row) throw new ReviewCandidateError("not-found", "Fiche introuvable.");
        if (row.status !== "in-review") throw new ReviewCandidateError("not-in-review", "Commencez la revue avant d’ajouter une source.");
        const [existing] = (await transaction`
          select id from private.review_candidate_documents where candidate_id = ${id} and url = ${page.url}
        `) as Array<{ id: string }>;
        if (existing) return existing.id;
        const [{ count }] = (await transaction`
          select count(*)::int as count from private.review_candidate_documents
          where candidate_id = ${id} and source_key like 'ajout-%'
        `) as Array<{ count: number }>;
        const [inserted] = (await transaction`
          insert into private.review_candidate_documents
            (candidate_id, source_key, url, domain, role, http_status, text, text_sha256, fetched_at, variant_titles)
          values (${id}, ${`ajout-${count + 1}`}, ${page.url}, ${new URL(page.url).host}, ${page.role},
                  ${page.httpStatus}, ${page.text}, ${page.textSha256}, ${page.fetchedAt},
                  ${page.variantTitles ? transaction.json([...page.variantTitles] as JSONValue) : null})
          returning id
        `) as Array<{ id: string }>;
        return inserted!.id;
      });
    },

    async resetField(id: string, field: string) {
      await sql.begin(async (transaction) => {
        const [row] = (await transaction`
          select status from private.review_candidates where id = ${id} for update
        `) as Array<{ status: ReviewCandidateStatus }>;
        if (!row) throw new ReviewCandidateError("not-found", "Fiche introuvable.");
        if (row.status !== "in-review") throw new ReviewCandidateError("not-in-review", "Commencez la revue avant de décider.");
        await transaction`
          update private.review_candidate_fields
          set decision = null, decided_value = null, human_quote = null, human_quote_document_id = null,
              human_quote_verified = null, unsourced_justification = null, erratum_id = null, decided_at = null
          where candidate_id = ${id} and field = ${field}
        `;
        await transaction`
          insert into private.review_candidate_events (candidate_id, field, event_type) values (${id}, ${field}, 'field-reset')
        `;
      });
    },

    // "Pas de VTX intégré" / "Pas de récepteur intégré" on an AIO fiche: every
    // field of the part becomes « Non applicable », in one transaction, each
    // logged with the declaration. Refused when a field of the part keeps a
    // value; the other fields of the fiche are never touched.
    async declareAioPartAbsent(id: string, part: AioIntegratedPart) {
      await sql.begin(async (transaction) => {
        const [row] = (await transaction`
          select status, category from private.review_candidates where id = ${id} for update
        `) as Array<{ status: ReviewCandidateStatus; category: string }>;
        if (!row) throw new ReviewCandidateError("not-found", "Fiche introuvable.");
        if (row.status !== "in-review") throw new ReviewCandidateError("not-in-review", "Commencez la revue avant de décider.");
        const fields = (await transaction`
          select field, decision from private.review_candidate_fields
          where candidate_id = ${id} and field in ${transaction([...AIO_INTEGRATED_PARTS[part].fields])}
        `) as Array<{ field: string; decision: ReviewFieldDecision | null }>;
        const plan = planAioPartAbsence(category(row.category), fields, part);
        if (!plan.ok) {
          throw plan.error === "not-aio"
            ? new ReviewCandidateError("invalid-action", "Déclaration réservée aux cartes AIO.")
            : new ReviewCandidateError("aio-part-has-values", `Annulez d’abord les valeurs retenues (${plan.detail}).`);
        }
        for (const field of plan.fields) {
          await transaction`
            update private.review_candidate_fields
            set decision = 'not-applicable', decided_value = null, human_quote = null, human_quote_document_id = null,
                human_quote_verified = null, unsourced_justification = null, erratum_id = null, decided_at = now()
            where candidate_id = ${id} and field = ${field}
          `;
          await transaction`
            insert into private.review_candidate_events (candidate_id, field, event_type, payload)
            values (${id}, ${field}, 'field-decision',
                    ${transaction.json({ decision: "not-applicable", value: null, action: "not-applicable", absentPart: part } as JSONValue)})
          `;
        }
      });
    },

    // Cancels the declaration: the part's « Non applicable » fields go back
    // to undecided (its other decisions, and the fiche's, are kept).
    async cancelAioPartAbsent(id: string, part: AioIntegratedPart) {
      await sql.begin(async (transaction) => {
        const [row] = (await transaction`
          select status from private.review_candidates where id = ${id} for update
        `) as Array<{ status: ReviewCandidateStatus }>;
        if (!row) throw new ReviewCandidateError("not-found", "Fiche introuvable.");
        if (row.status !== "in-review") throw new ReviewCandidateError("not-in-review", "Commencez la revue avant de décider.");
        const reset = (await transaction`
          update private.review_candidate_fields
          set decision = null, decided_at = null
          where candidate_id = ${id} and decision = 'not-applicable'
            and field in ${transaction([...AIO_INTEGRATED_PARTS[part].fields])}
          returning field
        `) as Array<{ field: string }>;
        for (const { field } of reset) {
          await transaction`
            insert into private.review_candidate_events (candidate_id, field, event_type, payload)
            values (${id}, ${field}, 'field-reset', ${transaction.json({ absentPart: part } as JSONValue)})
          `;
        }
      });
    },

    async finishReview(id: string, outcome: "validated" | "rejected", note: string | null) {
      await sql.begin(async (transaction) => {
        const [row] = (await transaction`
          select status, category from private.review_candidates where id = ${id} for update
        `) as Array<{ status: ReviewCandidateStatus; category: string }>;
        if (!row) throw new ReviewCandidateError("not-found", "Fiche introuvable.");
        if (row.status !== "in-review") throw new ReviewCandidateError("not-in-review", "La revue n’est pas en cours.");
        // A rejection without a reason teaches nothing (antenna pilot: one
        // fiche rejected silently despite two correct values).
        if (outcome === "rejected" && !note?.trim()) {
          throw new ReviewCandidateError("rejection-note-required", "Donnez le motif du rejet.");
        }
        if (outcome === "validated") {
          // A field the pipeline found nothing for never blocks the fiche: an
          // undecided one becomes "unknown" (logged as such, marked auto).
          const missing = (await transaction`
            update private.review_candidate_fields
            set decision = 'unknown', decided_value = null, decided_at = now()
            where candidate_id = ${id} and decision is null and consolidated_status = 'missing'
            returning field
          `) as Array<{ field: string }>;
          for (const { field } of missing) {
            await transaction`
              insert into private.review_candidate_events (candidate_id, field, event_type, payload)
              values (${id}, ${field}, 'field-decision',
                      ${transaction.json({ decision: "unknown", value: null, action: "unknown", auto: true } as JSONValue)})
            `;
          }
          const [pending] = (await transaction`
            select count(*)::int as count from private.review_candidate_fields
            where candidate_id = ${id} and decision is null
          `) as Array<{ count: number }>;
          if (pending && pending.count > 0) {
            throw new ReviewCandidateError("fields-undecided", "Décidez chaque champ prouvé ou candidat avant de valider la fiche.");
          }
          // An AIO's receiver / VTX is absent (every field « Non applicable »)
          // or not: never absent for some of its fields only.
          const decisions = (await transaction`
            select field, decision from private.review_candidate_fields where candidate_id = ${id}
          `) as Array<{ field: string; decision: ReviewFieldDecision | null }>;
          const inconsistent = inconsistentAioParts(category(row.category), decisions);
          if (inconsistent.length) {
            throw new ReviewCandidateError(
              "aio-part-partly-absent",
              `${inconsistent.map((part) => AIO_INTEGRATED_PARTS[part].label).join(", ")} : « Non applicable » sur une partie des champs seulement.`,
            );
          }
        }
        await transaction`
          update private.review_candidates
          set status = ${outcome}, review_finished_at = now(), updated_at = now()
          where id = ${id}
        `;
        await transaction`
          insert into private.review_candidate_events (candidate_id, event_type, payload)
          values (${id}, 'review-finished', ${transaction.json({ outcome, note } as JSONValue)})
        `;
      });
    },
  };
}

export type ReviewCandidateRepository = ReturnType<typeof createPostgresReviewCandidateRepository>;
