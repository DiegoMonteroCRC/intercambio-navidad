// =============================================================================
// TARJETA DE REGALO Y FORMULARIO INTUITIVO CON SUBIDA DE FOTOGRAFÍA Y CRC
// Muestra indicador cuando un artículo supera el presupuesto recomendado.
// =============================================================================

import React, { useState } from 'react';
import {
  AlertCircle,
  Edit3,
  ExternalLink,
  ImagePlus,
  RotateCcw,
  Store,
  Tag,
  Trash2,
} from 'lucide-react';
import { GiftItem, GiftPriority } from '../../types/database';
import { formatCRC } from '../../utils/formatters';
import { uploadGiftOrEventPhoto } from '../../services/storageService';

const PRIORITY_BADGES: Record<
  GiftPriority,
  { label: string; classes: string }
> = {
  high: {
    label: 'Prioridad Alta ★',
    classes: 'bg-[#9E1B1E]/90 text-white border-red-400/40 backdrop-blur-md',
  },
  medium: {
    label: 'Prioridad Media',
    classes: 'bg-black/60 text-[#F3D98B] border-[#D4AF37]/50 backdrop-blur-md',
  },
  low: {
    label: 'Prioridad Baja',
    classes: 'bg-black/55 text-slate-200 border-white/25 backdrop-blur-md',
  },
};

interface GiftCardProps {
  gift: GiftItem;
  recommendedBudgetCrc: number;
  canManage?: boolean;
  isTrashView?: boolean;
  ownerDisplayName?: string;
  onEdit?: (gift: GiftItem) => void;
  onDelete?: (gift: GiftItem) => void;
  onRestore?: (gift: GiftItem) => void;
}

