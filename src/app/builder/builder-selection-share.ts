import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  parseBuilderSelectionPayload,
  resolveParsedBuilderSelectionPayload,
  serializeBuilderSelectionPayload,
} from "./builder-selection-payload";
import {
  sanitizeHistoricalBuilderSelectionIds,
} from "./builder-selection-sanitizer";
import {
  areBuilderSelectionIdsEqual,
  isBuilderSelectionEmpty,
} from "./builder-selection-state";
import type { BuilderCatalogs } from "./load-builder-catalogs";

export const BYFPV_BUILDER_SHARE_QUERY_KEY = "build";
export const BYFPV_BUILDER_SHARE_MAX_PARAM_LENGTH = 4096;
export const BUILDER_RESULT_PATH = "/builder/result";

export type BuilderSharedSelectionResolution =
  | {
      kind: "local";
      displayedSelection: BuilderSelectionIds;
      sharedSelection: null;
      isInvalidSharedSelection: false;
      isSanitizedSharedSelection: false;
      withdrawnStack: null;
    }
  | {
      kind: "invalid";
      displayedSelection: BuilderSelectionIds;
      sharedSelection: null;
      isInvalidSharedSelection: true;
      isSanitizedSharedSelection: false;
      withdrawnStack: null;
    }
  | {
      kind: "shared";
      displayedSelection: BuilderSelectionIds;
      sharedSelection: BuilderSelectionIds;
      isInvalidSharedSelection: false;
      isSanitizedSharedSelection: boolean;
      withdrawnStack: {
        bundleId: string;
        bundleSlug: string;
        bundleModel: string;
      } | null;
    };

export function createBuilderShareParamValue(
  selection: BuilderSelectionIds,
): string | null {
  return serializeBuilderSelectionPayload(selection);
}

export function parseBuilderShareParamValue(
  value: string | null,
  catalogs: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">,
): BuilderSelectionIds | null {
  if (value === null || value.length > BYFPV_BUILDER_SHARE_MAX_PARAM_LENGTH) {
    return null;
  }

  const payload = parseBuilderSelectionPayload(value);
  const selection = payload
    ? resolveParsedBuilderSelectionPayload({ payload, catalogs })
    : null;

  if (!selection || isBuilderSelectionEmpty(selection)) {
    return null;
  }

  return selection;
}

export function createBuilderSharePath(
  selection: BuilderSelectionIds,
): string | null {
  const payload = createBuilderShareParamValue(selection);

  if (payload === null) {
    return null;
  }

  const params = new URLSearchParams();
  params.set(BYFPV_BUILDER_SHARE_QUERY_KEY, payload);

  return `${BUILDER_RESULT_PATH}?${params.toString()}`;
}

export function getBuilderResultPathWithoutShareParam() {
  return BUILDER_RESULT_PATH;
}

export function extractBuilderShareSelection(
  searchParams: URLSearchParams,
  catalogs: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">,
): BuilderSelectionIds | null {
  const values = searchParams.getAll(BYFPV_BUILDER_SHARE_QUERY_KEY);

  if (values.length !== 1) {
    return null;
  }

  return parseBuilderShareParamValue(values[0], catalogs);
}

export function hasInvalidBuilderShareParam(
  searchParams: URLSearchParams,
  catalogs: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">,
) {
  return (
    searchParams.has(BYFPV_BUILDER_SHARE_QUERY_KEY) &&
    extractBuilderShareSelection(searchParams, catalogs) === null
  );
}

export function resolveBuilderResultSelection({
  localSelection,
  searchParams,
  catalogs,
}: {
  localSelection: BuilderSelectionIds;
  searchParams: URLSearchParams;
  catalogs: BuilderCatalogs;
}): BuilderSharedSelectionResolution {
  if (!searchParams.has(BYFPV_BUILDER_SHARE_QUERY_KEY)) {
    return {
      kind: "local",
      displayedSelection: localSelection,
      sharedSelection: null,
      isInvalidSharedSelection: false,
      isSanitizedSharedSelection: false,
      withdrawnStack: null,
    };
  }

  const sharedSelection = extractBuilderShareSelection(searchParams, catalogs);

  if (!sharedSelection) {
    return {
      kind: "invalid",
      displayedSelection: localSelection,
      sharedSelection: null,
      isInvalidSharedSelection: true,
      isSanitizedSharedSelection: false,
      withdrawnStack: null,
    };
  }

  const historical = sanitizeHistoricalBuilderSelectionIds(
    sharedSelection,
    catalogs,
  );
  const sanitizedSharedSelection = historical.selection;

  if (isBuilderSelectionEmpty(sanitizedSharedSelection)) {
    return {
      kind: "invalid",
      displayedSelection: localSelection,
      sharedSelection: null,
      isInvalidSharedSelection: true,
      isSanitizedSharedSelection: false,
      withdrawnStack: null,
    };
  }

  return {
    kind: "shared",
    displayedSelection: sanitizedSharedSelection,
    sharedSelection: sanitizedSharedSelection,
    isInvalidSharedSelection: false,
    isSanitizedSharedSelection:
      !areBuilderSelectionIdsEqual(sharedSelection, sanitizedSharedSelection),
    withdrawnStack: historical.withdrawnStack,
  };
}

export function canShareBuilderSelection(selection: BuilderSelectionIds) {
  return !isBuilderSelectionEmpty(selection);
}
