// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import messagesEn from "../../../../../messages/en.json";
import messagesFr from "../../../../../messages/fr.json";
import {
  CommunityPostPhotoGallery,
  type CommunityPostPhotoGalleryLabels,
} from "./community-post-photo-gallery";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const labels: CommunityPostPhotoGalleryLabels = messagesFr.Community.post.photoViewer;

const photos = [
  { id: "p1", photoUrl: "https://example.test/1.webp" },
  { id: "p2", photoUrl: "https://example.test/2.webp" },
  { id: "p3", photoUrl: "https://example.test/3.webp" },
];

let container: HTMLDivElement;
let root: Root;

function render(galleryPhotos = photos) {
  act(() => {
    root.render(<CommunityPostPhotoGallery photos={galleryPhotos} labels={labels} />);
  });
}

function dialog() {
  return document.body.querySelector<HTMLElement>('[role="dialog"]');
}

function shownPhotoUrl() {
  return dialog()?.querySelector("img")?.getAttribute("src");
}

function counterText() {
  return dialog()?.querySelector("p")?.textContent;
}

function thumbnails() {
  return [...container.querySelectorAll<HTMLButtonElement>("button")];
}

function button(label: string) {
  const element = document.body.querySelector<HTMLButtonElement>(
    `button[aria-label="${label}"]`,
  );
  if (!element) throw new Error(`no button "${label}"`);
  return element;
}

function click(element: Element) {
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function pressKey(key: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });
}

function swipe(fromX: number, toX: number, fromY = 300, toY = 300) {
  const target = dialog() as HTMLElement;
  const touch = (x: number, y: number) =>
    ({ identifier: 0, target, clientX: x, clientY: y }) as unknown as Touch;

  act(() => {
    target.dispatchEvent(
      new TouchEvent("touchstart", { bubbles: true, touches: [touch(fromX, fromY)] }),
    );
  });
  act(() => {
    target.dispatchEvent(
      new TouchEvent("touchend", {
        bubbles: true,
        touches: [],
        changedTouches: [touch(toX, toY)],
      }),
    );
  });
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.style.overflow = "";
});

describe("CommunityPostPhotoGallery", () => {
  it("affiche une miniature cliquable par photo, sans visionneuse ouverte", () => {
    render();

    expect(thumbnails().map((thumbnail) => thumbnail.getAttribute("aria-label"))).toEqual([
      "Agrandir la photo 1 sur 3",
      "Agrandir la photo 2 sur 3",
      "Agrandir la photo 3 sur 3",
    ]);
    expect(dialog()).toBeNull();
  });

  it("ouvre la photo cliquée en plein écran et bloque le défilement de la page", () => {
    render();
    click(thumbnails()[1]);

    expect(dialog()?.getAttribute("aria-modal")).toBe("true");
    expect(dialog()?.getAttribute("aria-label")).toBe("Photos du post");
    expect(shownPhotoUrl()).toBe(photos[1].photoUrl);
    expect(counterText()).toBe("2 / 3");
    expect(document.body.style.overflow).toBe("hidden");
    expect(document.activeElement).toBe(button("Fermer"));
  });

  it("navigue avec les boutons précédent/suivant, en boucle", () => {
    render();
    click(thumbnails()[2]);

    click(button("Photo suivante"));
    expect(shownPhotoUrl()).toBe(photos[0].photoUrl);

    click(button("Photo précédente"));
    expect(shownPhotoUrl()).toBe(photos[2].photoUrl);
    expect(dialog()).not.toBeNull();
  });

  it("navigue avec les flèches du clavier", () => {
    render();
    click(thumbnails()[0]);

    pressKey("ArrowRight");
    expect(counterText()).toBe("2 / 3");

    pressKey("ArrowLeft");
    pressKey("ArrowLeft");
    expect(counterText()).toBe("3 / 3");
  });

  it("navigue par balayage horizontal, ignore un geste court ou vertical", () => {
    render();
    click(thumbnails()[0]);

    swipe(300, 150);
    expect(shownPhotoUrl()).toBe(photos[1].photoUrl);

    swipe(150, 300);
    expect(shownPhotoUrl()).toBe(photos[0].photoUrl);

    swipe(300, 270);
    swipe(300, 200, 100, 400);
    expect(shownPhotoUrl()).toBe(photos[0].photoUrl);
  });

  it("se ferme par Échap et rend le focus à la miniature de la dernière photo vue", () => {
    render();
    click(thumbnails()[0]);
    pressKey("ArrowRight");
    pressKey("Escape");

    expect(dialog()).toBeNull();
    expect(document.body.style.overflow).toBe("");
    expect(document.activeElement).toBe(thumbnails()[1]);
  });

  it("se ferme par un clic hors de la photo, pas par un clic sur la photo", () => {
    render();
    click(thumbnails()[0]);

    click(dialog()?.querySelector("img") as HTMLImageElement);
    expect(dialog()).not.toBeNull();

    click(dialog() as HTMLElement);
    expect(dialog()).toBeNull();
  });

  it("se ferme par le bouton Fermer", () => {
    render();
    click(thumbnails()[0]);
    click(button("Fermer"));

    expect(dialog()).toBeNull();
  });

  it("n'affiche ni flèches ni compteur pour une seule photo", () => {
    render(photos.slice(0, 1));
    click(thumbnails()[0]);

    expect(document.body.querySelector('button[aria-label="Photo suivante"]')).toBeNull();
    expect(counterText()).toBeUndefined();
    pressKey("ArrowRight");
    expect(shownPhotoUrl()).toBe(photos[0].photoUrl);
  });

  it("a les mêmes libellés en anglais", () => {
    expect(Object.keys(messagesEn.Community.post.photoViewer)).toEqual(
      Object.keys(messagesFr.Community.post.photoViewer),
    );
    expect(messagesEn.Community.post.photoViewer.openPhoto).toBe(
      "Enlarge photo {index} of {count}",
    );
  });
});
