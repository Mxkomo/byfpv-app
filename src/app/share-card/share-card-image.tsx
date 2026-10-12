import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "@/server/images/guarded-sharp";
import { detectAcceptedImageFormat } from "@/server/images/image-signature";

// Carte de partage (Open Graph / Twitter) : ce que Discord, Reddit,
// WhatsApp… affichent quand on colle un lien de post, de build partagé ou
// de fiche produit. Taille recommandée par tous ces services.
export const SHARE_CARD_SIZE = { width: 1200, height: 630 };
export const SHARE_CARD_CONTENT_TYPE = "image/png";

const IMAGE_BOX_SIZE = 520;
const CARD_PADDING = 55;
const CARD_GAP = 50;
const IMAGE_FETCH_TIMEOUT_MS = 5000;
const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
const LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost"]);

/**
 * Télécharge une image (photo de post, de build, image catalogue) et la
 * convertit en JPEG data: URL : le moteur de rendu d'ImageResponse ne lit
 * ni le WebP (format des photos ré-encodées) ni certains formats servis par
 * les CDN vendeurs. Renvoie null en cas d'échec : la carte est alors
 * rendue sans image plutôt que de ne pas être rendue du tout.
 */
export async function loadShareImageDataUrl(
  url: string | null | undefined,
): Promise<string | null> {
  if (!url) return null;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  // HTTPS uniquement, sauf Supabase local en développement.
  if (
    parsed.protocol !== "https:" &&
    !(parsed.protocol === "http:" && LOCAL_HOSTNAMES.has(parsed.hostname))
  ) {
    return null;
  }

  try {
    const response = await fetch(parsed, {
      signal: AbortSignal.timeout(IMAGE_FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return null;

    const data = Buffer.from(await response.arrayBuffer());
    if (data.length === 0 || data.length > IMAGE_MAX_BYTES) return null;
    // Only the formats the site stores and the catalog uses are decoded
    // (JPEG, PNG, WebP), whatever the remote server declares: an SVG, GIF,
    // AVIF… from a vendor CDN leaves the card without an image.
    if (!detectAcceptedImageFormat(data)) return null;

    const jpeg = await sharp(data, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize({
        width: IMAGE_BOX_SIZE,
        height: IMAGE_BOX_SIZE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85 })
      .toBuffer();

    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

async function loadLogoDataUrl() {
  const logo = await readFile(join(process.cwd(), "src/app/logos/ByFPV_logo_white2.png"));
  return `data:image/png;base64,${logo.toString("base64")}`;
}

function truncate(text: string, maxLength: number) {
  const trimmed = text.trim();
  return trimmed.length <= maxLength
    ? trimmed
    : `${trimmed.slice(0, maxLength - 1).trimEnd()}…`;
}

export async function renderShareCard({
  title,
  subtitle,
  imageUrl,
}: {
  title: string;
  subtitle: string | null;
  imageUrl: string | null | undefined;
}) {
  const [imageDataUrl, logoDataUrl] = await Promise.all([
    loadShareImageDataUrl(imageUrl),
    loadLogoDataUrl(),
  ]);
  // Largeur explicite : sans elle, Satori ne fait pas passer le texte à la
  // ligne et coupe les titres longs au bord de la carte.
  const textColumnWidth =
    SHARE_CARD_SIZE.width -
    2 * CARD_PADDING -
    (imageDataUrl ? IMAGE_BOX_SIZE + CARD_GAP : 0);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          background: "#141414",
          padding: CARD_PADDING,
          gap: CARD_GAP,
          color: "#ffffff",
        }}
      >
        {imageDataUrl ? (
          <div
            style={{
              width: IMAGE_BOX_SIZE,
              height: IMAGE_BOX_SIZE,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#ffffff",
              borderRadius: 24,
              overflow: "hidden",
              flexShrink: 0,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- rendu Satori, pas du DOM */}
            <img
              src={imageDataUrl}
              alt=""
              style={{ maxWidth: IMAGE_BOX_SIZE, maxHeight: IMAGE_BOX_SIZE, objectFit: "contain" }}
            />
          </div>
        ) : null}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            height: "100%",
            width: textColumnWidth,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div
              style={{
                fontSize: imageDataUrl ? 58 : 72,
                fontWeight: 700,
                lineHeight: 1.1,
                display: "flex",
                flexWrap: "wrap",
              }}
            >
              {truncate(title, imageDataUrl ? 70 : 90)}
            </div>
            {subtitle ? (
              <div style={{ fontSize: 34, color: "#f28c4e", display: "flex", flexWrap: "wrap" }}>
                {truncate(subtitle, 60)}
              </div>
            ) : null}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- rendu Satori, pas du DOM */}
            <img src={logoDataUrl} width={88} height={88} alt="" />
            <div style={{ fontSize: 34, color: "#b8b8b8", display: "flex" }}>byfpv.app</div>
          </div>
        </div>
      </div>
    ),
    { ...SHARE_CARD_SIZE },
  );
}
