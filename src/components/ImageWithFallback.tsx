import { useState } from 'react';
import { Gem } from 'lucide-react';

interface ImageWithFallbackProps {
  src?: string;
  alt: string;
  className?: string;
  aspectClass?: string;
}

export function ImageWithFallback({
  src,
  alt,
  className = 'object-cover w-full h-full',
  aspectClass = '',
}: ImageWithFallbackProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFECE5] text-[#7E6028] ${aspectClass} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Gem className="h-8 w-8 stroke-[1.25] opacity-70" aria-hidden="true" />
        <span className="mt-2 px-4 text-center text-xs text-[#5F594F] line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} transition-transform duration-500 ease-out`}
    />
  );
}
