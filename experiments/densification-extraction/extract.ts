// AI extraction step: one call per (document, target). The model returns,
// for each field, {value, quote} or nulls, through a strict JSON schema.
//
// No ANTHROPIC_API_KEY is configured on this machine, so the prototype calls
// the models through the Claude Code CLI in print mode (`claude -p`) with the
// default system prompt replaced, no tools, no MCP, no settings, run from an
// empty directory. The CLI reports duration, token usage and the list-price
// cost of each call. In production this becomes a Batch API request (−50 %).

import { spawn } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseSpecQuote } from "../../src/server/spec-quote-parsing/spec-quote-parsers";
import type { SourceDocument } from "./documents";
import { CATEGORY_FIELDS, type EvalCategory, type FieldDef } from "../../src/server/spec-quote-verification/fields";

// extract-v4 (2026-11-04): same system prompt; new fields and categories of
// the tinywhoop segment (AIO board, duct, frame class, 3-screw mount,
// battery plug, VTX camera) in the field list.
export const PROMPT_VERSION = "extract-v4";

export const SYSTEM_PROMPT = `You extract technical specifications of ONE FPV drone component from the text of a downloaded web page.

Rules:
- Use only the page text you are given. Never infer, deduce, convert or use outside knowledge. If the page does not state a value for the target product, return null for that field.
- For every non-null value, give "quote": an exact, verbatim, contiguous copy of the shortest fragment of the page that states the value, including the adjacent label and unit when there is one (e.g. "1750KV", "Wheelbase: 226mm", "Antenna Connector: MMCX"). Do not paraphrase, do not join separate fragments, do not correct typos or spacing.
- The page may describe several products or several variants (other KV, connector, polarization, board version, a DC vs X frame, a complete drone, a FC+ESC stack, related products, site menus). Report only values that apply to the TARGET. A fragment that lists several options (e.g. "SMA/UFL/MMCX" or "1855KV / 2755KV") does not prove the target's value.
- If the page lists purchasable variants, set "targetVariant" to the exact title of the variant matching the target, copied from the variant list, or null if none matches.
- Set "targetFound" to false if the page is not about the target product (wrong product, empty page, login page); then all values must be null.`;

function valueSchema(def: FieldDef): Record<string, unknown> {
  switch (def.jsonType) {
    case "number":
      return { type: ["number", "null"] };
    case "string":
      return def.enumValues
        ? { anyOf: [{ type: "string", enum: def.enumValues }, { type: "null" }] }
        : { type: ["string", "null"] };
    case "string[]":
      return { anyOf: [{ type: "array", items: { type: "string" } }, { type: "null" }] };
    case "number[]":
      return { anyOf: [{ type: "array", items: { type: "number" } }, { type: "null" }] };
    case "boolean":
      return { type: ["boolean", "null"] };
    case "pattern":
      return { type: ["string", "null"] };
    case "range":
      return {
        anyOf: [
          {
            type: "object",
            properties: { minMhz: { type: "number" }, maxMhz: { type: "number" } },
            required: ["minMhz", "maxMhz"],
            additionalProperties: false,
          },
          { type: "null" },
        ],
      };
    case "mount":
      return {
        anyOf: [
          {
            type: "object",
            properties: { widthMm: { type: "number" }, heightMm: { type: "number" } },
            required: ["widthMm", "heightMm"],
            additionalProperties: false,
          },
          { type: "null" },
        ],
      };
  }
}

export function outputSchema(category: EvalCategory) {
  const defs = CATEGORY_FIELDS[category];

  return {
    type: "object",
    properties: {
      targetFound: { type: "boolean" },
      targetVariant: { type: ["string", "null"] },
      fields: {
        type: "object",
        properties: Object.fromEntries(
          defs.map((def) => [
            def.name,
            {
              type: "object",
              properties: { value: valueSchema(def), quote: { type: ["string", "null"] } },
              required: ["value", "quote"],
              additionalProperties: false,
            },
          ]),
        ),
        required: defs.map((def) => def.name),
        additionalProperties: false,
      },
    },
    required: ["targetFound", "targetVariant", "fields"],
    additionalProperties: false,
  };
}

export function userPrompt(input: { category: EvalCategory; target: string; doc: SourceDocument }) {
  const fields = CATEGORY_FIELDS[input.category]
    .map(
      (def) =>
        `- ${def.name}: ${def.description}${def.enumValues ? ` Allowed values: ${def.enumValues.join(", ")}.` : ""}`,
    )
    .join("\n");
  const variants = input.doc.shopify?.variants.length
    ? `\n\nPurchasable variants (exact titles):\n${input.doc.shopify.variants.map((variant) => `- ${variant.title}`).join("\n")}`
    : "";

  return `Category: ${input.category}
Target product: ${input.target}

Fields:
${fields}

Page URL: ${input.doc.url}
<page>
${input.doc.text}
</page>${variants}`;
}

