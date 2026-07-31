import { z } from "zod";
import { parseMarketCountryCode } from "../../lib/market/market-context";
import { AliExpressMotorImportError } from "./aliexpress-motor-ingestion";

export type AliExpressMotorImportCliOptions = {
  query: string;
  limit: number;
  market: "FR";
  dryRun: boolean;
};

const CliInputSchema = z
  .object({
    query: z.string().trim().min(1),
    limit: z.number().int().min(1).max(50),
    market: z.literal("FR"),
    dryRun: z.boolean(),
  })
  .strict();

function requiredFlagValue(args: readonly string[], index: number, flag: string) {
  const value = args[index + 1];

  if (!value || value.startsWith("--")) {
    throw new AliExpressMotorImportError(
      "invalid-input",
      `Valeur manquante pour ${flag}.`,
    );
  }

  return value;
}

export function parseAliExpressMotorImportCliArgs(
  args: readonly string[],
): AliExpressMotorImportCliOptions {
  let query: string | null = null;
  let limit: number | null = null;
  let market: "FR" | null = null;
  let dryRun = false;

  for (let index = 0; index < args.length; index += 1) {
    const flag = args[index];

    if (flag === "--dry-run") {
      dryRun = true;
      continue;
    }

    if (flag === "--query") {
      query = requiredFlagValue(args, index, flag);
      index += 1;
      continue;
    }

    if (flag === "--limit") {
      const value = requiredFlagValue(args, index, flag);
      limit = /^\d+$/.test(value) ? Number(value) : Number.NaN;
      index += 1;
      continue;
    }

    if (flag === "--market") {
      const value = requiredFlagValue(args, index, flag);
      market = parseMarketCountryCode(value) === "FR" ? "FR" : null;
      index += 1;
      continue;
    }

    throw new AliExpressMotorImportError(
      "invalid-input",
      `Option d’import Motor AliExpress inconnue: ${flag ?? ""}.`,
    );
  }

  const parsed = CliInputSchema.safeParse({ query, limit, market, dryRun });

  if (!parsed.success) {
    throw new AliExpressMotorImportError(
      "invalid-input",
      "Utilisation: --query <texte> --limit <1-50> --market FR [--dry-run].",
    );
  }

  return parsed.data;
}
