// =============================================================================
// SERVICIO DE ALMACENAMIENTO DE FOTOGRAFÍAS (SUPABASE STORAGE + OPTIMIZADOR)
// Las fotografías se suben al bucket de Supabase Storage (`navidad-media`)
// después de validar formato, magic bytes y tamaño máximo (5 MB).
// =============================================================================

import { getCloudConnectionConfig, getSupabaseClient } from '../lib/supabase';
import {
  optimizeImageForCloudUpload,
  validateImageFileSecurity,
} from '../utils/imageValidator';

export interface UploadedImageResult {
  publicUrl: string;
  storagePath: string;
}

export async function uploadGiftOrEventPhoto(
  file: File,
  folder: 'gifts' | 'events',
  eventId: string
): Promise<UploadedImageResult> {
  const check = await validateImageFileSecurity(file);
  if (!check.valid) {
    throw new Error(check.error || 'El archivo de imagen no es válido.');
  }

  const { blob, dataUrl, mimeType } = await optimizeImageForCloudUpload(file, 1000, 0.84);
  const ext = mimeType === 'image/png' ? 'png' : 'webp';
  const storagePath = `${folder}/${eventId}/${crypto.randomUUID()}.${ext}`;

  const supabase = getSupabaseClient();
  const cfg = getCloudConnectionConfig();

  if (supabase && cfg.isConfigured) {
    const { error } = await supabase.storage
      .from(cfg.storageBucket)
      .upload(storagePath, blob, {
        contentType: mimeType,
        upsert: false,
      });

    if (!error) {
      const { data } = supabase.storage
        .from(cfg.storageBucket)
        .getPublicUrl(storagePath);
      return {
        publicUrl: data.publicUrl,
        storagePath,
      };
    }
  }

  return {
    publicUrl: dataUrl,
    storagePath,
  };
}
