import type { MDXComponents } from "mdx/types";
import type { ComponentPropsWithoutRef } from "react";
import { Link } from "../../../i18n/navigation";

const LINK_CLASSNAME = "font-semibold text-[var(--byfpv-accent-text)] underline underline-offset-4 hover:no-underline";

/** Internal links are written unprefixed in the MDX (/builder) and localized
 * here by next-intl's Link (/en/builder in English); anything else stays a
 * plain external link. */
function GuideLink({ href = "", children, ...props }: ComponentPropsWithoutRef<"a">) {
  if (href.startsWith("/") && !href.startsWith("//")) {
    return (
      <Link href={href} className={LINK_CLASSNAME}>
        {children}
      </Link>
    );
  }
  return (
    <a {...props} href={href} className={LINK_CLASSNAME} rel="noopener noreferrer">
      {children}
    </a>
  );
}

export const GUIDE_MDX_COMPONENTS: MDXComponents = {
  a: GuideLink,
  h2: (props) => (
    <h2 {...props} className="mt-10 text-2xl font-bold tracking-normal text-[var(--byfpv-text)]" />
  ),
  h3: (props) => (
    <h3 {...props} className="mt-8 text-xl font-bold tracking-normal text-[var(--byfpv-text)]" />
  ),
  p: (props) => <p {...props} className="mt-4 text-base leading-7 text-[var(--byfpv-text)]" />,
  ul: (props) => (
    <ul {...props} className="mt-4 list-disc space-y-2 pl-6 text-base leading-7 text-[var(--byfpv-text)]" />
  ),
  ol: (props) => (
    <ol {...props} className="mt-4 list-decimal space-y-2 pl-6 text-base leading-7 text-[var(--byfpv-text)]" />
  ),
  strong: (props) => <strong {...props} className="font-bold text-[var(--byfpv-text)]" />,
  // A wide table scrolls inside its own box: the page never scrolls sideways
  // on a phone. Its scrollbar takes the theme colours (a classic scrollbar
  // was a white bar on the dark page).
  table: (props) => (
    <div className="mt-6 overflow-x-auto rounded-xl border border-[var(--byfpv-border)] [scrollbar-color:var(--byfpv-muted)_var(--byfpv-surface)] [scrollbar-width:thin]">
      <table {...props} className="w-full min-w-[640px] border-collapse text-left text-sm leading-6" />
    </div>
  ),
  th: (props) => (
    <th
      {...props}
      className="border-b border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-3 py-2 font-semibold text-[var(--byfpv-text)]"
    />
  ),
  td: (props) => (
    <td {...props} className="border-b border-[var(--byfpv-border)] px-3 py-2 align-top text-[var(--byfpv-muted)]" />
  ),
};
