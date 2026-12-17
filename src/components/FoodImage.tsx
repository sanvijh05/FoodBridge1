import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { getDefaultCategoryImage, isSafeImageUrl } from '../shared/types.ts';

interface FoodImageProps {
  src?: string | null;
  category?: string;
  alt: string;
  className?: string;
}

export default function FoodImage({
  src,
  category = '',
  alt,
  className = 'h-full w-full object-cover',
}: FoodImageProps) {
  const [failed, setFailed] = useState(false);

  const candidate = isSafeImageUrl(src)
    ? src!.trim()
    : getDefaultCategoryImage(category);

  if (!candidate || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-[#EFECE3] px-6 text-center text-[#4B584E] ${className}`}
        role="img"
        aria-label={alt}
      >
        <UtensilsCrossed className="h-6 w-6 text-[#1B5E3A]/60" />
        <span className="font-display text-sm font-semibold text-[#162019]">
          {category || 'Surplus Food'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={candidate}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
