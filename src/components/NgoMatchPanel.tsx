import { useState } from 'react';
import { RefreshCw, Wand2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { AiNgoMatch } from '../shared/types.ts';

interface NgoMatchPanelProps {
  donationId?: number;
  foodName: string;
  category: string;
  quantityServings: number;
  pickupLocation: string;
  dietaryTags?: string;
}

export default function NgoMatchPanel({
  donationId,
  foodName,
  category,
  quantityServings,
  pickupLocation,
  dietaryTags,
}: NgoMatchPanelProps) {
  const { authFetch } = useAuth();
  const [matches, setMatches] = useState<AiNgoMatch[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [hasRun, setHasRun] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canRun = Boolean(donationId || (foodName.trim() && category && pickupLocation.trim()));

  const handleMatch = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = donationId
        ? { donationId }
        : { foodName, category, quantityServings, pickupLocation, dietaryTags };
      const res = await authFetch('/api/ai/match-ngos', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not compute NGO suggestions.');
      }
      setMatches(data.matches ?? []);
      setNote(data.note ?? null);
      setHasRun(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to suggest NGOs.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-xl border border-[#E5E2D8] bg-white p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <h2 className="font-display text-base font-bold text-[#162019]">
            Intelligent NGO Matching
          </h2>
          <p className="mt-1 text-xs text-[#647167]">
            Ranks registered NGOs by category preference, service area, and serving capacity.
          </p>
        </div>

        <button
          type="button"
          onClick={handleMatch}
          disabled={loading || !canRun}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#1B5E3A] bg-white px-4 text-sm font-semibold text-[#1B5E3A] transition-colors hover:bg-[#E9F2EC] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {hasRun ? (
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          ) : (
            <Wand2 className="h-4 w-4" />
          )}
          <span>{loading ? 'Matching...' : hasRun ? 'Re-run match' : 'Suggest NGOs'}</span>
        </button>
      </div>

      {!canRun && (
        <p className="mt-3 text-xs text-[#647167]">
          Enter a food name, category, and pickup location first to evaluate registered NGOs.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-[#F3D0CD] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]"
        >
          {error}
        </div>
      )}

      {hasRun && !loading && matches.length === 0 && !error && (
        <p className="mt-4 text-sm text-[#4B584E]">
          {note || 'No suitable registered NGOs were found for this listing.'}
        </p>
      )}

      {matches.length > 0 && (
        <div className="mt-5 divide-y divide-[#E5E2D8] border-t border-[#E5E2D8]">
          {matches.map((m) => (
            <div key={m.ngoId} className="py-4 first:pt-4 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-[#162019]">
                  {m.organizationName}
                </h3>
                <span className="text-xs font-semibold text-[#1B5E3A]">
                  {m.fitLevel}
                  {m.isSample && (
                    <span className="font-normal text-[#647167]"> · Sample NGO</span>
                  )}
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4B584E]">{m.reason}</p>
              <p className="mt-2 text-xs text-[#647167]">
                Areas: {m.serviceAreas}
                <span aria-hidden="true" className="mx-1.5">
                  ·
                </span>
                Capacity: <span className="font-mono tabular-nums">{m.capacityServings}</span> servings/day
              </p>
            </div>
          ))}
          {note && (
            <p className="pt-4 text-xs text-[#647167]">{note}</p>
          )}
        </div>
      )}
    </section>
  );
}
