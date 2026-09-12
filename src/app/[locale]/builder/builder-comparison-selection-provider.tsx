"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  BUILDER_COMPARISON_MAX_PRODUCTS,
  addBuilderComparisonProduct,
  clearBuilderComparisonSelection,
  createBuilderComparisonSelectionPath,
  createEmptyBuilderComparisonSelection,
  readBuilderComparisonSelection,
  removeBuilderComparisonProduct,
  sanitizeBuilderComparisonSelection,
  toggleBuilderComparisonProduct,
  writeBuilderComparisonSelection,
  type BuilderComparisonMutationCode,
  type BuilderComparisonMutationResult,
  type BuilderComparisonNoticeCode,
  type BuilderComparisonProduct,
  type BuilderComparisonSelectionV1,
  type BuilderComparisonStorage,
} from "./builder-comparison-selection";

/** A UI-facing notice: a code the consumer translates (see
 * Builder.comparisonTray.messages.<code> in messages/*.json), plus the
 * brand/model params some of those translations interpolate. Kept
 * separate from BuilderComparisonMutationResult's own French `message` —
 * that field stays untouched (existing tests assert on it) and is simply
 * not used for display anymore. */
export type BuilderComparisonNotice = {
  code: BuilderComparisonMutationCode | BuilderComparisonNoticeCode | "storage-unavailable";
  brand?: string;
  model?: string;
};

type BuilderComparisonSelectionContextValue = {
  selection: BuilderComparisonSelectionV1;
  isReady: boolean;
  addProduct: (product: BuilderComparisonProduct) => BuilderComparisonMutationResult;
  removeProduct: (
    product: BuilderComparisonProduct,
  ) => BuilderComparisonMutationResult;
  toggleProduct: (
    product: BuilderComparisonProduct,
  ) => BuilderComparisonMutationResult;
  clearSelection: () => BuilderComparisonMutationResult;
  replaceSelection: (selection: BuilderComparisonSelectionV1) => void;
  isSelected: (product: BuilderComparisonProduct) => boolean;
  comparisonPath: string;
  count: number;
  maxCount: number;
  lastNotice: BuilderComparisonNotice | null;
};

const BuilderComparisonSelectionContext =
  createContext<BuilderComparisonSelectionContextValue | null>(null);

function getBrowserComparisonStorage(): BuilderComparisonStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function initializeBuilderComparisonSelection({
  storage,
  onSelection,
  onReady,
  onMessage,
  onCode,
}: {
  storage: BuilderComparisonStorage | null;
  onSelection: (selection: BuilderComparisonSelectionV1) => void;
  onReady: () => void;
  onMessage: (message: string) => void;
  /** Optional: the UI provider uses this to translate instead of
   * displaying `onMessage`'s French string. Kept optional so the existing
   * unit tests calling this function directly don't need to change. */
  onCode?: (code: BuilderComparisonNoticeCode | "storage-unavailable") => void;
}) {
  try {
    if (!storage) {
      onSelection(createEmptyBuilderComparisonSelection());
      onMessage(
        "Le stockage local est inaccessible. La comparaison reste disponible pour cette session.",
      );
      onCode?.("storage-unavailable");
      return;
    }

    const parsed = readBuilderComparisonSelection(storage);
    onSelection(parsed.selection);

    if (parsed.message) {
      onMessage(parsed.message);

      if (parsed.code) {
        onCode?.(parsed.code);
      }
    }
  } catch {
    onSelection(createEmptyBuilderComparisonSelection());
    onMessage(
      "Le stockage local est inaccessible. La comparaison reste disponible pour cette session.",
    );
    onCode?.("storage-unavailable");
  } finally {
    onReady();
  }
}

export function BuilderComparisonSelectionProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [selection, setSelection] = useState<BuilderComparisonSelectionV1>(
    createEmptyBuilderComparisonSelection,
  );
  const [isReady, setIsReady] = useState(false);
  const [lastNotice, setLastNotice] = useState<BuilderComparisonNotice | null>(
    null,
  );

  useEffect(() => {
    initializeBuilderComparisonSelection({
      storage: getBrowserComparisonStorage(),
      onSelection: setSelection,
      onReady: () => setIsReady(true),
      onMessage: () => {},
      onCode: (code) => setLastNotice({ code }),
    });
  }, []);

  useEffect(() => {
    if (!isReady) {
      return;
    }

    const storage = getBrowserComparisonStorage();

    if (!storage) {
      return;
    }

    try {
      writeBuilderComparisonSelection(storage, selection);
    } catch {
      queueMicrotask(() => setLastNotice({ code: "storage-unavailable" }));
    }
  }, [isReady, selection]);

  const applyMutation = useCallback(
    (result: BuilderComparisonMutationResult, product?: BuilderComparisonProduct) => {
      if (result.changed) {
        setSelection(result.selection);
      }
      setLastNotice({
        code: result.code,
        brand: product?.brand,
        model: product?.model,
      });
      return result;
    },
    [],
  );

  const addProduct = useCallback(
    (product: BuilderComparisonProduct) =>
      applyMutation(addBuilderComparisonProduct(selection, product), product),
    [applyMutation, selection],
  );
  const removeProduct = useCallback(
    (product: BuilderComparisonProduct) =>
      applyMutation(removeBuilderComparisonProduct(selection, product), product),
    [applyMutation, selection],
  );
  const toggleProduct = useCallback(
    (product: BuilderComparisonProduct) =>
      applyMutation(toggleBuilderComparisonProduct(selection, product), product),
    [applyMutation, selection],
  );
  const clearSelection = useCallback(
    () => applyMutation(clearBuilderComparisonSelection(selection)),
    [applyMutation, selection],
  );
  const replaceSelection = useCallback(
    (nextSelection: BuilderComparisonSelectionV1) => {
      const sanitized =
        sanitizeBuilderComparisonSelection(nextSelection).selection;
      setSelection((current) =>
        current.category === sanitized.category &&
        current.componentSlugs.length === sanitized.componentSlugs.length &&
        current.componentSlugs.every(
          (slug, index) => slug === sanitized.componentSlugs[index],
        )
          ? current
          : sanitized,
      );
    },
    [],
  );
  const isSelected = useCallback(
    (product: BuilderComparisonProduct) =>
      selection.category === product.category &&
      selection.componentSlugs.includes(product.slug),
    [selection],
  );
  const value = useMemo<BuilderComparisonSelectionContextValue>(
    () => ({
      selection,
      isReady,
      addProduct,
      removeProduct,
      toggleProduct,
      clearSelection,
      replaceSelection,
      isSelected,
      comparisonPath: createBuilderComparisonSelectionPath(selection),
      count: selection.componentSlugs.length,
      maxCount: BUILDER_COMPARISON_MAX_PRODUCTS,
      lastNotice,
    }),
    [
      addProduct,
      clearSelection,
      isReady,
      isSelected,
      lastNotice,
      removeProduct,
      replaceSelection,
      selection,
      toggleProduct,
    ],
  );

  return (
    <BuilderComparisonSelectionContext.Provider value={value}>
      {children}
    </BuilderComparisonSelectionContext.Provider>
  );
}

export function useBuilderComparisonSelection() {
  const context = useContext(BuilderComparisonSelectionContext);

  if (!context) {
    throw new Error(
      "useBuilderComparisonSelection doit être utilisé dans BuilderComparisonSelectionProvider.",
    );
  }

  return context;
}
