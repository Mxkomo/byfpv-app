/**
 * Rate limiter en mémoire (fenêtre glissante), sans dépendance externe.
 * Suffisant pour une seule instance de serveur, mais ne persiste pas entre
 * les invocations serverless et n'est pas partagé entre plusieurs instances :
 * à remplacer par un backend partagé (ex. Redis/Upstash) si ByFPV tourne un
 * jour sur plusieurs instances actives simultanément.
 */
export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfterMs: number };

export type InMemoryRateLimiter = {
  consume: (key: string, now?: number) => RateLimitResult;
};

// Purge périodique des clés inactives pour éviter une croissance mémoire non
// bornée avec le nombre d'IP/utilisateurs distincts vus au fil du temps.
const CLEANUP_INTERVAL_CONSUMPTIONS = 1000;

export function createInMemoryRateLimiter({
  windowMs,
  maxRequests,
}: {
  windowMs: number;
  maxRequests: number;
}): InMemoryRateLimiter {
  const hitsByKey = new Map<string, number[]>();
  let consumptionsSinceCleanup = 0;

  function cleanupStaleKeys(now: number) {
    for (const [key, timestamps] of hitsByKey) {
      const activeTimestamps = timestamps.filter((t) => t > now - windowMs);

      if (activeTimestamps.length === 0) {
        hitsByKey.delete(key);
      } else if (activeTimestamps.length !== timestamps.length) {
        hitsByKey.set(key, activeTimestamps);
      }
    }
  }

  return {
    consume(key: string, now: number = Date.now()): RateLimitResult {
      consumptionsSinceCleanup += 1;
      if (consumptionsSinceCleanup >= CLEANUP_INTERVAL_CONSUMPTIONS) {
        consumptionsSinceCleanup = 0;
        cleanupStaleKeys(now);
      }

      const windowStart = now - windowMs;
      const activeTimestamps = (hitsByKey.get(key) ?? []).filter(
        (t) => t > windowStart,
      );

      if (activeTimestamps.length >= maxRequests) {
        hitsByKey.set(key, activeTimestamps);
        return {
          allowed: false,
          retryAfterMs: activeTimestamps[0] + windowMs - now,
        };
      }

      activeTimestamps.push(now);
      hitsByKey.set(key, activeTimestamps);
      return { allowed: true };
    },
  };
}
