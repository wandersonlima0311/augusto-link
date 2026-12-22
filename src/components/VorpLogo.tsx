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
  size = 'md',
}: VorpLogoProps) {
  const [imgError, setImgError] = useState(false);
  const iconSize = size === 'sm' ? 30 : 34;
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
        width={Math.round(iconSize * 2601 / 3368)}
        height={iconSize}
        viewBox="0 0 2601 3368"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path d="M2600.78 1641.01V1737.75L1753.85 2589.29L1755.38 2590.82L1753.85 2592.36L1891.91 2734.28L1891.48 2828.61L1355.36 3367.79H1260.91L709.958 2813.91V2718.93L841.481 2586.88L839.954 2585.34L841.481 2583.81L0 1737.75V1641.01L319.972 1319.43L318.445 1317.9L319.972 1316.36L179.289 1174.88V1080.77L1253.71 0H1347.29L2421.93 1080.55V1174.66L2281.03 1316.14L2282.55 1317.68L2281.03 1319.21L2601 1640.79L2600.78 1641.01ZM1660.5 2493.21L2459.66 1689.49L2186.37 1414.63L2184.84 1416.17L2183.31 1414.63L1388.73 2213.75L1390.25 2215.29L1388.73 2216.82L1657.44 2492.99L1658.97 2491.46L1660.5 2492.99V2493.21ZM2188.77 1223.35L2284.08 1127.49L1300.39 138.414L316.7 1127.49L412.016 1223.35L413.543 1221.82L415.069 1223.35L1252.41 381.462H1348.38L2185.49 1223.57L2187.02 1222.04L2188.55 1223.57L2188.77 1223.35ZM2089.31 1320.31L2090.83 1318.77L1300.39 523.605L509.949 1318.55L511.475 1320.09L509.949 1321.63L1300.39 2116.57L2090.83 1321.63L2089.31 1320.09V1320.31ZM1753.41 2781.01L1660.93 2686.03L1659.41 2687.56L1657.88 2686.03L1348.59 2997.07H1252.62L938.105 2680.98L936.578 2682.52L935.051 2680.98L849.769 2766.75L1308.68 3228.5L1753.85 2781.01H1753.41ZM1564.09 2586.66L1299.08 2314.44L1032.55 2582.49L1034.07 2584.02L1032.55 2585.56L1300.39 2854.93L1564.09 2589.95L1562.56 2588.41L1564.09 2586.88V2586.66ZM1209.66 2213.97L1211.18 2212.43L417.687 1414.41L416.16 1415.95L414.633 1414.41L141.337 1689.27L936.36 2488.82L937.887 2487.29L939.414 2488.82L1211.18 2215.51L1209.66 2213.97Z" fillRule="evenodd" clipRule="evenodd" fill="#FF6300" />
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
