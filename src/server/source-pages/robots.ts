// robots.txt reading shared by the densification collector
// (experiments/densification-extraction/fetcher.ts) and the review tool's
// "add a source by URL" (fetch-source-page.ts). Only the `User-agent: *`
// group(s) apply to our bot; Allow/Disallow use longest match, ties go to
// Allow.

export type RobotsRules = {
  rules: Array<{ allow: boolean; path: string }>;
  crawlDelayS: number | null;
};

export function parseRobots(text: string): RobotsRules {
  // Only the `User-agent: *` group(s) apply to our bot.
  const rules: RobotsRules["rules"] = [];
  let crawlDelayS: number | null = null;
  let agents: string[] = [];
  let inRules = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*/, "").trim();
    const match = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);

    if (!match) continue;

    const key = match[1]!.toLowerCase();
    const value = match[2]!.trim();

    if (key === "user-agent") {
      if (inRules) {
        agents = [];
        inRules = false;
      }
      agents.push(value.toLowerCase());
      continue;
    }

    inRules = true;

    if (!agents.includes("*")) continue;

    if (key === "disallow" && value) {
      rules.push({ allow: false, path: value });
    } else if (key === "allow" && value) {
      rules.push({ allow: true, path: value });
    } else if (key === "crawl-delay") {
      const delay = Number(value);
      if (Number.isFinite(delay)) crawlDelayS = delay;
    }
  }

  return { rules, crawlDelayS };
}

function robotsPatternMatches(pattern: string, target: string) {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const regex = new RegExp(
    `^${body
      .split("*")
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*")}${anchored ? "$" : ""}`,
  );

  return regex.test(target);
}

export function isAllowedByRobots(rules: RobotsRules, url: string) {
  const { pathname, search } = new URL(url);
  const target = `${pathname}${search}`;
  let best: { allow: boolean; length: number } | null = null;

  for (const rule of rules.rules) {
    if (!robotsPatternMatches(rule.path, target)) continue;

    if (
      !best ||
      rule.path.length > best.length ||
      (rule.path.length === best.length && rule.allow)
    ) {
      best = { allow: rule.allow, length: rule.path.length };
    }
  }

  return best ? best.allow : true;
}
