// Decodes a downloaded page with the charset it declares (Content-Type
// header, else <meta charset> / http-equiv in the first bytes), UTF-8 when it
// declares none. A Latin-1 page decoded as UTF-8 turns "5.5 à 6.1 GHz" into
// "5.5 � 6.1 GHz" (studiosport.fr, lot antennes MMCX, 2026-10-06).

function declaredCharset(contentType: string | null, head: string) {
  const fromHeader = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType ?? "")?.[1];
  const fromMeta = /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(head)?.[1];
  return (fromHeader ?? fromMeta ?? "utf-8").toLowerCase();
}

export function decodeBody(bytes: Uint8Array, contentType: string | null): string {
  // The first 2 KB, read as Latin-1, are enough to find an ASCII <meta>.
  const charset = declaredCharset(contentType, new TextDecoder("latin1").decode(bytes.subarray(0, 2048)));
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}
