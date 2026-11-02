// @vitest-environment happy-dom

import { act, createElement, useMemo, useSyncExternalStore } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildFilterRows, describeFacets, filterRows, sanitizeFilterState } from "../catalog-filter-engine";
import { getCategoryFilterDefinitions } from "../category-filter-definitions";
import { CatalogFilterLayout } from "./catalog-filter-layout";
import { useCatalogFilterUrlState } from "./use-catalog-filter-url-state";

// L'URL réelle de happy-dom sert de source : useSearchParams la relit à
// chaque changement d'historique, comme le routeur de Next.
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
for (const method of ["pushState", "replaceState"] as const) {
  const original = window.history[method].bind(window.history);
  window.history[method] = (...args: Parameters<History["pushState"]>) => {
    original(...args);
    notify();
  };
}
vi.mock("next/navigation", () => ({
  useSearchParams: () =>
    new URLSearchParams(
      useSyncExternalStore(
        (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        () => window.location.search,
      ),
    ),
}));
vi.mock("next-intl", async () => {
  const messages = (await import("../../../../messages/fr.json")).default as Record<string, unknown>;
  const resolve = (path: string) =>
    path.split(".").reduce<unknown>((value, part) => (value as Record<string, unknown> | undefined)?.[part], messages);
  return {
    useLocale: () => "fr",
    useTranslations: (namespace?: string) => (key: string, params?: Record<string, unknown>) => {
      const value = resolve(namespace ? `${namespace}.${key}` : key);
      if (typeof value !== "string") return key;
      const withPlural = value.replace(/\{(\w+), plural, (?:=0 \{[^}]*\} )?one \{([^}]*)\} other \{([^}]*)\}\}/g, (_, name, one, other) =>
        (Number(params?.[name]) === 1 ? one : other).replaceAll("#", String(params?.[name])),
      );
      return Object.entries(params ?? {}).reduce((text, [name, param]) => text.replaceAll(`{${name}}`, String(param)), withPlural);
    },
  };
});

const definitions = getCategoryFilterDefinitions("video-antenna");
const entry = (id: string, connector: string, polarization: string) => ({
  component: { id, slug: id, brand: "Foxeer", model: `Antenne ${id}`, specifications: { frequency_band: "5.8GHz", connector_type: connector, polarization, antenna_length_mm: null } },
  priceCents: null,
  hasOffer: false,
});
const rows = buildFilterRows([entry("a", "MMCX", "RHCP"), entry("b", "SMA", "LHCP"), entry("c", "U.FL", "RHCP")], () => null);

function Harness() {
  const [rawState, setState] = useCatalogFilterUrlState(definitions);
  const context = useMemo(() => ({ t: (key: string) => key, locale: "fr" }), []);
  const state = sanitizeFilterState(rawState, describeFacets(rows, definitions, rawState, context));
  const facets = describeFacets(rows, definitions, state, context);
  const matches = filterRows(rows, definitions, state);
  return (
    <CatalogFilterLayout
      idPrefix="t"
      facets={facets}
      state={state}
      onChange={setState}
      productCount={matches.length}
      variantCount={matches.length}
    >
      <ul id="out">
        {matches.map((match) => (
          <li key={match.row.key}>{match.row.key}</li>
        ))}
      </ul>
    </CatalogFilterLayout>
  );
}

let root: Root;
let container: HTMLDivElement;
beforeEach(async () => {
  window.history.replaceState(null, "", "/fr/builder/select/video-antenna");
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(createElement(Harness)));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
});

const results = () => [...container.querySelectorAll("#out li")].map((item) => item.textContent);
const checkbox = (id: string) => container.querySelector<HTMLInputElement>(`#${CSS.escape(id)}`)!;

describe("filtres dans l'URL", () => {
  it("cocher une valeur ajoute une entrée d'historique et filtre", async () => {
    const before = window.history.length;
    await act(async () => checkbox("t-side-connector-mmcx").click());

    expect(window.location.search).toBe("?connector=mmcx");
    expect(window.history.length).toBe(before + 1);
    expect(results()).toEqual(["component:a"]);
    expect(container.textContent).toContain("Connecteur : MMCX");
  });

  it("un lien partagé rouvre le même état ; les deux panneaux (colonne et mobile) restent synchronisés", async () => {
    await act(async () => window.history.pushState(null, "", "?polarization=rhcp"));
    expect(results()).toEqual(["component:a", "component:c"]);
    expect(checkbox("t-side-polarization-rhcp").checked).toBe(true);
    expect(checkbox("t-dialog-polarization-rhcp").checked).toBe(true);
  });

  it("la recherche remplace l'entrée après le délai, sans perdre une case cochée entre-temps", async () => {
    vi.useFakeTimers();
    const input = checkbox("t-side-search");
    const before = window.history.length;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, "antenne c");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => checkbox("t-side-polarization-rhcp").click());
    await act(async () => vi.advanceTimersByTime(300));

    expect(new URLSearchParams(window.location.search).get("q")).toBe("antenne c");
    expect(new URLSearchParams(window.location.search).get("polarization")).toBe("rhcp");
    expect(window.history.length).toBe(before + 1);
    expect(results()).toEqual(["component:c"]);
  });

  it("retirer une pastille rend le focus à la suivante", async () => {
    await act(async () => window.history.pushState(null, "", "?connector=mmcx,sma&polarization=rhcp"));
    const pills = () => [...container.querySelectorAll<HTMLButtonElement>("button[data-filter-chip]")];
    expect(pills().map((pill) => pill.getAttribute("aria-label"))).toEqual([
      "Retirer le filtre : Connecteur : MMCX",
      "Retirer le filtre : Connecteur : SMA",
      "Retirer le filtre : Polarisation : RHCP",
    ]);
    await act(async () => {
      pills()[0]!.click();
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    expect(window.location.search).toBe("?connector=sma&polarization=rhcp");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Retirer le filtre : Connecteur : SMA");
  });
});
