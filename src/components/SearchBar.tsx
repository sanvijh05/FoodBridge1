import { Search, X } from 'lucide-react';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export default function SearchBar({
  value,
  onChange,
  placeholder = 'Search by food name, donor, or neighborhood...',
}: SearchBarProps) {
  return (
    <div className="relative flex-1 min-w-[220px]">
      <Search
        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#647167]"
        aria-hidden="true"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 w-full rounded-lg border border-[#E5E2D8] bg-white pr-9 pl-10 text-sm text-[#162019] placeholder:text-[#647167] transition-colors focus:border-[#1B5E3A] focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#647167] hover:bg-[#F1EFE7] hover:text-[#162019]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
