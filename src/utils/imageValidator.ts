// =============================================================================
// VALIDACIÓN Y PROCESAMIENTO SEGURO DE FOTOGRAFÍAS (SUPABASE STORAGE)
// Valida formato MIME, firma mágica (magic bytes), dimensiones y tamaño máximo.
// =============================================================================

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Verifica los primeros bytes reales del archivo (Magic Bytes) para evitar que
 * un archivo ejecutable o script renombrado a `.jpg` sea subido.
 */
export async function validateImageFileSecurity(file: File): Promise<ImageValidationResult> {
  if (!file) {
    return { valid: false, error: 'No se seleccionó ningún archivo.' };
  }

  if (file.size === 0) {
    return { valid: false, error: 'El archivo seleccionado está vacío.' };
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `La fotografía pesa ${sizeMb} MB y supera el límite permitido de 5 MB.`,
    };
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: 'Formato no permitido. Utiliza únicamente fotografías JPG, PNG, WEBP o GIF.',
    };
  }

  // Inspeccionar los primeros 12 bytes del archivo
  const headerSlice = file.slice(0, 12);
  const buffer = await headerSlice.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;
  const isGif =
    bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38;
  const isWebp =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  if (!isJpeg && !isPng && !isGif && !isWebp) {
    return {
      valid: false,
      error:
        'El contenido binario del archivo no corresponde a una imagen válida (JPG, PNG, WEBP o GIF).',
    };
  }

  return { valid: true };
}

/**
 * Optimiza y redimensiona una imagen en cliente mediante Canvas para almacenamiento ágil en la nube.
 */
export async function optimizeImageForCloudUpload(
  file: File,
  maxDimension = 1000,
  quality = 0.84
): Promise<{ blob: Blob; dataUrl: string; mimeType: string }> {
  const validation = await validateImageFileSecurity(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('La fotografía está dañada o no pudo decodificarse.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo inicializar el procesador gráfico de imagen.'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = file.type === 'image/png' ? 'image/png' : 'image/webp';
        const dataUrl = canvas.toDataURL(outputMime, quality);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Error al comprimir la imagen.'));
              return;
            }
            resolve({ blob, dataUrl, mimeType: outputMime });
          },
          outputMime,
          quality
        );
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
