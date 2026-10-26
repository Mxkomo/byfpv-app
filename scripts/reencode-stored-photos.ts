// Re-traitement des photos déjà stockées (buckets build-photos et
// community-photos) : depuis 2026-09-24 les uploads sont ré-encodés côté
// serveur (src/server/images/reencode-user-photo.ts), mais les photos
// envoyées avant peuvent encore contenir des métadonnées EXIF — dont la
// position GPS de la prise de vue.
//
// Par défaut, LISTE seulement (lecture seule) : chaque photo, son format,
// et si elle contient des données GPS ou d'autres métadonnées.
//
//   npm run photos:reencode-stored
//
// Puis, après relecture de la liste, ré-encode EN PLACE (même chemin, même
// format : les URL enregistrées en base restent valides) chaque photo qui
// contient des métadonnées, en appliquant l'orientation EXIF puis en
// supprimant toutes les métadonnées :
//
//   npm run photos:reencode-stored -- --execute --confirm-write REENCODE-STORED-PHOTOS
//
// Variables d'environnement :
//   DATABASE_URL                 lecture de storage.objects (liste des fichiers)
//   NEXT_PUBLIC_SUPABASE_URL     téléchargement (URL publiques) et ré-upload
//   SUPABASE_SECRET_KEY          --execute uniquement (écriture Storage)
// Base distante (cloud) : ajouter --allow-remote.

import postgres from "postgres";
import sharp from "../src/server/images/guarded-sharp";
import { detectAcceptedImageFormat } from "../src/server/images/image-signature";
import { createClient } from "@supabase/supabase-js";
import { countExifGpsTags } from "../src/server/images/exif-gps";

const BUCKETS = ["build-photos", "community-photos"] as const;
const REQUIRED_CONFIRMATION = "REENCODE-STORED-PHOTOS";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

type StoredPhoto = { bucket: string; name: string; mimetype: string | null };

type Inspection =
  | {
      photo: StoredPhoto;
      ok: true;
      format: string;
      bytes: number;
      gpsTags: number;
      hasOtherMetadata: boolean;
      data: Buffer;
    }
  | { photo: StoredPhoto; ok: false; error: string };

function parseCliArgs(argv: readonly string[]) {
  const execute = argv.includes("--execute");
  const allowRemote = argv.includes("--allow-remote");

  if (execute) {
    const confirmIndex = argv.indexOf("--confirm-write");
    if (argv[confirmIndex + 1] !== REQUIRED_CONFIRMATION || confirmIndex < 0) {
      throw new Error(`--execute exige --confirm-write ${REQUIRED_CONFIRMATION}.`);
    }
  }

  return { execute, allowRemote };
}

function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Variable d'environnement manquante : ${name}.`);
  return value;
}

function publicUrl(supabaseUrl: string, photo: StoredPhoto) {
  const path = photo.name.split("/").map(encodeURIComponent).join("/");
  return `${supabaseUrl}/storage/v1/object/public/${photo.bucket}/${path}`;
}

