import { useState } from 'react';

interface VorpLogoProps {
  logoUrl?: string;
  brandName: string;
  textColor: string;
  accentColor: string;
  size?: 'sm' | 'md';
}

export function VorpLogo({
  logoUrl,
  brandName,
  textColor,
  accentColor,
  size = 'md',
}: VorpLogoProps) {
  const [imgError, setImgError] = useState(false);
  const iconSize = size === 'sm' ? 24 : 28;
  const textClass = size === 'sm' ? 'text-sm' : 'text-base';

  if (logoUrl && !imgError) {
    return (
      <div className="flex items-center gap-2.5 min-w-0">
        <img
          src={logoUrl}
          alt={brandName}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`${size === 'sm' ? 'h-6' : 'h-7'} w-auto max-w-[140px] object-contain`}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M4 7.5L13.6 25H18.4L28 7.5H22.4L16 19.6L9.6 7.5H4Z"
          fill={textColor}
        />
        <path d="M16 12.2L20.5 4.5H11.5L16 12.2Z" fill={accentColor} />
      </svg>
      <span
        className={`font-semibold tracking-tight whitespace-nowrap ${textClass}`}
        style={{ color: textColor, fontFamily: 'var(--font-display)' }}
      >
        {brandName}
      </span>
    </div>
  );
}
