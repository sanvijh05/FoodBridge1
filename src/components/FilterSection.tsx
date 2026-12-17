import { FOOD_CATEGORIES } from '../shared/types.ts';

interface FilterSectionProps {
  category: string;
  onCategoryChange: (value: string) => void;
  location: string;
  onLocationChange: (value: string) => void;
  minQuantity: string;
  onMinQuantityChange: (value: string) => void;
  recordType?: 'all' | 'live' | 'sample';
  onRecordTypeChange?: (value: 'all' | 'live' | 'sample') => void;
  onReset: () => void;
  hasActiveFilters: boolean;
}

export default function FilterSection({
  category,
  onCategoryChange,
  location,
  onLocationChange,
  minQuantity,
  onMinQuantityChange,
  recordType,
  onRecordTypeChange,
  onReset,
  hasActiveFilters,
}: FilterSectionProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <select
        value={category}
        onChange={(e) => onCategoryChange(e.target.value)}
        aria-label="Filter by category"
        className="h-11 rounded-lg border border-[#E5E2D8] bg-white px-3 text-sm text-[#162019] focus:border-[#1B5E3A] focus:outline-none"
      >
        <option value="All">All categories</option>
        {FOOD_CATEGORIES.map((cat) => (
          <option key={cat} value={cat}>
            {cat}
          </option>
        ))}
      </select>

      <input
        type="text"
        value={location}
        onChange={(e) => onLocationChange(e.target.value)}
        placeholder="Filter location"
        aria-label="Filter by location"
        className="h-11 w-40 rounded-lg border border-[#E5E2D8] bg-white px-3 text-sm text-[#162019] placeholder:text-[#647167] focus:border-[#1B5E3A] focus:outline-none"
      />

      <select
        value={minQuantity}
        onChange={(e) => onMinQuantityChange(e.target.value)}
        aria-label="Filter by minimum quantity"
        className="h-11 rounded-lg border border-[#E5E2D8] bg-white px-3 text-sm text-[#162019] focus:border-[#1B5E3A] focus:outline-none"
      >
        <option value="">Any quantity</option>
        <option value="10">10+ units</option>
        <option value="25">25+ units</option>
        <option value="50">50+ units</option>
        <option value="100">100+ units</option>
      </select>

      {recordType && onRecordTypeChange && (
        <select
          value={recordType}
          onChange={(e) =>
            onRecordTypeChange(e.target.value as 'all' | 'live' | 'sample')
          }
          aria-label="Filter by record source"
          className="h-11 rounded-lg border border-[#E5E2D8] bg-white px-3 text-sm text-[#162019] focus:border-[#1B5E3A] focus:outline-none"
        >
          <option value="all">All records</option>
          <option value="live">Live submissions</option>
          <option value="sample">Sample listings</option>
        </select>
      )}

      {hasActiveFilters && (
        <button
          type="button"
          onClick={onReset}
          className="h-11 rounded-lg px-3 text-sm font-medium text-[#1B5E3A] hover:bg-[#E9F2EC] transition-colors whitespace-nowrap"
        >
          Reset filters
        </button>
      )}
    </div>
  );
}