export const GiftCard: React.FC<GiftCardProps> = ({
  gift,
  recommendedBudgetCrc,
  canManage = false,
  isTrashView = false,
  ownerDisplayName,
  onEdit,
  onDelete,
  onRestore,
}) => {
  const exceedsBudget =
    recommendedBudgetCrc > 0 &&
    gift.approximate_price_crc > recommendedBudgetCrc;
  const badge = PRIORITY_BADGES[gift.priority];

  return (
    <article className="group rounded-3xl glass-panel hover:border-[#D4AF37]/45 transition-all overflow-hidden flex flex-col">
      {/* Fotografía de referencia o ilustración elegante */}
      <div className="relative h-48 w-full bg-gradient-to-br from-[#0F1F1A] to-[#08110E] overflow-hidden">
        {gift.image_url ? (
          <img
            src={gift.image_url}
            alt={gift.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-4 text-center">
            <span className="text-4xl mb-1" aria-hidden="true">
              🎁
            </span>
            <span className="text-xs font-medium">
              Opción de regalo sin fotografía adjunta
            </span>
          </div>
        )}

        {/* Etiqueta de prioridad */}
        <span
          className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-bold border shadow-sm ${badge.classes}`}
        >
          {badge.label}
        </span>

        {/* Indicador de exceso de presupuesto recomendado */}
        {exceedsBudget && (
          <span
            title={`Supera el presupuesto recomendado de ${formatCRC(
              recommendedBudgetCrc
            )}`}
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md text-[#F3D98B] border border-[#D4AF37]/60 text-[11px] font-bold shadow-sm"
          >
            <AlertCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Supera presupuesto</span>
          </span>
        )}
      </div>

      {/* Cuerpo de la tarjeta */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          {ownerDisplayName && (
            <p className="text-[11px] font-bold text-[#F3D98B] uppercase tracking-wider">
              Lista de {ownerDisplayName}
            </p>
          )}

          <div className="flex items-start justify-between gap-2">
            <h4 className="font-bold text-white text-base leading-snug">
              {gift.name}
            </h4>
          </div>

          {/* Precio en Colones Costarricenses (CRC) */}
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-extrabold text-[#F3D98B]">
              {formatCRC(gift.approximate_price_crc)}
            </span>
            <span className="text-xs text-slate-400 font-medium">aprox.</span>
          </div>

          {gift.store_name && (
            <p className="text-xs text-slate-300 flex items-center gap-1.5 font-medium">
              <Store className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              <span>
                Se consigue en: <strong className="text-white">{gift.store_name}</strong>
              </span>
            </p>
          )}

          {gift.description && (
            <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
              {gift.description}
            </p>
          )}
        </div>

        {/* Enlace externo y botones de acción */}
        <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 flex-wrap">
          {gift.product_url ? (
            <a
              href={gift.product_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#F3D98B] hover:text-white transition-colors"
            >
              <span>Ver enlace de referencia</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <span className="text-[11px] text-slate-500 flex items-center gap-1">
              <Tag className="w-3 h-3" />
              Tienda física / Sin URL
            </span>
          )}

          {canManage && (
            <div className="flex items-center gap-1.5 ml-auto">
              {isTrashView ? (
                <button
                  type="button"
                  onClick={() => onRestore?.(gift)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Recuperar</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onEdit?.(gift)}
                    className="p-2 rounded-xl bg-white/10 hover:bg-[#D4AF37]/25 text-[#F3D98B] border border-white/10 transition-colors cursor-pointer"
                    aria-label={`Editar ${gift.name}`}
                    title="Editar regalo"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete?.(gift)}
                    className="p-2 rounded-xl bg-[#9E1B1E]/25 hover:bg-[#9E1B1E]/50 text-red-300 border border-red-400/20 transition-colors cursor-pointer"
                    aria-label={`Mover ${gift.name} a la papelera`}
                    title="Mover a la papelera"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};

// =============================================================================
// FORMULARIO MODAL PARA AGREGAR O EDITAR REGALOS
// =============================================================================

interface GiftFormModalProps {
  isOpen: boolean;
  eventId: string;
  recommendedBudgetCrc: number;
  initialGift?: GiftItem | null;
  onClose: () => void;
  onSave: (payload: {
    name: string;
    approximate_price_crc: number;
    store_name?: string | null;
    image_url?: string | null;
    image_storage_path?: string | null;
    product_url?: string | null;
    description?: string | null;
    priority: GiftPriority;
  }) => Promise<void>;
}

export const GiftFormModal: React.FC<GiftFormModalProps> = ({
  isOpen,
  eventId,
  recommendedBudgetCrc,
  initialGift,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(initialGift?.name ?? '');
  const [priceStr, setPriceStr] = useState(
    initialGift ? String(initialGift.approximate_price_crc) : ''
  );
  const [storeName, setStoreName] = useState(initialGift?.store_name ?? '');
  const [productUrl, setProductUrl] = useState(initialGift?.product_url ?? '');
  const [imageUrl, setImageUrl] = useState(initialGift?.image_url ?? '');
  const [imageStoragePath, setImageStoragePath] = useState(
    initialGift?.image_storage_path ?? ''
  );
  const [description, setDescription] = useState(
    initialGift?.description ?? ''
  );
  const [priority, setPriority] = useState<GiftPriority>(
    initialGift?.priority ?? 'medium'
  );
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setName(initialGift?.name ?? '');
      setPriceStr(
        initialGift ? String(initialGift.approximate_price_crc) : ''
      );
      setStoreName(initialGift?.store_name ?? '');
      setProductUrl(initialGift?.product_url ?? '');
      setImageUrl(initialGift?.image_url ?? '');
      setImageStoragePath(initialGift?.image_storage_path ?? '');
      setDescription(initialGift?.description ?? '');
      setPriority(initialGift?.priority ?? 'medium');
      setFormError(null);
    }
  }, [initialGift, isOpen]);

  if (!isOpen) return null;

  const numericPrice = Number(priceStr) || 0;
  const isOverBudget =
    recommendedBudgetCrc > 0 && numericPrice > recommendedBudgetCrc;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setIsUploadingImage(true);
    try {
      const uploaded = await uploadGiftOrEventPhoto(file, 'gifts', eventId);
      setImageUrl(uploaded.publicUrl);
      setImageStoragePath(uploaded.storagePath);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Error al validar la fotografía.'
      );
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (name.trim().length < 2) {
      setFormError('Por favor ingresa el nombre del producto.');
      return;
    }

    if (numericPrice <= 0) {
      setFormError(
        'Ingresa un precio aproximado válido en colones costarricenses (₡).'
      );
      return;
    }

    if (productUrl.trim()) {
      try {
        const parsed = new URL(productUrl.trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setFormError('El enlace debe comenzar con https:// o http://');
          return;
        }
      } catch {
        setFormError('La URL del producto no tiene un formato válido.');
        return;
      }
    }

    setIsSaving(true);
    try {
      await onSave({
        name: name.trim(),
        approximate_price_crc: numericPrice,
        store_name: storeName.trim() || null,
        image_url: imageUrl.trim() || null,
        image_storage_path: imageStoragePath || null,
        product_url: productUrl.trim() || null,
        description: description.trim() || null,
        priority,
      });
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'No se pudo guardar el regalo.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-md overflow-y-auto"
    >
      <div className="w-full max-w-xl rounded-2xl sm:rounded-3xl glass-modal text-[#F4F6F5] overflow-hidden my-auto max-h-[calc(100dvh-1.25rem)] flex flex-col">
        <div className="bg-white/5 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-bold text-white truncate">
              {initialGift ? 'Editar opción de regalo' : 'Agregar nuevo deseo a mi lista'}
            </h3>
            <p className="text-[11px] sm:text-xs text-[#F3D98B] truncate">
              Presupuesto recomendado: {formatCRC(recommendedBudgetCrc)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-slate-300 hover:text-white px-2.5 py-1.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            Cerrar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {formError && (
            <div className="p-3.5 rounded-xl bg-[#9E1B1E]/25 border border-red-400/40 text-xs font-semibold text-red-200">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1">
              Nombre del producto *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Prensa francesa térmica, Libro, Perfume, Audífonos..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1">
                Precio aproximado en Colones (₡) *
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="Ej: 18500 o cualquier monto"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#D4AF37]"
              />
              {isOverBudget && (
                <p className="text-[11px] font-semibold text-[#F3D98B] mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Supera el presupuesto sugerido de {formatCRC(recommendedBudgetCrc)}.
                  </span>
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1">
                Nivel de prioridad *
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as GiftPriority)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="high">Alta (¡Me encantaría recibirlo!)</option>
                <option value="medium">Media (Muy buena opción)</option>
                <option value="low">Baja (Idea alternativa)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1">
                Tienda donde se consigue (Opcional)
              </label>
              <input
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Ej: Cemaco, Simán, Unimart, Universal..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1">
                URL del producto (Opcional)
              </label>
              <input
                type="url"
                value={productUrl}
                onChange={(e) => setProductUrl(e.target.value)}
                placeholder="https://www.unimart.com/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          {/* Subida a Supabase Storage o URL de fotografía */}
          <div className="p-4 rounded-2xl bg-white/5 border border-[#D4AF37]/30 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-[#F3D98B]">
                  Fotografía de referencia (Opcional)
                </span>
                <span className="text-[11px] text-slate-400">
                  Sube un archivo JPG, PNG o WEBP (máx. 5 MB) o pega un enlace de imagen.
                </span>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#070D0B] text-xs font-extrabold cursor-pointer transition-colors shrink-0">
                <ImagePlus className="w-4 h-4" />
                <span>{isUploadingImage ? 'Subiendo...' : 'Subir foto'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleFileChange}
                  disabled={isUploadingImage}
                  className="hidden"
                />
              </label>
            </div>

            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="O pega aquí la URL directa de una imagen (https://...)"
              className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#D4AF37]"
            />

            {imageUrl && (
              <div className="flex items-center gap-3 pt-1">
                <img
                  src={imageUrl}
                  alt="Vista previa"
                  className="w-16 h-16 rounded-xl object-cover border border-[#D4AF37]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setImageUrl('');
                    setImageStoragePath('');
                  }}
                  className="text-xs font-semibold text-red-300 hover:underline cursor-pointer"
                >
                  Quitar fotografía
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1">
              Descripción, talla, color o detalles (Opcional)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Especifica talla, color preferido, aroma o cualquier consejo útil para tu amigo secreto..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="pt-3 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || isUploadingImage}
              className="px-6 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#070D0B] text-sm font-extrabold shadow-lg disabled:opacity-50 cursor-pointer"
            >
              {isSaving
                ? 'Guardando...'
                : initialGift
                ? 'Guardar cambios'
                : 'Registrar regalo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
