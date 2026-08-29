import { headers } from "next/headers";

/**
 * `x-forwarded-for` peut contenir une liste "client, proxy1, proxy2" : le
 * premier élément est l'IP d'origine telle que vue par le proxy le plus
 * proche du client (Vercel écrit cet en-tête lui-même, donc fiable en prod).
 */
export async function getRequestIp(): Promise<string> {
  const headerList = await headers();
  const forwardedFor = headerList.get("x-forwarded-for");
  const firstIp = forwardedFor?.split(",")[0]?.trim();

  return firstIp && firstIp.length > 0 ? firstIp : "unknown";
}
