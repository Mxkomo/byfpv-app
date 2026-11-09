"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

const FOCUSABLE_SELECTOR = "a[href], button:not([disabled])";

/**
 * A header drop-down (Resources, Account) built as a disclosure: a button
 * with aria-expanded/aria-controls showing a panel of plain links — site
 * navigation, so no role="menu" (screen readers keep their normal link
 * navigation inside it). Keyboard: Enter/Space toggle, ArrowDown opens and
 * focuses the first item, ArrowUp/ArrowDown move between items, Escape
 * closes and gives focus back to the button; tabbing out or clicking
 * outside closes it too.
 */
export function HeaderDisclosure({
  buttonContent,
  buttonClassName,
  panelClassName,
  children,
}: {
  buttonContent: ReactNode;
  buttonClassName: string;
  panelClassName: string;
  children: ReactNode;
}) {
  const panelId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);
  const focusFirstOnOpenRef = useRef(false);

  // Close on a completed navigation ("adjust state during render", as in
  // site-header-nav.tsx and language-selector.tsx).
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setIsOpen(false);
  }

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const hadFocus = containerRef.current?.contains(document.activeElement) ?? false;
      setIsOpen(false);
      if (hadFocus) buttonRef.current?.focus();
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !focusFirstOnOpenRef.current) return;
    focusFirstOnOpenRef.current = false;
    panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus();
  }, [isOpen]);

  const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const items = [...(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? [])];
    if (items.length === 0) return;
    event.preventDefault();
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next =
      event.key === "ArrowDown"
        ? items[(index + 1) % items.length]
        : items[(index - 1 + items.length) % items.length];
    next?.focus();
  };

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(event) => {
        if (!containerRef.current?.contains(event.relatedTarget as Node | null)) setIsOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !isOpen) {
            event.preventDefault();
            focusFirstOnOpenRef.current = true;
            setIsOpen(true);
          }
        }}
        className={buttonClassName}
      >
        {buttonContent}
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <div
        ref={panelRef}
        id={panelId}
        hidden={!isOpen}
        onKeyDown={moveFocus}
        // Close after a link was followed even when it leads to the current
        // page (no pathname change). Links only: closing on a form button's
        // click would unmount the form before its submit fires (see
        // language-selector.tsx).
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) setIsOpen(false);
        }}
        className={panelClassName}
      >
        {children}
      </div>
    </div>
  );
}
