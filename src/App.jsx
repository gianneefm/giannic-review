import React, { useMemo } from 'react';
import * as htmlToImage from 'html-to-image';

/** --- ЦВЕТОВАЯ СХЕМА ОЦЕНОК (из FRESH PACK O'FLOW) --- **/

const SEASON_COLORS = {
  TOP:  { bgColor: '#0b6b3a', rowBgColor: '#8fe6b4' },
  POP:  { bgColor: '#3f8f4a', rowBgColor: '#b3e6b9' },
  MOP:  { bgColor: '#d4a017', rowBgColor: '#f5dc90' },
  FLOP: { bgColor: '#c2571a', rowBgColor: '#f0b48f' },
  STOP: { bgColor: '#b3122b', rowBgColor: '#f4929f' },
};

const REGULAR_COLORS = {
  TOP:  { bgColor: '#0d634b', rowBgColor: '#8ee6ce' },
  POP:  { bgColor: '#88b407', rowBgColor: '#daeea0' },
  MOP:  { bgColor: '#F59E0B', rowBgColor: '#fad38f' },
  FLOP: { bgColor: '#c2571a', rowBgColor: '#f0b48f' },
  STOP: { bgColor: '#e75151', rowBgColor: '#f49494' },
};

// Какую палитру использовать в карточке (REGULAR_COLORS или SEASON_COLORS)
const ACTIVE_TIER_COLORS = REGULAR_COLORS;

const WAITING_COLOR = '#b0afac';

const CARD_COLOR_ORDER = ['STOP', 'FLOP', 'MOP', 'POP', 'TOP'];

const CARD_COLOR_POINTS = [
  [0.5, 0],
  [1, 0.5],
  [1.75, 1],
  [2.5, 1.5],
  [3.125, 2],
  [3.75, 2.5],
  [4.125, 3],
  [4.5, 4],
];

/** --- UTILS --- **/

/**
 * Смешивает два HEX-цвета.
 */
