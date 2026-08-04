import { z } from "zod";
import { AliExpressCategoryImportError } from "../aliexpress-category-ingestion/aliexpress-category-ingestion";

export type AliExpressVideoTransmitterImportCliOptions = Readonly<{
  query: string;
  limit: number;
  market: "FR";
  dryRun: boolean;
  execute: boolean;
  confirmLocalWrite: boolean;
}>;

const CliInputSchema = z
  .object({
    query: z.string().trim().min(1),
    limit: z.number().int().min(1).max(50),
    market: z.literal("FR"),
    dryRun: z.boolean(),
    execute: z.boolean(),
    confirmLocalWrite: z.boolean(),
  })
  .superRefine((value, context) => {
    if (value.dryRun === value.execute) {
      context.addIssue({
        code: "custom",
        message: "Choisissez exactement --dry-run ou --execute.",
      });
    }

    if (value.execute && !value.confirmLocalWrite) {
      context.addIssue({
        code: "custom",
        message: "--confirm-local-write est requis avec --execute.",
      });
    }
  });

function requiredFlagValue(args: readonly string[], index: number, flag: string) {
  const value = args[index + 1];
  if (!value || value.startsWith("--")) {
    throw new AliExpressCategoryImportError(
      "invalid-input",
      `Valeur manquante pour ${flag}.`,
    );
  }
  return value;
}

export function parseAliExpressVideoTransmitterImportCliArgs(
  args: readonly string[],
): AliExpressVideoTransmitterImportCliOptions {
  let query: string | null = null;
  let limit: number | null = null;
  let market: "FR" | null = "FR";
  let dryRun = false;
  let execute = false;
  let confirmLocalWrite = false;

  for (let index = 0; index < args.length; index += 1) {
    const flag = args[index];

    if (flag === "--dry-run") {
      dryRun = true;
    } else if (flag === "--execute") {
      execute = true;
    } else if (flag === "--confirm-local-write") {
      confirmLocalWrite = true;
    } else if (flag === "--query") {
      query = requiredFlagValue(args, index, flag);
      index += 1;
    } else if (flag === "--limit") {
      const value = requiredFlagValue(args, index, flag);
      limit = /^\d+$/.test(value) ? Number(value) : Number.NaN;
      index += 1;
    } else if (flag === "--market") {
      const value = requiredFlagValue(args, index, flag);
      market = value === "FR" ? "FR" : null;
      index += 1;
    } else {
      throw new AliExpressCategoryImportError(
        "invalid-input",
        `Option d'import Video Transmitter AliExpress inconnue: ${flag ?? ""}.`,
      );
    }
  }

  const parsed = CliInputSchema.safeParse({
    query,
    limit,
    market,
    dryRun,
    execute,
    confirmLocalWrite,
  });

  if (!parsed.success) {
    throw new AliExpressCategoryImportError(
      "invalid-input",
      "Utilisation: --query <texte> --limit <1-50> [--market FR] (--dry-run | --execute --confirm-local-write).",
    );
  }

  return parsed.data;
}