async function inspect(supabaseUrl: string, photo: StoredPhoto): Promise<Inspection> {
  try {
    const response = await fetch(publicUrl(supabaseUrl, photo));
    if (!response.ok) {
      return { photo, ok: false, error: `HTTP ${response.status}` };
    }

    const data = Buffer.from(await response.arrayBuffer());
    // Bytes first, like an upload: sharp decodes SVG buffers (for next/og),
    // so a stored file that isn't JPEG/PNG/WebP never reaches it.
    if (!detectAcceptedImageFormat(data)) {
      return { photo, ok: false, error: "format non accepté (ni JPEG, ni PNG, ni WebP)" };
    }
    const metadata = await sharp(data).metadata();

    return {
      photo,
      ok: true,
      format: metadata.format ?? "inconnu",
      bytes: data.length,
      gpsTags: countExifGpsTags(metadata.exif),
      hasOtherMetadata: Boolean(
        metadata.exif || metadata.xmp || metadata.iptc || metadata.comments?.length,
      ),
      data,
    };
  } catch (error) {
    return {
      photo,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

// Même format que l'original : le chemin (et donc l'URL en base) ne change pas.
async function reencodeInPlace(data: Buffer, format: string) {
  const pipeline = sharp(data).rotate();

  switch (format) {
    case "jpeg":
      return { buffer: await pipeline.jpeg({ quality: 90, mozjpeg: true }).toBuffer(), contentType: "image/jpeg" };
    case "png":
      return { buffer: await pipeline.png().toBuffer(), contentType: "image/png" };
    case "webp":
      return { buffer: await pipeline.webp({ quality: 90 }).toBuffer(), contentType: "image/webp" };
    default:
      return null;
  }
}

async function main() {
  const { execute, allowRemote } = parseCliArgs(process.argv.slice(2));
  const databaseUrl = requireEnv("DATABASE_URL");
  const supabaseUrl = requireEnv("NEXT_PUBLIC_SUPABASE_URL").replace(/\/$/, "");

  if (!LOCAL_HOSTS.has(new URL(databaseUrl).hostname) && !allowRemote) {
    throw new Error("DATABASE_URL pointe vers une base distante : ajouter --allow-remote.");
  }

  const sql = postgres(databaseUrl, { max: 1 });
  let photos: StoredPhoto[];

  try {
    photos = (await sql`
      select bucket_id as bucket, name, metadata ->> 'mimetype' as mimetype
      from storage.objects
      where bucket_id in ${sql(BUCKETS)}
      order by bucket_id, name
    `) as unknown as StoredPhoto[];
  } finally {
    await sql.end();
  }

  console.log(`Photos stockées : ${photos.length}\n`);

  const inspections: Inspection[] = [];
  for (const photo of photos) {
    inspections.push(await inspect(supabaseUrl, photo));
  }

  const withGps = inspections.filter((item) => item.ok && item.gpsTags > 0);
  const withMetadata = inspections.filter((item) => item.ok && item.hasOtherMetadata);
  const failed = inspections.filter((item) => !item.ok);

  console.log("=== Photos contenant des données GPS ===");
  for (const item of withGps) {
    if (!item.ok) continue;
    console.log(`${item.photo.bucket}/${item.photo.name}  (${item.format}, ${item.gpsTags} balises GPS)`);
  }
  if (withGps.length === 0) console.log("(aucune)");

  console.log("\n=== Autres métadonnées (EXIF/XMP/IPTC sans GPS) ===");
  for (const item of withMetadata) {
    if (!item.ok || item.gpsTags > 0) continue;
    console.log(`${item.photo.bucket}/${item.photo.name}  (${item.format})`);
  }

  if (failed.length > 0) {
    console.log("\n=== Illisibles ===");
    for (const item of failed) {
      if (item.ok) continue;
      console.log(`${item.photo.bucket}/${item.photo.name}  : ${item.error}`);
    }
  }

  console.log(
    `\nRésumé : ${withGps.length} avec GPS, ${withMetadata.length} avec métadonnées (GPS compris), ${failed.length} illisibles, ${photos.length} au total.`,
  );

  if (!execute) {
    if (withMetadata.length > 0) {
      console.log(
        `\nAucune modification (lecture seule). Pour ré-encoder ces ${withMetadata.length} photos en place :\n` +
          `  npm run photos:reencode-stored -- --execute --confirm-write ${REQUIRED_CONFIRMATION}` +
          (allowRemote ? " --allow-remote" : ""),
      );
    }
    return;
  }

  const storage = createClient(supabaseUrl, requireEnv("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage;
  let rewritten = 0;

  for (const item of withMetadata) {
    if (!item.ok) continue;
    const reencoded = await reencodeInPlace(item.data, item.format);

    if (!reencoded) {
      console.error(`[${item.photo.bucket}/${item.photo.name}] format ${item.format} non géré, ignorée.`);
      continue;
    }

    const { error } = await storage
      .from(item.photo.bucket)
      .upload(item.photo.name, reencoded.buffer, {
        contentType: reencoded.contentType,
        upsert: true,
      });

    if (error) {
      console.error(`[${item.photo.bucket}/${item.photo.name}] ERREUR : ${error.message}`);
      continue;
    }

    const check = await sharp(reencoded.buffer).metadata();
    console.log(
      `[${item.photo.bucket}/${item.photo.name}] ré-encodée (${(item.bytes / 1024).toFixed(0)} Ko -> ${(reencoded.buffer.length / 1024).toFixed(0)} Ko, GPS restant : ${countExifGpsTags(check.exif)})`,
    );
    rewritten += 1;
  }

  console.log(`\nPhotos ré-encodées : ${rewritten}/${withMetadata.length}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