export type ModelOutput = {
  targetFound: boolean;
  targetVariant: string | null;
  fields: Record<string, { value: unknown; quote: string | null }>;
};

export type ExtractionRun = {
  model: string;
  resolvedModel: string | null;
  promptVersion: string;
  output: ModelOutput | null;
  error: string | null;
  durationMs: number;
  costUsd: number | null;
  usage: {
    inputTokens: number;
    outputTokens: number;
    thinkingTokens: number;
    cacheReadInputTokens: number;
    cacheCreationInputTokens: number;
  } | null;
};

let emptyCwd: string | null = null;

export async function runExtraction(input: {
  model: "sonnet" | "opus";
  category: EvalCategory;
  target: string;
  doc: SourceDocument;
}): Promise<ExtractionRun> {
  emptyCwd ??= await mkdtemp(path.join(tmpdir(), "byfpv-extract-"));

  const args = [
    "-p",
    "--model", input.model,
    "--system-prompt", SYSTEM_PROMPT,
    "--tools", "",
    "--strict-mcp-config",
    "--setting-sources", "",
    "--no-session-persistence",
    "--output-format", "json",
    "--json-schema", JSON.stringify(outputSchema(input.category)),
  ];
  const started = Date.now();
  const { stdout, stderr, code } = await new Promise<{ stdout: string; stderr: string; code: number | null }>(
    (resolve) => {
      const child = spawn("claude", args, { cwd: emptyCwd!, stdio: ["pipe", "pipe", "pipe"] });
      let out = "";
      let err = "";
      child.stdout.on("data", (chunk) => (out += chunk));
      child.stderr.on("data", (chunk) => (err += chunk));
      child.on("close", (exitCode) => resolve({ stdout: out, stderr: err, code: exitCode }));
      child.stdin.end(userPrompt(input));
    },
  );
  const wallMs = Date.now() - started;

  try {
    const result = JSON.parse(stdout) as {
      is_error?: boolean;
      result?: string;
      duration_ms?: number;
      total_cost_usd?: number;
      structured_output?: ModelOutput;
      usage?: {
        input_tokens: number;
        output_tokens: number;
        cache_read_input_tokens: number;
        cache_creation_input_tokens: number;
        output_tokens_details?: { thinking_tokens?: number };
      };
      modelUsage?: Record<string, unknown>;
    };

    return {
      model: input.model,
      resolvedModel:
        Object.keys(result.modelUsage ?? {}).find((name) => name.includes(input.model)) ??
        Object.keys(result.modelUsage ?? {}).join(",") ??
        null,
      promptVersion: PROMPT_VERSION,
      output: result.structured_output ?? null,
      error: result.is_error || !result.structured_output ? (result.result ?? "no structured output") : null,
      durationMs: result.duration_ms ?? wallMs,
      costUsd: result.total_cost_usd ?? null,
      usage: result.usage
        ? {
            inputTokens: result.usage.input_tokens,
            outputTokens: result.usage.output_tokens,
            thinkingTokens: result.usage.output_tokens_details?.thinking_tokens ?? 0,
            cacheReadInputTokens: result.usage.cache_read_input_tokens,
            cacheCreationInputTokens: result.usage.cache_creation_input_tokens,
          }
        : null,
    };
  } catch {
    return {
      model: input.model,
      resolvedModel: null,
      promptVersion: PROMPT_VERSION,
      output: null,
      error: `exit ${code}: ${(stderr || stdout).slice(0, 500)}`,
      durationMs: wallMs,
      costUsd: null,
      usage: null,
    };
  }
}

// Model outputs cached before 2026-10-05 give the antenna band as
// frequencyMhz (a band center). For frequencyRangeMhz, their quote is kept and
// re-read by the range parser: the model chose the fragment stating the band,
// and the value is the parser's, as for every accepted value. When the quote
// does not read as one range, the old number stays and the verifier rejects
// it. No new model call.
export function fieldProposal(output: ExtractionRun["output"], field: string) {
  const own = output?.fields[field];
  if (own || field !== "frequencyRangeMhz") return own;
  const legacy = output?.fields.frequencyMhz;
  if (!legacy?.quote || legacy.value === null || legacy.value === undefined) return legacy;
  const parsed = parseSpecQuote("frequencyRangeMhz", legacy.quote);
  return { value: parsed.kind === "value" ? parsed.value : legacy.value, quote: legacy.quote };
}
