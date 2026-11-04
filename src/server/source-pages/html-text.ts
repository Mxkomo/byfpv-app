// Minimal HTML → text conversion. Table rows become "cell: cell" lines and
// block elements become line breaks, so that a spec-table row stays one
// quotable line ("Connector: MMCX").

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  deg: "°",
  times: "×",
  plusmn: "±",
  mdash: "—",
  ndash: "–",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  hellip: "…",
  middot: "·",
  micro: "µ",
  ohm: "Ω",
  Omega: "Ω",
  euro: "€",
  laquo: "«",
  raquo: "»",
  frac12: "½",
  sup2: "²",
  sup3: "³",
  szlig: "ß",
  oelig: "œ",
  OElig: "Œ",
  aelig: "æ",
  AElig: "Æ",
  oslash: "ø",
  Oslash: "Ø",
  aring: "å",
  Aring: "Å",
};

// Accented Latin letters (French, German, Spanish… retailer pages write
// "h&eacute;lices", "f&uuml;r"): &<letter><accent>; for every letter the
// accent exists on, lower and upper case.
const ACCENTS: Record<string, string> = { grave: "\u0300", acute: "\u0301", circ: "\u0302", tilde: "\u0303", uml: "\u0308", cedil: "\u0327" };
for (const [name, mark] of Object.entries(ACCENTS)) {
  for (const letter of "aeiouycnAEIOUYCN") {
    const composed = `${letter}${mark}`.normalize("NFC");
    if (composed.length === 1) ENTITIES[`${letter}${name}`] = composed;
  }
}

export function decodeEntities(value: string) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      return String.fromCodePoint(parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith("#")) {
      return String.fromCodePoint(Number(entity.slice(1)));
    }
    return ENTITIES[entity] ?? match;
  });
}

const BLOCK_TAGS =
  "p|div|br|li|ul|ol|h[1-6]|section|article|header|footer|tbody|thead|table|dt|dd|blockquote|pre|hr";

export function htmlToText(html: string) {
  return decodeEntities(
    html
      // A raw newline in the HTML source is whitespace, as in a browser: only
      // block tags make lines ("<span>Bande Passante</span>\n<span>5.5 à 6.1
      // GHz</span>" is one line of a spec list).
      .replace(/\s+/g, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<\/t[dh]>\s*<t[dh]\b[^>]*>/gi, ": ")
      .replace(/<\/?tr\b[^>]*>/gi, "\n")
      .replace(new RegExp(`<\\/?(?:${BLOCK_TAGS})\\b[^>]*>`, "gi"), "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t ]+/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

// Main content of a manufacturer page: prefer <main>, else <body>, and drop
// nav/header/footer/aside which carry menus and "related products".
export function mainContentHtml(html: string) {
  const main = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html)?.[1];
  const body = main ?? /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(html)?.[1] ?? html;

  return body.replace(/<(nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, " ");
}
