// @vitest-environment happy-dom
/* eslint-disable @next/next/no-html-link-for-pages -- plain anchors are the disclosure's test content, no routing involved */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeaderDisclosure } from "./header-disclosure";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

let container: HTMLDivElement;
let root: Root;

beforeEach(async () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root.render(
      <div>
        <HeaderDisclosure buttonContent="Ressources" buttonClassName="" panelClassName="">
          <a href="/guides">Guides</a>
          <a href="/builds">Builds de référence</a>
        </HeaderDisclosure>
        <a href="/elsewhere">Ailleurs</a>
      </div>,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const button = () => container.querySelector("button")!;
const panel = () => document.getElementById(button().getAttribute("aria-controls")!)!;
const press = (target: Element, key: string) =>
  act(async () => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });

describe("HeaderDisclosure", () => {
  it("bouton relié à son panneau, fermé par défaut, sans role=menu", () => {
    expect(button().getAttribute("aria-expanded")).toBe("false");
    expect(panel().hidden).toBe(true);
    expect(container.querySelector("[role=menu], [role=menuitem]")).toBeNull();
  });

  it("clic : ouvre ; Échap : ferme et rend le focus au bouton", async () => {
    await act(async () => button().click());
    expect(button().getAttribute("aria-expanded")).toBe("true");
    expect(panel().hidden).toBe(false);
    const firstLink = panel().querySelector("a")!;
    firstLink.focus();
    await press(firstLink, "Escape");
    expect(button().getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button());
  });

  it("flèche bas sur le bouton : ouvre et focalise le premier lien, puis les flèches circulent", async () => {
    button().focus();
    await press(button(), "ArrowDown");
    const links = [...panel().querySelectorAll("a")];
    expect(button().getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(links[0]);
    await press(links[0]!, "ArrowDown");
    expect(document.activeElement).toBe(links[1]);
    await press(links[1]!, "ArrowDown");
    expect(document.activeElement).toBe(links[0]);
    await press(links[0]!, "ArrowUp");
    expect(document.activeElement).toBe(links[1]);
  });

  it("un clic ailleurs ou le focus qui sort du menu le ferme", async () => {
    await act(async () => button().click());
    await act(async () => {
      document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    });
    expect(button().getAttribute("aria-expanded")).toBe("false");

    await act(async () => button().click());
    await act(async () => panel().querySelector("a")!.focus());
    const outside = container.querySelector<HTMLAnchorElement>('a[href="/elsewhere"]')!;
    await act(async () => outside.focus());
    expect(button().getAttribute("aria-expanded")).toBe("false");
  });
});
