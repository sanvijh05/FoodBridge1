interface DashboardCardProps {
  label: string;
  value: string | number;
  helper?: string;
}

export default function DashboardCard({ label, value, helper }: DashboardCardProps) {
  return (
    <div className="rounded-xl border border-[#E5E2D8] bg-white p-5">
      <p className="text-xs font-medium text-[#647167]">{label}</p>
      <p className="mt-2 font-mono text-2xl font-medium tracking-tight text-[#162019] tabular-nums sm:text-3xl">
        {value}
      </p>
      {helper && <p className="mt-1.5 text-xs text-[#4B584E]">{helper}</p>}
    </div>
  );
}
