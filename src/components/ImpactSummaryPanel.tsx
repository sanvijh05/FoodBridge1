import { useState } from 'react';
import { RefreshCw, Wand2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { AiImpactSummary } from '../shared/types.ts';
import { formatDateTime } from '../utils/format.ts';

interface ImpactSummaryPanelProps {
  roleLabel: string;
}

export default function ImpactSummaryPanel({ roleLabel }: ImpactSummaryPanelProps) {
  const { authFetch } = useAuth();
  const [summary, setSummary] = useState<AiImpactSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/ai/impact-summary', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate impact summary.');
      }
      setSummary(data.summary);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate summary.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-xl border border-[#E5E2D8] bg-white p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <h2 className="font-display text-base font-bold text-[#162019]">
            AI Impact Summary
          </h2>
          <p className="mt-1 text-xs text-[#647167]">
            Summarizes recorded {roleLabel.toLowerCase()} activity and network totals using Gemini.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#1B5E3A] bg-white px-4 text-sm font-semibold text-[#1B5E3A] transition-colors hover:bg-[#E9F2EC] disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {summary ? (
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          ) : (
            <Wand2 className="h-4 w-4" />
          )}
          <span>{loading ? 'Summarizing...' : summary ? 'Refresh summary' : 'Generate summary'}</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-[#F3D0CD] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]"
        >
          {error}
        </div>
      )}

      {!summary && !loading && !error && (
        <p className="mt-4 text-sm text-[#4B584E]">
          Select Generate summary to review a grounded briefing based strictly on your saved database records.
        </p>
      )}

      {summary && (
        <div className="mt-5 border-t border-[#E5E2D8] pt-5">
          <h3 className="font-display text-base font-semibold text-[#162019]">
            {summary.headline}
          </h3>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#4B584E]">
            {summary.summary}
          </p>

          {summary.insights.length > 0 && (
            <ul className="mt-4 grid gap-3 sm:grid-cols-3">
              {summary.insights.map((insight, idx) => (
                <li
                  key={idx}
                  className="rounded-lg bg-[#F8F7F2] px-4 py-3 text-xs leading-relaxed text-[#162019]"
                >
                  {insight}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 flex flex-col justify-between gap-2 text-xs text-[#647167] sm:flex-row sm:items-center">
            <p className="text-[#1B5E3A] font-medium">
              Suggested next step: {summary.nextAction}
            </p>
            <span className="font-mono tabular-nums whitespace-nowrap">
              Updated {formatDateTime(summary.generatedAt)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
