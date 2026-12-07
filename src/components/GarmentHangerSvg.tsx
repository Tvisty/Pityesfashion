import React, { useId } from 'react';
import { ColorVariant, GarmentStyle, GarmentViewSide } from '../utils/shopLogic';

interface GarmentHangerSvgProps {
  style: GarmentStyle;
  color: ColorVariant;
  side?: GarmentViewSide;
  className?: string;
  showHangerHook?: boolean;
}

export const GarmentHangerSvg: React.FC<GarmentHangerSvgProps> = ({
  style,
  color,
  side = 'fata',
  className = 'w-full h-full',
  showHangerHook = true,
}) => {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const isVesta = style === 'vesta';
  const isWomens =
    style === 'womens-fur-coat' ||
    style === 'womens-belted-coat' ||
    style === 'womens-tailored-coat';
  const hasFurCollar = style === 'womens-fur-coat';
  const isCoat =
    style === 'double-coat' ||
    style === 'single-coat' ||
    style === 'belted-coat' ||
    isWomens;
  const isDouble = style === 'double-coat' || style === 'double-blazer';
  const isBelted = style === 'belted-coat' || style === 'womens-belted-coat';
  const isTuxedo = style === 'tuxedo-blazer';

  const uid = `${style}-${color.id}-${side}-${reactId}`;

  const bottomY = isVesta ? 330 : isCoat ? 445 : 374;
  const waistY = isCoat ? 248 : 236;

  return (
    <svg
      viewBox="0 0 320 480"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={`${style} în nuanța ${color.name} (${side === 'fata' ? 'vedere față' : 'vedere spate'})`}
    >
      <defs>
        <filter id={`drop-${uid}`} x="-12%" y="-6%" width="124%" height="118%">
          <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#141413" floodOpacity="0.18" />
          <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#141413" floodOpacity="0.09" />
        </filter>

        <filter id={`lapel-shadow-${uid}`} x="-15%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#000000" floodOpacity="0.24" />
        </filter>

        <linearGradient id={`fabric-${uid}`} x1="60" y1="75" x2="265" y2={bottomY} gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={color.lapelHex} />
          <stop offset="45%" stopColor={color.fabricHex} />
          <stop offset="100%" stopColor={color.fabricDarkHex} />
        </linearGradient>

        <linearGradient id={`sleeve-l-${uid}`} x1="35" y1="95" x2="98" y2="340" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={color.lapelHex} />
          <stop offset="55%" stopColor={color.fabricHex} />
          <stop offset="100%" stopColor={color.fabricDarkHex} />
        </linearGradient>

        <linearGradient id={`sleeve-r-${uid}`} x1="285" y1="95" x2="222" y2="340" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={color.lapelHex} />
          <stop offset="55%" stopColor={color.fabricHex} />
          <stop offset="100%" stopColor={color.fabricDarkHex} />
        </linearGradient>

        <linearGradient id={`wood-${uid}`} x1="85" y1="38" x2="235" y2="75" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D7A976" />
          <stop offset="48%" stopColor="#C18E58" />
          <stop offset="100%" stopColor="#9B6B3B" />
        </linearGradient>

        <linearGradient id={`hook-${uid}`} x1="145" y1="4" x2="175" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#52525B" />
          <stop offset="50%" stopColor="#18181B" />
          <stop offset="100%" stopColor="#3F3F46" />
        </linearGradient>
      </defs>

      {(() => {
        const realImageUrl =
          side === 'spate'
            ? color.backImageUrl || color.frontImageUrl
            : color.frontImageUrl;

        if (realImageUrl) {
          const offsetY =
            side === 'spate'
              ? (color.backImageOffsetY ?? -14)
              : (color.frontImageOffsetY ?? -4);

          return (
            <g filter={`url(#drop-${uid})`}>
              <image
                href={realImageUrl}
                x="-12"
                y={String(offsetY)}
                width="344"
                height="465"
                preserveAspectRatio="xMidYMin meet"
                style={color.imageFilter ? { filter: color.imageFilter } : undefined}
              />
            </g>
          );
        }

        return (
          <>
            {/* ==================== 1. WOODEN HANGER & HOOK ==================== */}
            {showHangerHook && (
              <g>
                <path
                  d="M160 42 L160 27 C160 21 171 19 171 12 C171 5 162 3 156 6 C151 8 149 13 150 17"
                  stroke={`url(#hook-${uid})`}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <rect x="155" y="38" width="10" height="5" rx="1.5" fill="#27272A" />
              </g>
            )}

      <g>
        <path
          d="M78 82 C95 62 132 42 160 42 C188 42 225 62 242 82 C245 86 241 92 234 90 C212 75 184 58 160 58 C136 58 108 75 86 90 C79 92 75 86 78 82 Z"
          fill={`url(#wood-${uid})`}
          stroke="#8A5A2E"
          strokeWidth="1"
        />
        <path
          d="M95 76 C120 60 142 47 160 47 C178 47 200 60 225 76"
          stroke="#E8C396"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.6"
        />
      </g>

      {/* ==================== 2. GARMENT SILHOUETTE ==================== */}
      <g filter={`url(#drop-${uid})`}>
        {/* --- SLEEVES (Omitted for Sleeveless Vestă) --- */}
        {!isVesta && (
          <>
            <path
              d={
                isWomens
                  ? 'M82 86 C64 96 52 136 46 205 C41 262 39 322 41 364 L73 368 C76 325 80 262 86 204 L92 94 Z'
                  : isCoat
                  ? 'M74 86 C55 96 44 136 38 205 C33 262 31 322 33 368 L69 372 C72 325 76 262 82 204 L88 94 Z'
                  : 'M75 86 C56 96 45 135 40 198 C35 248 34 295 36 338 L71 341 C74 300 78 248 83 196 L88 94 Z'
              }
              fill={`url(#sleeve-l-${uid})`}
              stroke={color.stitchHex}
              strokeWidth="0.9"
            />

            <path
              d={
                isWomens
                  ? 'M238 86 C256 96 268 136 274 205 C279 262 281 322 279 364 L247 368 C244 325 240 262 234 204 L228 94 Z'
                  : isCoat
                  ? 'M246 86 C265 96 276 136 282 205 C287 262 289 322 287 368 L251 372 C248 325 244 262 238 204 L232 94 Z'
                  : 'M245 86 C264 96 275 135 280 198 C285 248 286 295 284 338 L249 341 C246 300 242 248 237 196 L232 94 Z'
              }
              fill={`url(#sleeve-r-${uid})`}
              stroke={color.stitchHex}
              strokeWidth="0.9"
            />

            {/* Cuff Buttons */}
            {[0, 1, 2].map((bIdx) => {
              const cuffBaseY = isCoat ? 354 : 326;
              const cy = cuffBaseY - bIdx * 6;
              const leftX = isWomens ? 49 : 43;
              const rightX = isWomens ? 271 : 277;
              return (
                <g key={bIdx}>
                  <circle cx={leftX} cy={cy} r="1.9" fill={color.buttonHex} stroke={color.stitchHex} strokeWidth="0.5" />
                  <circle cx={rightX} cy={cy} r="1.9" fill={color.buttonHex} stroke={color.stitchHex} strokeWidth="0.5" />
                </g>
              );
            })}
          </>
        )}

        {/* --- TORSO BODY --- */}
        {isVesta ? (
          // Tailored Waistcoat / Vestă Silhouette with pointed front tips
          <path
            d={
              side === 'fata'
                ? 'M98 78 L128 72 L160 162 L192 72 L222 78 C212 125 212 165 228 195 L222 308 L192 336 L160 312 L128 336 L98 308 L92 195 C108 165 108 125 98 78 Z'
                : 'M98 78 C125 68 195 68 222 78 C212 125 212 165 228 195 L222 315 C180 322 140 322 98 315 L92 195 C108 165 108 125 98 78 Z'
            }
            fill={side === 'spate' ? color.liningHex : `url(#fabric-${uid})`}
            stroke={color.stitchHex}
            strokeWidth="1.1"
          />
        ) : (
          <path
            d={
              isWomens
                ? // Contoured feminine A-line silhouette (like the PIT YES hero coat)
                  `M82 86 C104 75 128 71 160 71 C192 71 216 75 238 86 L230 182 C221 216 221 242 232 285 L254 ${bottomY} C198 ${
                    bottomY + 8
                  } 122 ${bottomY + 8} 66 ${bottomY} L88 285 C99 242 99 216 90 182 Z`
                : isCoat
                ? `M74 86 C98 76 125 71 160 71 C195 71 222 76 246 86 L239 188 C234 225 234 252 239 295 L249 ${bottomY} C195 ${
                    bottomY + 6
                  } 125 ${bottomY + 6} 71 ${bottomY} L81 295 C86 252 86 225 81 188 Z`
                : `M75 86 C98 76 125 71 160 71 C195 71 222 76 245 86 L237 185 C231 218 231 245 237 282 L244 ${bottomY} C202 ${
                    bottomY + 5
                  } 175 ${bottomY} 160 ${bottomY - 6} C145 ${bottomY} 118 ${bottomY + 5} 76 ${bottomY} L83 282 C89 245 89 218 83 185 Z`
            }
            fill={`url(#fabric-${uid})`}
            stroke={color.stitchHex}
            strokeWidth="1"
          />
        )}

        {/* ==================== 3A. FRONT VIEW DETAILS ==================== */}
        {side === 'fata' ? (
          <g>
            {/* Inner Lining & Woven Label in Neck V-Zone */}
            <path
              d={
                isVesta
                  ? 'M128 73 C144 68 176 68 192 73 L160 162 Z'
                  : 'M126 73 C142 68 178 68 194 73 L160 198 Z'
              }
              fill={color.liningHex}
              stroke={color.stitchHex}
              strokeWidth="0.8"
            />

            {/* Woven PIT YES Neck Label */}
            <rect x="143" y="82" width="34" height="15" rx="1.5" fill="#F5F2EB" stroke="#D91C24" strokeWidth="0.6" />
            <text
              x="160"
              y="91.5"
              textAnchor="middle"
              fill="#141413"
              fontSize="5.5"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              letterSpacing="0.08em"
            >
              PIT YES
            </text>
            <line x1="148" y1="94" x2="172" y2="94" stroke="#D91C24" strokeWidth="1" />

            {/* Front Seam */}
            {isDouble ? (
              <path
                d={`M160 185 L186 212 L184 ${bottomY + 2}`}
                stroke={color.stitchHex}
                strokeWidth="1.3"
                strokeDasharray="2 1"
              />
            ) : (
              <line
                x1="160"
                y1={isVesta ? 162 : 194}
                x2="160"
                y2={isVesta ? 312 : bottomY + 2}
                stroke={color.stitchHex}
                strokeWidth="1.3"
              />
            )}

            {/* Fur Collar or Tailored Lapels */}
            {hasFurCollar ? (
              <g filter={`url(#lapel-shadow-${uid})`}>
                {/* Plush Sculpted Fur Collar (inspired by the PIT YES hero white coat) */}
                <path
                  d="M116 70 C96 86 92 126 112 164 C126 184 146 196 160 198 C174 196 194 184 208 164 C228 126 224 86 204 70 C188 64 174 66 160 72 C146 66 132 64 116 70 Z"
                  fill={color.furHex || '#FAF8F5'}
                  stroke="#D8D2C5"
                  strokeWidth="1.2"
                />
                {/* Soft V-opening inside fur collar showing PIT YES label */}
                <path
                  d="M134 74 L160 165 L186 74 C172 70 148 70 134 74 Z"
                  fill={color.liningHex}
                />
                <rect x="143" y="82" width="34" height="15" rx="1.5" fill="#F5F2EB" stroke="#D91C24" strokeWidth="0.6" />
                <text
                  x="160"
                  y="91.5"
                  textAnchor="middle"
                  fill="#141413"
                  fontSize="5.5"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontWeight="700"
                  letterSpacing="0.08em"
                >
                  PIT YES
                </text>
              </g>
            ) : !isVesta ? (
              <g filter={`url(#lapel-shadow-${uid})`}>
                <path
                  d={
                    isDouble || isTuxedo
                      ? 'M126 72 L100 105 L116 112 L104 126 L160 196 L160 172 L132 104 Z'
                      : 'M126 72 L106 106 L120 115 L109 124 L160 196 L160 175 L133 105 Z'
                  }
                  fill={color.lapelHex}
                  stroke={color.stitchHex}
                  strokeWidth="1"
                />
                <path
                  d={
                    isDouble
                      ? 'M194 72 L220 105 L204 112 L216 126 L142 212 L142 184 L188 104 Z'
                      : isTuxedo
                      ? 'M194 72 L220 105 L204 112 L216 126 L160 196 L160 172 L188 104 Z'
                      : 'M194 72 L214 106 L200 115 L211 124 L160 196 L160 175 L187 105 Z'
                  }
                  fill={color.lapelHex}
                  stroke={color.stitchHex}
                  strokeWidth="1"
                />
                <line
                  x1="115"
                  y1="132"
                  x2="125"
                  y2="136"
                  stroke="#D91C24"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </g>
            ) : null}

            {/* Breast Pocket on Men's Coats & Blazers */}
            {!isVesta && !isWomens && (
              <>
                <path
                  d="M186 156 L216 151 L217 157 L187 162 Z"
                  fill={color.fabricDarkHex}
                  stroke={color.stitchHex}
                  strokeWidth="0.9"
                />
                {!isCoat && (
                  <path d="M192 154 L201 146 L211 151 Z" fill="#F5F3EE" opacity="0.88" />
                )}
              </>
            )}

            {/* Side Pockets */}
            <g>
              <rect
                x={isVesta ? 105 : 90}
                y={isVesta ? 262 : waistY + 18}
                width={isVesta ? 34 : 40}
                height={isVesta || isTuxedo ? 5 : 12}
                rx="2"
                fill={color.fabricDarkHex}
                stroke={color.stitchHex}
                strokeWidth="0.9"
              />
              <rect
                x={isVesta ? 181 : 190}
                y={isVesta ? 262 : waistY + 18}
                width={isVesta ? 34 : 40}
                height={isVesta || isTuxedo ? 5 : 12}
                rx="2"
                fill={color.fabricDarkHex}
                stroke={color.stitchHex}
                strokeWidth="0.9"
              />
            </g>

            {/* Belt for Belted Coats */}
            {isBelted && (
              <g>
                <rect
                  x={isWomens ? 88 : 81}
                  y={waistY - 6}
                  width={isWomens ? 144 : 158}
                  height="18"
                  rx="3"
                  fill={color.lapelHex}
                  stroke={color.stitchHex}
                  strokeWidth="1.1"
                />
                <rect
                  x="148"
                  y={waistY - 9}
                  width="24"
                  height="24"
                  rx="3"
                  fill="none"
                  stroke={color.buttonHex}
                  strokeWidth="3.5"
                />
                <path
                  d={`M168 ${waistY + 12} L178 ${waistY + 68} L162 ${waistY + 72} L155 ${waistY + 12} Z`}
                  fill={color.lapelHex}
                  stroke={color.stitchHex}
                  strokeWidth="0.9"
                />
              </g>
            )}

            {/* Buttons */}
            {isDouble ? (
              <g>
                {[0, 1, 2].map((row) => {
                  const by = 205 + row * (isCoat ? 42 : 34);
                  return (
                    <g key={row}>
                      <circle cx="140" cy={by} r="5.2" fill={color.buttonHex} stroke={color.stitchHex} strokeWidth="1" />
                      <circle cx="180" cy={by} r="5.2" fill={color.buttonHex} stroke={color.stitchHex} strokeWidth="1" />
                    </g>
                  );
                })}
              </g>
            ) : isVesta ? (
              <g>
                {[0, 1, 2, 3, 4].map((row) => {
                  const by = 180 + row * 28;
                  return (
                    <circle
                      key={row}
                      cx="160"
                      cy={by}
                      r="4.2"
                      fill={color.buttonHex}
                      stroke={color.stitchHex}
                      strokeWidth="0.9"
                    />
                  );
                })}
              </g>
            ) : (
              <g>
                {(isCoat ? [0, 1, 2] : [0, 1]).map((row) => {
                  const by = 208 + row * (isCoat ? 44 : 38);
                  return (
                    <circle
                      key={row}
                      cx="160"
                      cy={by}
                      r={isWomens ? 5.6 : 5.2}
                      fill={color.buttonHex}
                      stroke={color.stitchHex}
                      strokeWidth="1"
                    />
                  );
                })}
              </g>
            )}
          </g>
        ) : (
          /* ==================== 3B. BACK VIEW DETAILS ==================== */
          <g>
            {hasFurCollar ? (
              <path
                d="M108 72 C140 62 180 62 212 72 L218 102 C180 92 140 92 102 102 Z"
                fill={color.furHex || '#FAF8F5'}
                stroke="#D8D2C5"
                strokeWidth="1.2"
              />
            ) : (
              <>
                <path
                  d="M123 73 C145 66 175 66 197 73 L202 82 C175 76 145 76 118 82 Z"
                  fill="#B91C22"
                />
                <path
                  d="M116 78 C142 71 178 71 204 78 L208 92 C178 85 142 85 112 92 Z"
                  fill={color.lapelHex}
                  stroke={color.stitchHex}
                  strokeWidth="1"
                />
              </>
            )}

            <line
              x1="160"
              y1="92"
              x2="160"
              y2={bottomY + 2}
              stroke={color.stitchHex}
              strokeWidth="1.3"
            />

            {/* Back Waist Cinch Strap on Vestă or Half-Belt on Coats */}
            {(isVesta || isBelted || style === 'double-coat') && (
              <g>
                <rect
                  x="114"
                  y={waistY - 4}
                  width="92"
                  height="14"
                  rx="2.5"
                  fill={color.lapelHex}
                  stroke={color.stitchHex}
                  strokeWidth="1"
                />
                <rect
                  x="153"
                  y={waistY - 6}
                  width="14"
                  height="18"
                  rx="2"
                  fill="none"
                  stroke={color.buttonHex}
                  strokeWidth="2.2"
                />
              </g>
            )}
          </g>
        )}
      </g>
          </>
        );
      })()}
    </svg>
  );
};
