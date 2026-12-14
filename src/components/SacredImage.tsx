import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';

interface SacredImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export const SacredImage: React.FC<SacredImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle = 'Luz de Cada Día',
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#1B3B6F] via-[#264D8B] to-[#8C6823] text-[#FAF7F0] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#DFB65C]/60 bg-[#FAF7F0]/10">
          <Sparkles className="h-6 w-6 text-[#DFB65C]" aria-hidden="true" />
        </div>
        <span className="font-serif text-xl font-semibold tracking-wide">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
};
