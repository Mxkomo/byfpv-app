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
  type BuilderComparisonMutationResult,
  type BuilderComparisonProduct,
  type BuilderComparisonSelectionV1,
  type BuilderComparisonStorage,
} from "./builder-comparison-selection";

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
  lastMessage: string;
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
}: {
  storage: BuilderComparisonStorage | null;
  onSelection: (selection: BuilderComparisonSelectionV1) => void;
  onReady: () => void;
  onMessage: (message: string) => void;
}) {
  try {
    if (!storage) {
      onSelection(createEmptyBuilderComparisonSelection());
      onMessage(
        "Le stockage local est inaccessible. La comparaison reste disponible pour cette session.",
      );
      return;
    }

    const parsed = readBuilderComparisonSelection(storage);
    onSelection(parsed.selection);

    if (parsed.message) {
      onMessage(parsed.message);
    }
  } catch {
    onSelection(createEmptyBuilderComparisonSelection());
    onMessage(
      "Le stockage local est inaccessible. La comparaison reste disponible pour cette session.",
    );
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
  const [lastMessage, setLastMessage] = useState("");

  useEffect(() => {
    initializeBuilderComparisonSelection({
      storage: getBrowserComparisonStorage(),
      onSelection: setSelection,
      onReady: () => setIsReady(true),
      onMessage: setLastMessage,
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
      queueMicrotask(() =>
        setLastMessage(
          "Le stockage local est inaccessible. La comparaison reste disponible pour cette session.",
        ),
      );
    }
  }, [isReady, selection]);

  const applyMutation = useCallback((result: BuilderComparisonMutationResult) => {
    if (result.changed) {
      setSelection(result.selection);
    }
    setLastMessage(result.message);
    return result;
  }, []);

  const addProduct = useCallback(
    (product: BuilderComparisonProduct) =>
      applyMutation(addBuilderComparisonProduct(selection, product)),
    [applyMutation, selection],
  );
  const removeProduct = useCallback(
    (product: BuilderComparisonProduct) =>
      applyMutation(removeBuilderComparisonProduct(selection, product)),
    [applyMutation, selection],
  );
  const toggleProduct = useCallback(
    (product: BuilderComparisonProduct) =>
      applyMutation(toggleBuilderComparisonProduct(selection, product)),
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
      lastMessage,
    }),
    [
      addProduct,
      clearSelection,
      isReady,
      isSelected,
      lastMessage,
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
