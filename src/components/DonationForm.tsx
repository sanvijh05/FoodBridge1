import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, ImagePlus, Trash2, Wand2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import {
  FOOD_CATEGORIES,
  getDefaultCategoryImage,
  QUANTITY_UNITS,
  type AiDonationDraft,
  type DonationItem,
  type FoodCategory,
  type QuantityUnit,
} from '../shared/types.ts';
import { toDateTimeLocal } from '../utils/format.ts';
import FoodImage from './FoodImage.tsx';

export interface DonationFormValues {
  foodName: string;
  category: FoodCategory;
  quantityServings: string;
  quantityUnit: QuantityUnit;
  description: string;
  dietaryTags: string;
  storageNotes: string;
  preparedAt: string;
  collectionDeadline: string;
  pickupLocation: string;
  contactInfo: string;
  imageUrl: string;
}

interface DonationFormProps {
  initialDonation?: DonationItem | null;
  defaultLocation?: string;
  defaultContact?: string;
  submitLabel: string;
  submitting: boolean;
  onSubmit: (values: DonationFormValues) => Promise<void>;
  onCancel?: () => void;
}

export default function DonationForm({
  initialDonation,
  defaultLocation = '',
  defaultContact = '',
  submitLabel,
  submitting,
  onSubmit,
  onCancel,
}: DonationFormProps) {
  const { authFetch } = useAuth();
  const now = new Date();
  const defaultDeadline = new Date(now.getTime() + 5 * 60 * 60 * 1000);

  const [values, setValues] = useState<DonationFormValues>({
    foodName: initialDonation?.foodName ?? '',
    category: (initialDonation?.category as FoodCategory) ?? 'Prepared Meals',
    quantityServings: initialDonation ? String(initialDonation.quantityServings) : '25',
    quantityUnit: (initialDonation?.quantityUnit as QuantityUnit) ?? 'servings',
    description: initialDonation?.description ?? '',
    dietaryTags: initialDonation?.dietaryTags ?? '',
    storageNotes: initialDonation?.storageNotes ?? '',
    preparedAt: initialDonation?.preparedAt ?? toDateTimeLocal(now),
    collectionDeadline: initialDonation?.collectionDeadline ?? toDateTimeLocal(defaultDeadline),
    pickupLocation: initialDonation?.pickupLocation ?? defaultLocation,
    contactInfo: initialDonation?.contactInfo ?? defaultContact,
    imageUrl: initialDonation?.imageUrl ?? '',
  });

  const [roughNotes, setRoughNotes] = useState('');
  const [aiDraft, setAiDraft] = useState<AiDonationDraft | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [errors, setErrors] = useState<Partial<Record<keyof DonationFormValues, string>>>({});

  const updateField = <K extends keyof DonationFormValues>(
    field: K,
    val: DonationFormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [field]: val }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  };

  const handleAiAssist = async () => {
    if (values.foodName.trim().length < 2) {
      setAiError('Enter a food name above before asking the assistant to draft a listing.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await authFetch('/api/ai/assist-donation', {
        method: 'POST',
        body: JSON.stringify({
          foodName: values.foodName,
          roughNotes,
          quantityServings: Number(values.quantityServings) || undefined,
          quantityUnit: values.quantityUnit,
          pickupLocation: values.pickupLocation,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Assistant could not generate a draft.');
      }
      setAiDraft(data.draft);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach Gemini assistant.');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiDraft = () => {
    if (!aiDraft) return;
    setValues((prev) => ({
      ...prev,
      foodName: aiDraft.suggestedTitle || prev.foodName,
      category: aiDraft.category || prev.category,
      description: aiDraft.description || prev.description,
      dietaryTags: aiDraft.dietaryTags || prev.dietaryTags,
      storageNotes: aiDraft.storageNotes || prev.storageNotes,
    }));
    setErrors({});
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setUploadError('Please choose a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setUploadError('Image must be smaller than 2 MB.');
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });

      const res = await authFetch('/api/uploads', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Image upload failed.');
      }
      updateField('imageUrl', data.url);
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof DonationFormValues, string>> = {};
    if (values.foodName.trim().length < 2) {
      next.foodName = 'Enter at least 2 characters for the food name.';
    }
    const qty = Number(values.quantityServings);
    if (!Number.isFinite(qty) || qty < 1 || !Number.isInteger(qty)) {
      next.quantityServings = 'Enter a whole number of at least 1.';
    }
    if (values.description.trim().length < 10) {
      next.description = 'Add a clear description of at least 10 characters.';
    }
    if (!values.preparedAt) {
      next.preparedAt = 'Preparation date and time is required.';
    }
    if (!values.collectionDeadline) {
      next.collectionDeadline = 'Collection deadline is required.';
    }
    if (values.preparedAt && values.collectionDeadline) {
      const p = new Date(values.preparedAt);
      const d = new Date(values.collectionDeadline);
      if (d <= p) {
        next.collectionDeadline = 'Collection deadline must be after the preparation time.';
      }
    }
    if (values.pickupLocation.trim().length < 3) {
      next.pickupLocation = 'Enter the full pickup address or landmark.';
    }
    if (values.contactInfo.trim().length < 5) {
      next.contactInfo = 'Enter a contact name and phone number for pickup.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    await onSubmit(values);
  };

  const inputClass =
    'w-full rounded-lg border border-[#E5E2D8] bg-white px-3.5 py-2.5 text-sm text-[#162019] placeholder:text-[#647167] transition-colors focus:border-[#1B5E3A] focus:outline-none';

  return (
    <div className="grid gap-8 lg:grid-cols-12 items-start">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-6 rounded-xl border border-[#E5E2D8] bg-white p-6 sm:p-8 lg:col-span-8"
      >
        <div>
          <h2 className="font-display text-lg font-bold text-[#162019]">
            Donation details
          </h2>
          <p className="mt-1 text-sm text-[#4B584E]">
            Accurate quantities, storage guidance, and pickup windows help NGOs plan safe redistribution.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="foodName" className="block text-sm font-medium text-[#162019]">
              Food name
            </label>
            <input
              id="foodName"
              type="text"
              value={values.foodName}
              onChange={(e) => updateField('foodName', e.target.value)}
              placeholder="e.g., Vegetable biryani and dal tadka trays"
              className={`mt-1.5 ${inputClass}`}
              required
            />
            {errors.foodName && (
              <p className="mt-1 text-xs text-[#B42318]">{errors.foodName}</p>
            )}
          </div>

          <div>
            <label htmlFor="category" className="block text-sm font-medium text-[#162019]">
              Category
            </label>
            <select
              id="category"
              value={values.category}
              onChange={(e) => updateField('category', e.target.value as FoodCategory)}
              className={`mt-1.5 ${inputClass}`}
            >
              {FOOD_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="quantityServings" className="block text-sm font-medium text-[#162019]">
                Quantity
              </label>
              <input
                id="quantityServings"
                type="number"
                min={1}
                step={1}
                value={values.quantityServings}
                onChange={(e) => updateField('quantityServings', e.target.value)}
                className={`mt-1.5 font-mono tabular-nums ${inputClass}`}
                required
              />
              {errors.quantityServings && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.quantityServings}</p>
              )}
            </div>

            <div>
              <label htmlFor="quantityUnit" className="block text-sm font-medium text-[#162019]">
                Unit
              </label>
              <select
                id="quantityUnit"
                value={values.quantityUnit}
                onChange={(e) => updateField('quantityUnit', e.target.value as QuantityUnit)}
                className={`mt-1.5 ${inputClass}`}
              >
                {QUANTITY_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="description" className="block text-sm font-medium text-[#162019]">
              Description
            </label>
            <textarea
              id="description"
              rows={4}
              value={values.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Describe what is included, how it is packed, and any notable ingredients or allergens."
              className={`mt-1.5 ${inputClass}`}
              required
            />
            {errors.description && (
              <p className="mt-1 text-xs text-[#B42318]">{errors.description}</p>
            )}
          </div>

          <div>
            <label htmlFor="dietaryTags" className="block text-sm font-medium text-[#162019]">
              Dietary & packaging notes
            </label>
            <input
              id="dietaryTags"
              type="text"
              value={values.dietaryTags}
              onChange={(e) => updateField('dietaryTags', e.target.value)}
              placeholder="e.g., Vegetarian, Sealed kraft boxes"
              className={`mt-1.5 ${inputClass}`}
            />
          </div>

          <div>
            <label htmlFor="storageNotes" className="block text-sm font-medium text-[#162019]">
              Storage instructions
            </label>
            <input
              id="storageNotes"
              type="text"
              value={values.storageNotes}
              onChange={(e) => updateField('storageNotes', e.target.value)}
              placeholder="e.g., Keep refrigerated below 4°C"
              className={`mt-1.5 ${inputClass}`}
            />
          </div>

          <div>
            <label htmlFor="preparedAt" className="block text-sm font-medium text-[#162019]">
              Prepared at
            </label>
            <input
              id="preparedAt"
              type="datetime-local"
              value={values.preparedAt}
              onChange={(e) => updateField('preparedAt', e.target.value)}
              className={`mt-1.5 font-mono text-xs sm:text-sm ${inputClass}`}
              required
            />
            {errors.preparedAt && (
              <p className="mt-1 text-xs text-[#B42318]">{errors.preparedAt}</p>
            )}
          </div>

          <div>
            <label htmlFor="collectionDeadline" className="block text-sm font-medium text-[#162019]">
              Collection deadline
            </label>
            <input
              id="collectionDeadline"
              type="datetime-local"
              value={values.collectionDeadline}
              onChange={(e) => updateField('collectionDeadline', e.target.value)}
              className={`mt-1.5 font-mono text-xs sm:text-sm ${inputClass}`}
              required
            />
            {errors.collectionDeadline && (
              <p className="mt-1 text-xs text-[#B42318]">{errors.collectionDeadline}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="pickupLocation" className="block text-sm font-medium text-[#162019]">
              Pickup location
            </label>
            <input
              id="pickupLocation"
              type="text"
              value={values.pickupLocation}
              onChange={(e) => updateField('pickupLocation', e.target.value)}
              placeholder="Street address, neighborhood, and gate or entrance notes"
              className={`mt-1.5 ${inputClass}`}
              required
            />
            {errors.pickupLocation && (
              <p className="mt-1 text-xs text-[#B42318]">{errors.pickupLocation}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="contactInfo" className="block text-sm font-medium text-[#162019]">
              Pickup contact information
            </label>
            <input
              id="contactInfo"
              type="text"
              value={values.contactInfo}
              onChange={(e) => updateField('contactInfo', e.target.value)}
              placeholder="Contact person and phone number (shared only with signed-in partners)"
              className={`mt-1.5 ${inputClass}`}
              required
            />
            {errors.contactInfo && (
              <p className="mt-1 text-xs text-[#B42318]">{errors.contactInfo}</p>
            )}
          </div>
        </div>

        {/* Optional photo upload */}
        <div className="border-t border-[#E5E2D8] pt-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="h-24 w-32 shrink-0 overflow-hidden rounded-lg border border-[#E5E2D8] bg-[#F8F7F2]">
              <FoodImage
                src={values.imageUrl || getDefaultCategoryImage(values.category)}
                category={values.category}
                alt="Donation preview"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex-1">
              <p className="text-sm font-medium text-[#162019]">Food photo (optional)</p>
              <p className="mt-0.5 text-xs text-[#647167]">
                JPEG, PNG, or WebP up to 2 MB. If omitted, a default category photograph is shown.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#E5E2D8] bg-white px-3.5 text-sm font-medium text-[#162019] hover:bg-[#F1EFE7] transition-colors">
                  <ImagePlus className="h-4 w-4" />
                  <span>{uploading ? 'Uploading...' : 'Upload photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    disabled={uploading}
                    className="sr-only"
                  />
                </label>

                {values.imageUrl && (
                  <button
                    type="button"
                    onClick={() => updateField('imageUrl', '')}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#B42318] hover:bg-[#FEF3F2] transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              {uploadError && (
                <p className="mt-2 text-xs text-[#B42318]">{uploadError}</p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E5E2D8] pt-6">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="h-11 rounded-lg border border-[#E5E2D8] bg-white px-5 text-sm font-semibold text-[#162019] hover:bg-[#F1EFE7] transition-colors"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={submitting || uploading}
            className="h-11 rounded-lg bg-[#1B5E3A] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#14482C] disabled:opacity-60"
          >
            {submitting ? 'Saving...' : submitLabel}
          </button>
        </div>
      </form>

      {/* Smart Donation Assistant panel */}
      <aside className="rounded-xl border border-[#E5E2D8] bg-white p-6 lg:col-span-4 lg:sticky lg:top-24">
        <h2 className="font-display text-base font-bold text-[#162019]">
          Smart Donation Assistant
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[#4B584E]">
          Enter a food name and optional rough notes. Gemini will draft a clear description,
          suggest a category, and extract storage guidance for your review.
        </p>

        <div className="mt-4">
          <label htmlFor="roughNotes" className="block text-xs font-medium text-[#162019]">
            Rough notes (optional)
          </label>
          <textarea
            id="roughNotes"
            rows={3}
            value={roughNotes}
            onChange={(e) => setRoughNotes(e.target.value)}
            placeholder="e.g., Leftover from lunch seminar, pure veg, no nuts, packed in 3 sealed steel trays at 1 PM"
            className="mt-1.5 w-full rounded-lg border border-[#E5E2D8] bg-[#F8F7F2] px-3 py-2 text-sm text-[#162019] placeholder:text-[#647167] focus:border-[#1B5E3A] focus:bg-white focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={handleAiAssist}
          disabled={aiLoading}
          className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#1B5E3A] bg-white px-4 text-sm font-semibold text-[#1B5E3A] transition-colors hover:bg-[#E9F2EC] disabled:opacity-60"
        >
          <Wand2 className="h-4 w-4" />
          <span>{aiLoading ? 'Drafting listing...' : 'Draft with Gemini'}</span>
        </button>

        {aiError && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-[#F3D0CD] bg-[#FEF3F2] px-3 py-2.5 text-xs text-[#B42318]"
          >
            {aiError}
          </div>
        )}

        {aiDraft && (
          <div className="mt-5 space-y-3 border-t border-[#E5E2D8] pt-4 text-xs">
            <div>
              <p className="font-medium text-[#647167]">Suggested title</p>
              <p className="mt-0.5 text-sm font-semibold text-[#162019]">
                {aiDraft.suggestedTitle}
              </p>
            </div>
            <div>
              <p className="font-medium text-[#647167]">Suggested category</p>
              <p className="mt-0.5 font-medium text-[#1B5E3A]">{aiDraft.category}</p>
            </div>
            <div>
              <p className="font-medium text-[#647167]">Description</p>
              <p className="mt-0.5 leading-relaxed text-[#4B584E]">{aiDraft.description}</p>
            </div>
            {aiDraft.dietaryTags && (
              <div>
                <p className="font-medium text-[#647167]">Extracted notes</p>
                <p className="mt-0.5 text-[#162019]">{aiDraft.dietaryTags}</p>
              </div>
            )}
            <div>
              <p className="font-medium text-[#647167]">Storage guidance</p>
              <p className="mt-0.5 text-[#4B584E]">{aiDraft.storageNotes}</p>
            </div>
            {aiDraft.handlingChecklist.length > 0 && (
              <div>
                <p className="font-medium text-[#647167]">Pre-pickup checklist</p>
                <ul className="mt-1 space-y-1 text-[#4B584E]">
                  {aiDraft.handlingChecklist.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#1B5E3A] mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="button"
              onClick={applyAiDraft}
              className="mt-2 h-10 w-full rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#14482C]"
            >
              Apply to form
            </button>
            <p className="text-[11px] text-[#647167]">
              Review and edit all applied details before publishing.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
