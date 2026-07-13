import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  parseBuilderSelectionPayload,
  serializeBuilderSelectionPayload,
} from "./builder-selection-payload";
import { sanitizeBuilderSelectionIds } from "./builder-selection-sanitizer";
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
    }
  | {
      kind: "invalid";
      displayedSelection: BuilderSelectionIds;
      sharedSelection: null;
      isInvalidSharedSelection: true;
      isSanitizedSharedSelection: false;
    }
  | {
      kind: "shared";
      displayedSelection: BuilderSelectionIds;
      sharedSelection: BuilderSelectionIds;
      isInvalidSharedSelection: false;
      isSanitizedSharedSelection: boolean;
    };

export function createBuilderShareParamValue(
  selection: BuilderSelectionIds,
): string | null {
  return serializeBuilderSelectionPayload(selection);
}

export function parseBuilderShareParamValue(
  value: string | null,
): BuilderSelectionIds | null {
  if (value === null || value.length > BYFPV_BUILDER_SHARE_MAX_PARAM_LENGTH) {
    return null;
  }

  const selection = parseBuilderSelectionPayload(value);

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
): BuilderSelectionIds | null {
  const values = searchParams.getAll(BYFPV_BUILDER_SHARE_QUERY_KEY);

  if (values.length !== 1) {
    return null;
  }

  return parseBuilderShareParamValue(values[0]);
}

export function hasInvalidBuilderShareParam(searchParams: URLSearchParams) {
  return (
    searchParams.has(BYFPV_BUILDER_SHARE_QUERY_KEY) &&
    extractBuilderShareSelection(searchParams) === null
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
    };
  }

  const sharedSelection = extractBuilderShareSelection(searchParams);

  if (!sharedSelection) {
    return {
      kind: "invalid",
      displayedSelection: localSelection,
      sharedSelection: null,
      isInvalidSharedSelection: true,
      isSanitizedSharedSelection: false,
    };
  }

  const sanitizedSharedSelection = sanitizeBuilderSelectionIds(
    sharedSelection,
    catalogs,
  );

  if (isBuilderSelectionEmpty(sanitizedSharedSelection)) {
    return {
      kind: "invalid",
      displayedSelection: localSelection,
      sharedSelection: null,
      isInvalidSharedSelection: true,
      isSanitizedSharedSelection: false,
    };
  }

  return {
    kind: "shared",
    displayedSelection: sanitizedSharedSelection,
    sharedSelection: sanitizedSharedSelection,
    isInvalidSharedSelection: false,
    isSanitizedSharedSelection:
      !areBuilderSelectionIdsEqual(sharedSelection, sanitizedSharedSelection),
  };
}

export function canShareBuilderSelection(selection: BuilderSelectionIds) {
  return !isBuilderSelectionEmpty(selection);
}