const interpolateColor = (color1, color2, factor) => {
  if (!color1 || !color2) return '#b0afac';

  const hex = (color) => parseInt(color.replace('#', ''), 16);

  const r1 = (hex(color1) >> 16) & 255;
  const g1 = (hex(color1) >> 8) & 255;
  const b1 = hex(color1) & 255;

  const r2 = (hex(color2) >> 16) & 255;
  const g2 = (hex(color2) >> 8) & 255;
  const b2 = hex(color2) & 255;

  const r = Math.round(r1 + factor * (r2 - r1));
  const g = Math.round(g1 + factor * (g2 - g1));
  const b = Math.round(b1 + factor * (b2 - b1));

  const toHex = (value) => value.toString(16).padStart(2, '0');

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

const hexToRgb = (hex) => {
  const int = parseInt(hex.replace('#', ''), 16);
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
};

const rgbToHex = (r, g, b) => {
  const toHex = (value) => Math.round(value).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

// Преобразует HEX (#RRGGBB) в HSL.
const hexToHSL = (hex) => {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h;
  let s;
  const l = (max + min) / 2;

  if (max === min) {
    h = 0;
    s = 0;
  } else {
    const delta = max - min;
    s = l > 0.5
      ? delta / (2 - max - min)
      : delta / (max + min);

    switch (max) {
      case r:
        h = (g - b) / delta + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / delta + 2;
        break;
      default:
        h = (r - g) / delta + 4;
        break;
    }

    h /= 6;
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
};

const hslToHex = (h, s, l) => {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return rgbToHex((r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255);
};

// Относительная яркость и контраст по WCAG
const relativeLuminance = (hex) => {
  const { r, g, b } = hexToRgb(hex);
  const lin = (value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

const contrastRatio = (colorA, colorB) => {
  const la = relativeLuminance(colorA);
  const lb = relativeLuminance(colorB);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

const exportElement = async (ref, fileName) => {
  if (!ref.current) return;
  try {
    const dataUrl = await htmlToImage.toPng(ref.current, {
      quality: 1,
      pixelRatio: 3,
      backgroundColor: '#000000',
      cacheBust: true,
      skipFonts: false,
    });
    const link = document.createElement('a');
    link.download = `${fileName}.png`;
    link.href = dataUrl;
    link.click();
  } catch (err) {
    console.error('Export failed', err);
  }
};

/** --- ЦВЕТ ОЦЕНКИ (как в карточках FRESH PACK O'FLOW) --- **/

const getRankLabel = (score, isNA) => (
  isNA ? 'N/A'
    : score >= 4.5 ? 'TOP'
      : score >= 3.75 ? 'POP'
        : score >= 2.5 ? 'MOP'
          : score >= 1 ? 'FLOP'
            : 'STOP'
);

const getTierAccent = (tierColors) => (
  interpolateColor(tierColors.bgColor, tierColors.rowBgColor, 0.5)
);

const getDynamicColor = (score) => {
  const points = CARD_COLOR_POINTS;
  const s = Math.max(points[0][0], Math.min(points[points.length - 1][0], score));
  const i = Math.max(1, points.findIndex(([x]) => s <= x));
  const [x0, p0] = points[i - 1];
  const [x1, p1] = points[i];
  const position = p0 + (p1 - p0) * ((s - x0) / (x1 - x0));
  const low = Math.floor(position);
  const accent = (n) => getTierAccent(ACTIVE_TIER_COLORS[CARD_COLOR_ORDER[n]]);
  return interpolateColor(accent(low), accent(Math.min(low + 1, 4)), position - low);
};

/** --- АВТОСБОРКА ФОНА ФУТЕРА --- **/

// На чём основан фон футера: 'header' | 'main' | 'both'
const FOOTER_BASIS = 'both';

// Минимальный контраст любого цвета оценки (и серого "пустого" цвета) с фоном футера
const FOOTER_MIN_CONTRAST = 4.5;

// Яркость стопов фона (до проверки контраста) и ограничения
const FOOTER_TOP_LIGHTNESS = 16;
const FOOTER_BOTTOM_LIGHTNESS = 9;
const FOOTER_MIN_LIGHTNESS = 3;
const FOOTER_MAX_SATURATION = 45;

// Подпись RELEASE / RANK
const FOOTER_LABEL_OPACITY = 0.6;
const FOOTER_LABEL_MIN_CONTRAST = 4.5;

// Все цвета, которые могут появиться у звезды, числа и названия тира
const PALETTE_SAMPLES = (() => {
  const samples = [WAITING_COLOR];
  for (let score = 0; score <= 5.0001; score += 0.05) {
    samples.push(getDynamicColor(Math.min(score, 5)));
  }
  return samples;
})();

const getMinPaletteContrast = (background) => (
  PALETTE_SAMPLES.reduce((min, color) => Math.min(min, contrastRatio(color, background)), Infinity)
);

// Тёмный стоп фона: оттенок источника, пониженная насыщенность,
// яркость уменьшается, пока контраст со всей палитрой оценок не станет достаточным.
const fitFooterStop = (sourceHex, targetLightness) => {
  const { h, s } = hexToHSL(sourceHex);
  const saturation = Math.min(s, FOOTER_MAX_SATURATION);
  let lightness = targetLightness;
  let color = hslToHex(h, saturation, lightness);

  while (lightness > FOOTER_MIN_LIGHTNESS && getMinPaletteContrast(color) < FOOTER_MIN_CONTRAST) {
    lightness -= 1;
    color = hslToHex(h, saturation, lightness);
  }

  return color;
};

// Цвет подписи (ftTypo): оттенок фона, яркость подбирается так,
// чтобы с учётом прозрачности подписи контраст со ВСЕМИ стопами был достаточным.
const pickFooterTypo = (stops, hueSourceHex) => {
  const { h } = hexToHSL(hueSourceHex);

  for (let lightness = 60; lightness <= 97; lightness += 1) {
    const candidate = hslToHex(h, 45, lightness);
    const ok = stops.every((stop) => {
      const effective = interpolateColor(stop, candidate, FOOTER_LABEL_OPACITY);
      return contrastRatio(effective, stop) >= FOOTER_LABEL_MIN_CONTRAST;
    });
    if (ok) return candidate;
  }

  return hslToHex(h, 45, 97);
};

const getFooterSources = (mode, headerStops, mainColor) => {
  const main = mainColor || headerStops[0];
  if (mode === 'header') return [headerStops[0], headerStops[1]];
  if (mode === 'main') return [main, main];
  return [main, headerStops[1]];
};

const buildFooterTheme = ({ headerStops, mainColor }) => {
  const [topSource, bottomSource] = getFooterSources(FOOTER_BASIS, headerStops, mainColor);
  const ftStop1 = fitFooterStop(topSource, FOOTER_TOP_LIGHTNESS);
  const ftStop2 = fitFooterStop(bottomSource, FOOTER_BOTTOM_LIGHTNESS);
  const ftTypo = pickFooterTypo([ftStop1, ftStop2], topSource);
  return { ftStop1, ftStop2, ftTypo };
};

// Доминирующий цвет обложки (цвет основной части)
const extractDominantColor = (img) => {
  const SIZE = 32;
  const BINS = 12;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, SIZE, SIZE);
  const { data } = ctx.getImageData(0, 0, SIZE, SIZE);

  const bins = Array.from({ length: BINS }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  let totalR = 0;
  let totalG = 0;
  let totalB = 0;
  let count = 0;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    totalR += r;
    totalG += g;
    totalB += b;
    count += 1;

    const { h, s, l } = hexToHSL(rgbToHex(r, g, b));
    const weight = (s / 100) * (1 - Math.abs((2 * l) / 100 - 1));
    const bin = bins[Math.floor(h / (360 / BINS)) % BINS];
    bin.w += weight;
    bin.r += r * weight;
    bin.g += g * weight;
    bin.b += b * weight;
  }

  if (!count) return null;

  const best = bins.reduce((p, c) => (c.w > p.w ? c : p), bins[0]);
  if (best.w < 5) {
    return rgbToHex(totalR / count, totalG / count, totalB / count);
  }
  return rgbToHex(best.r / best.w, best.g / best.w, best.b / best.w);
};

const useCoverColor = (url) => {
  const [color, setColor] = React.useState(null);

  React.useEffect(() => {
    if (!url) {
      setColor(null);
      return undefined;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      if (cancelled) return;
      try {
        setColor(extractDominantColor(img));
      } catch (err) {
        console.error('Не удалось прочитать цвет обложки', err);
        setColor(null);
      }
    };
    img.onerror = () => {
      if (!cancelled) setColor(null);
    };
    img.src = url;

    return () => {
      cancelled = true;
    };
  }, [url]);

  return color;
};

const getWeekNumber = (date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
};

/** --- COMPONENTS --- **/

// Звезда: чистый цвет оценки (без градиента), частичная заливка по оценке
const Star = ({
  ratingValue,
  color,
  fillPercentage,
  size = 28,
}) => {
  const center = 100;
  const outerRadius = 90;
  const innerRadius = outerRadius * 0.45;

  const id = useMemo(
    () => Math.random().toString(36).slice(2, 11),
    [],
  );

  const facetPaths = useMemo(() => {
    const points = [];

    for (let i = 0; i < 10; i += 1) {
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      const radius = i % 2 === 0 ? outerRadius : innerRadius;

      points.push({
        x: center + radius * Math.cos(angle),
        y: center + radius * Math.sin(angle),
      });
    }

    return points.map((point, index) => {
      const nextPoint = points[(index + 1) % 10];
      return `M ${center},${center} L ${point.x},${point.y} L ${nextPoint.x},${nextPoint.y} Z`;
    });
  }, []);

  return (
    <div
      className="relative flex items-center justify-center animate-rating-pulse"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 200 200"
        className="w-full h-full overflow-visible drop-shadow-[0_3px_5px_rgba(0,0,0,0.4)]"
      >
        <defs>
          <mask id={`starMask-${id}`}>
            <rect
              x="0"
              y="0"
              width={`${fillPercentage}%`}
              height="200"
              fill="white"
            />
          </mask>
        </defs>

        <g>
          {facetPaths.map((path, index) => (
            <React.Fragment key={`bg-${index}`}>
              <path d={path} fill={WAITING_COLOR} />
              <path
                d={path}
                fill={index % 2 === 0 ? 'white' : 'black'}
                fillOpacity={index % 2 === 0 ? 0.05 : 0.08}
              />
            </React.Fragment>
          ))}
        </g>

        {ratingValue > 0 && (
          <g mask={`url(#starMask-${id})`}>
            {facetPaths.map((path, index) => (
              <React.Fragment key={`fg-${index}`}>
                <path d={path} fill={color} />
                <path
                  d={path}
                  fill={index % 2 === 0 ? 'white' : 'black'}
                  fillOpacity={index % 2 === 0 ? 0.12 : 0.18}
                />
              </React.Fragment>
            ))}
          </g>
        )}

        <g fill="none" stroke="rgba(0,0,0,0.1)" strokeWidth="1">
          {facetPaths.map((path, index) => (
            <path key={`s-${index}`} d={path} />
          ))}
        </g>
      </svg>
    </div>
  );
};

const App = () => {
  const cardRef = React.useRef(null);

  const coverLink = 'https://t2.genius.com/unsafe/604x0/https%3A%2F%2Fimages.genius.com%2F3e49b14373c802c9f73f8097c4aa46f9.1000x1000x1.png';
  const hdStop1 = '#f06380';
  const hdStop2 = '#da3d58';
  const hdTypo = '#f7f8f6';
  const albumTitle = 'PLAY';
  const artist = 'Эда Ширана';

  const proxiedCoverLink = useMemo(() => {
    if (!coverLink) return null;

    return `https://images.weserv.nl/?url=${encodeURIComponent(
      coverLink,
    )}&default=${encodeURIComponent(coverLink)}`;
  }, [coverLink]);

  // Цвет основной части (по обложке) + автоподбор фона футера и ftTypo
  const coverColor = useCoverColor(proxiedCoverLink);

  const { ftStop1, ftStop2, ftTypo } = useMemo(
    () => buildFooterTheme({ headerStops: [hdStop1, hdStop2], mainColor: coverColor }),
    [hdStop1, hdStop2, coverColor],
  );

  const handleDownload = React.useCallback(async () => {
    if (!cardRef.current) return;

    try {
      const dataUrl = await htmlToImage.toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 3,
        backgroundColor: null,
        includeQueryParams: true,
      });

      const link = document.createElement('a');
      link.download = `${artist} - ${albumTitle}.png`.replace(/\s+/g, '_');
      link.href = dataUrl;
      link.click();
    } catch (error) {
      console.error('Ошибка экспорта:', error);
    }
  }, [artist, albumTitle]);

  const scaleMx = 1000;
  const rateArray = [914];

  const ratingValue = rateArray.length
    ? rateArray.reduce((sum, value) => sum + value, 0)
      / (rateArray.length * (scaleMx / 5))
    : null;

  const fillPercentage = ratingValue !== null
    ? (ratingValue / 5) * 100
    : 0;

  const displayRating = ratingValue !== null
    ? ratingValue.toFixed(2).replace('.', ',')
    : null;

  // Чистый интерполированный цвет оценки (общий для звезды, числа и названия тира)
  const ratingColor = ratingValue !== null
    ? getDynamicColor(ratingValue)
    : WAITING_COLOR;

  const tierLabel = ratingValue === null
    ? 'WAITING…'
    : getRankLabel(ratingValue, false);

  return (
    <div className="flex items-center justify-center min-h-screen bg-neutral-200 p-4">
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700;900&family=Orbitron:wght@400;700;900&family=Share+Tech+Mono&family=Space+Grotesk:wght@400;700;900&display=swap');

            .font-orbitron {
              font-family: 'Orbitron', sans-serif;
            }

            .font-inter {
              font-family: 'Inter', sans-serif;
            }

            .font-header {
              font-family: 'Space Grotesk', sans-serif;
            }

            .font-mono {
              font-family: 'Share Tech Mono', monospace;
            }

            @keyframes rating-pulse {
              0% { transform: scale(1); }
              50% { transform: scale(1.05); }
              100% { transform: scale(1); }
            }

            .animate-rating-pulse {
              animation: rating-pulse 2s infinite ease-in-out;
            }
          `,
        }}
      />

      <div
        ref={cardRef}
        className="w-full max-w-[450px] aspect-square flex flex-col shadow-2xl overflow-hidden relative"
      >
        {/* HEADER */}
        <div className="h-[32px] flex items-center justify-center border-b border-white/5 z-30" style={{background: `linear-gradient(to bottom, ${hdStop1 || '#fff'} 50%, ${hdStop2 || '#fff'} 100%)`}}>
        <span className="font-orbitron text-[10px] tracking-[0.45em] uppercase" 
                style={{
                    color: hdTypo || '#000',
                    fontWeight: 900,
                }}
        >
            Gianneeversary
          </span>
        </div>

        {/* VINYL SECTION */}
        <div className="flex-1 relative overflow-hidden flex flex-col justify-end items-start p-8">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage: proxiedCoverLink
                ? `url("${proxiedCoverLink}")`
                : 'none',
            }}
          />

          <div className="absolute inset-0 bg-gradient-to-tr from-black/90 via-black/30 to-transparent pointer-events-none" />

          <div className="relative z-20 text-white drop-shadow-[0_4px_6px_rgba(0,0,0,0.9)]">
            <span className="font-inter font-normal block text-[10px] tracking-[0.35em] uppercase mb-2 opacity-90">
              <span className="font-bold text-white">2 года</span> альбому
            </span>

            <h2 className="font-inter text-4xl font-black leading-none mb-3 uppercase tracking-tighter">
              {albumTitle}
            </h2>

            <p className="font-inter font-normal text-[10px] tracking-[0.3em] opacity-75 uppercase">
              ОТ <span className="font-medium">{artist}</span>
            </p>
          </div>
        </div>

        {/* FOOTER (фон собирается автоматически из хедера и/или основной части) */}
        <div
          className="h-[56px] flex items-center justify-between px-8 shrink-0 z-30"
          style={{
            background: `linear-gradient(to right, ${ftStop1} 0%, ${ftStop2} 100%)`,
          }}
        >
          <div className="flex items-center w-full">
            <div className="flex flex-col items-center justify-center min-w-[35px]">
              <Star
                ratingValue={ratingValue}
                color={ratingColor}
                fillPercentage={fillPercentage}
                size={28}
              />

              <span
                className="font-mono text-[12px] font-black tracking-tighter leading-none mt-1"
                style={{ color: ratingColor }}
              >
                {displayRating}
              </span>
            </div>

            <div
              className="flex flex-col items-center justify-center flex-1"
              style={{ opacity: FOOTER_LABEL_OPACITY }}
            >
              <span
                className="font-orbitron text-[7px] tracking-[0.3em] font-black uppercase"
                style={{ color: ftTypo }}
              >
                RELEASE
              </span>
              <span
                className="font-orbitron text-[7px] tracking-[0.3em] font-black uppercase mt-1 leading-none"
                style={{ color: ftTypo }}
              >
                RANK
              </span>
            </div>

            <div className="flex items-center justify-end min-w-[60px]">
              <span
                className="font-orbitron text-xl font-black tracking-tighter uppercase"
                style={{ color: ratingColor }}
              >
                {tierLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="h-2 w-full bg-neutral-950 shrink-0 z-30" />
      </div>

      {/* Вызовите handleDownload из кнопки или другого элемента интерфейса,
          если нужно экспортировать карточку в PNG. */}
    </div>
  );
};

export default App;
