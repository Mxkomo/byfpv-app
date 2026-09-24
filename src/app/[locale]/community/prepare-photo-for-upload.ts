// Réduit une photo dans le navigateur avant de l'envoyer à une Server
// Action : le corps d'une Server Action est limité à 1 Mo (valeur par
// défaut de Next) et Vercel refuse de toute façon toute requête de plus de
// 4,5 Mo, alors qu'une photo de téléphone pèse couramment 3 à 8 Mo. Le
// serveur ré-encode ensuite l'image (reencodeUserPhoto) : ce n'est qu'une
// réduction de taille de transfert, pas une validation.

// Même plafond que le ré-encodage serveur : au-delà, les pixels seraient
// de toute façon perdus.
export const UPLOAD_MAX_DIMENSION_PX = 2048;
// Marge sous la limite de 1 Mo pour l'enveloppe multipart de la requête.
export const UPLOAD_TARGET_MAX_BYTES = 900 * 1024;

const QUALITY_STEPS = [0.85, 0.75, 0.65, 0.55];
// Si la qualité seule ne suffit pas (image très détaillée ou bruitée), on
// réduit aussi les dimensions.
const DIMENSION_STEPS = [UPLOAD_MAX_DIMENSION_PX, 1600, 1280, 1024];

export function computeUploadDimensions(
  width: number,
  height: number,
  maxDimension: number = UPLOAD_MAX_DIMENSION_PX,
) {
  const scale = Math.min(1, maxDimension / Math.max(width, height));

  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });
}

/**
 * Renvoie le fichier tel quel s'il est déjà assez petit ; sinon une version
 * redimensionnée (orientation EXIF appliquée) en WebP — ou en JPEG si le
 * navigateur ne sait pas encoder le WebP. En cas d'échec (format que le
 * navigateur ne sait pas décoder…), renvoie le fichier d'origine : le
 * serveur donnera alors le message d'erreur adapté.
 */
export async function preparePhotoForUpload(file: File): Promise<File> {
  if (file.size <= UPLOAD_TARGET_MAX_BYTES) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    if (!context) {
      bitmap.close();
      return file;
    }

    let smallest: Blob | null = null;

    search: for (const maxDimension of DIMENSION_STEPS) {
      const { width, height } = computeUploadDimensions(
        bitmap.width,
        bitmap.height,
        maxDimension,
      );
      canvas.width = width;
      canvas.height = height;
      context.drawImage(bitmap, 0, 0, width, height);

      for (const quality of QUALITY_STEPS) {
        let blob = await canvasToBlob(canvas, "image/webp", quality);

        // Navigateur sans encodeur WebP : toBlob retombe sur du PNG.
        if (!blob || blob.type !== "image/webp") {
          blob = await canvasToBlob(canvas, "image/jpeg", quality);
        }

        if (!blob) break search;
        if (!smallest || blob.size < smallest.size) smallest = blob;
        if (blob.size <= UPLOAD_TARGET_MAX_BYTES) break search;
      }
    }

    bitmap.close();

    if (!smallest) {
      return file;
    }

    const extension = smallest.type === "image/webp" ? "webp" : "jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";

    return new File([smallest], `${baseName}.${extension}`, {
      type: smallest.type,
    });
  } catch {
    return file;
  }
}
