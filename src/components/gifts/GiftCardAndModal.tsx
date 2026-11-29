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
    classes: 'bg-[#9E1B1E] text-white border-[#9E1B1E]',
  },
  medium: {
    label: 'Prioridad Media',
    classes: 'bg-[#D4AF37]/25 text-[#5E4300] border-[#D4AF37]/60',
  },
  low: {
    label: 'Prioridad Baja',
    classes: 'bg-[#0F2D1E]/10 text-[#0F2D1E] border-[#0F2D1E]/25',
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
    <article className="group rounded-2xl bg-white border border-[#D4AF37]/35 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col">
      {/* Fotografía de referencia o ilustración elegante */}
      <div className="relative h-48 w-full bg-gradient-to-br from-[#F3EDE2] to-[#E7DEC8] overflow-hidden">
        {gift.image_url ? (
          <img
            src={gift.image_url}
            alt={gift.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[#0F2D1E]/50 p-4 text-center">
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
          className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-bold border shadow-xs ${badge.classes}`}
        >
          {badge.label}
        </span>

        {/* Indicador de exceso de presupuesto recomendado */}
        {exceedsBudget && (
          <span
            title={`Supera el presupuesto recomendado de ${formatCRC(
              recommendedBudgetCrc
            )}`}
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#4A3208]/95 text-[#FEF08A] border border-[#D4AF37] text-[11px] font-bold shadow-sm"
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
            <p className="text-xs font-bold text-[#9E1B1E] uppercase tracking-wider">
              Lista de {ownerDisplayName}
            </p>
          )}

          <div className="flex items-start justify-between gap-2">
            <h4 className="font-bold text-[#0F2D1E] text-base leading-snug">
              {gift.name}
            </h4>
          </div>

          {/* Precio en Colones Costarricenses (CRC) */}
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-extrabold text-[#0F2D1E]">
              {formatCRC(gift.approximate_price_crc)}
            </span>
            <span className="text-xs text-gray-500 font-medium">aprox.</span>
          </div>

          {gift.store_name && (
            <p className="text-xs text-[#2E4738] flex items-center gap-1.5 font-medium">
              <Store className="w-3.5 h-3.5 text-[#9E1B1E] shrink-0" />
              <span>Se consigue en: <strong>{gift.store_name}</strong></span>
            </p>
          )}

          {gift.description && (
            <p className="text-xs text-gray-600 leading-relaxed line-clamp-3">
              {gift.description}
            </p>
          )}
        </div>

        {/* Enlace externo y botones de acción */}
        <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2 flex-wrap">
          {gift.product_url ? (
            <a
              href={gift.product_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2D1E] hover:text-[#9E1B1E] transition-colors"
            >
              <span>Ver enlace de referencia</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <span className="text-[11px] text-gray-400 flex items-center gap-1">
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
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0F2D1E] text-white text-xs font-bold hover:bg-[#173D2B] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Recuperar</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onEdit?.(gift)}
                    className="p-2 rounded-xl bg-[#F3EDE2] hover:bg-[#D4AF37]/30 text-[#0F2D1E] transition-colors"
                    aria-label={`Editar ${gift.name}`}
                    title="Editar regalo"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete?.(gift)}
                    className="p-2 rounded-xl bg-[#FEE2E2] hover:bg-[#FECACA] text-[#9E1B1E] transition-colors"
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
    >
      <div className="w-full max-w-xl rounded-3xl bg-[#FBF8F3] border border-[#D4AF37]/45 shadow-2xl overflow-hidden my-8">
        <div className="bg-[#0F2D1E] text-[#FBF8F3] px-6 py-4 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold">
              {initialGift ? 'Editar opción de regalo' : 'Agregar nuevo deseo a mi lista'}
            </h3>
            <p className="text-xs text-[#D4AF37]">
              Presupuesto recomendado del evento: {formatCRC(recommendedBudgetCrc)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-semibold text-white/80 hover:text-white px-2.5 py-1 rounded-lg"
          >
            Cerrar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {formError && (
            <div className="p-3.5 rounded-xl bg-[#FEE2E2] border border-[#9E1B1E]/30 text-xs font-semibold text-[#9E1B1E]">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#0F2D1E] mb-1">
              Nombre del producto *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Prensa francesa térmica, Libro, Perfume, Audífonos..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm focus:outline-none focus:border-[#0F2D1E]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#0F2D1E] mb-1">
                Precio aproximado en Colones (₡) *
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="Ej: 18500 o cualquier monto"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm focus:outline-none focus:border-[#0F2D1E]"
              />
              {isOverBudget && (
                <p className="text-[11px] font-semibold text-[#B45309] mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Supera el presupuesto sugerido de {formatCRC(recommendedBudgetCrc)}.
                  </span>
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#0F2D1E] mb-1">
                Nivel de prioridad *
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as GiftPriority)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm focus:outline-none focus:border-[#0F2D1E]"
              >
                <option value="high">Alta (¡Me encantaría recibirlo!)</option>
                <option value="medium">Media (Muy buena opción)</option>
                <option value="low">Baja (Idea alternativa)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#0F2D1E] mb-1">
                Tienda donde se consigue (Opcional)
              </label>
              <input
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Ej: Cemaco, Simán, Unimart, Universal..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm focus:outline-none focus:border-[#0F2D1E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#0F2D1E] mb-1">
                URL del producto (Opcional)
              </label>
              <input
                type="url"
                value={productUrl}
                onChange={(e) => setProductUrl(e.target.value)}
                placeholder="https://www.unimart.com/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm focus:outline-none focus:border-[#0F2D1E]"
              />
            </div>
          </div>

          {/* Subida a Supabase Storage o URL de fotografía */}
          <div className="p-4 rounded-2xl bg-[#F3EDE2] border border-[#D4AF37]/35 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-[#0F2D1E]">
                  Fotografía de referencia (Opcional)
                </span>
                <span className="text-[11px] text-gray-600">
                  Sube un archivo JPG, PNG o WEBP (máx. 5 MB) o pega un enlace de imagen.
                </span>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F2D1E] text-white text-xs font-bold cursor-pointer hover:bg-[#173D2B] transition-colors shrink-0">
                <ImagePlus className="w-4 h-4 text-[#D4AF37]" />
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
              className="w-full px-3 py-2 rounded-xl bg-white border border-gray-300 text-xs focus:outline-none focus:border-[#0F2D1E]"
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
                  className="text-xs font-semibold text-[#9E1B1E] hover:underline"
                >
                  Quitar fotografía
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#0F2D1E] mb-1">
              Descripción, talla, color o detalles (Opcional)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Especifica talla, color preferido, aroma o cualquier consejo útil para tu amigo secreto..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 text-sm focus:outline-none focus:border-[#0F2D1E]"
            />
          </div>

          <div className="pt-3 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || isUploadingImage}
              className="px-6 py-2.5 rounded-xl bg-[#9E1B1E] hover:bg-[#7F1215] text-white text-sm font-bold shadow-md disabled:opacity-50"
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
