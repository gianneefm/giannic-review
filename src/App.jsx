import React, { useMemo } from 'react';
import * as htmlToImage from 'html-to-image';

/** --- ЦВЕТОВАЯ СХЕМА ОЦЕНОК (из FRESH PACK O'FLOW) --- **/

const SEASON_COLORS = {
  TOP:  { bgColor: '#0b6b3a', rowBgColor: '#8fe6b4', listBgColor: '#074023' },
  POP:  { bgColor: '#3f8f4a', rowBgColor: '#b3e6b9', listBgColor: '#26562c' },
  MOP:  { bgColor: '#d4a017', rowBgColor: '#f5dc90', listBgColor: '#7f600e' },
  FLOP: { bgColor: '#c2571a', rowBgColor: '#f0b48f', listBgColor: '#743410' },
  STOP: { bgColor: '#b3122b', rowBgColor: '#f4929f', listBgColor: '#6b0b1a' },
};

const REGULAR_COLORS = {
  TOP:  { bgColor: '#0d634b', rowBgColor: '#8ee6ce', listBgColor: '#083b2d' },
  POP:  { bgColor: '#88b407', rowBgColor: '#daeea0', listBgColor: '#526c04' },
  MOP:  { bgColor: '#F59E0B', rowBgColor: '#fad38f', listBgColor: '#c98208' },
  FLOP: { bgColor: '#c2571a', rowBgColor: '#f0b48f', listBgColor: '#743410' },
  STOP: { bgColor: '#e75151', rowBgColor: '#f49494', listBgColor: '#8b3131' },
};

// Какую палитру использовать (REGULAR_COLORS или SEASON_COLORS)
const ACTIVE_TIER_COLORS = REGULAR_COLORS;

const WAITING_COLOR = '#b0afac';

// Порядок тиров от низшего к высшему
const CARD_COLOR_ORDER = ['STOP', 'FLOP', 'MOP', 'POP', 'TOP'];

// Диапазоны оценок тиров (среднее по тиру = середина диапазона)
const TIER_SCORE_RANGES = {
  TOP: [4.5, 5],
  POP: [3.75, 4.5],
  MOP: [2.5, 3.75],
  FLOP: [1, 2.5],
  STOP: [0, 1],
};

/** --- ШРИФТ МЕТАДАННЫХ РЕЛИЗА (как в FRESH PACK O'FLOW) --- **/

// Inter: кириллица + латиница, капительное начертание через font-variant-caps
const META_FONT_FAMILY = "'Inter', sans-serif";
const META_TITLE_WEIGHT = 900;
const META_ARTIST_WEIGHT = 500;
const META_LETTER_SPACING = '0.04em';

const getMetaTextStyle = (weight) => ({
  fontFamily: META_FONT_FAMILY,
  fontWeight: weight,
  fontVariantCaps: 'small-caps',
  fontSynthesis: 'small-caps',
  letterSpacing: META_LETTER_SPACING,
});

/** --- UTILS --- **/

/**
 * Вспомогательная функция для смешивания HEX-цветов.
 */
const interpolateColor = (color1, color2, factor) => {
  if (!color1 || !color2) return "#b0afac";
  const hex = (c) => parseInt(c.replace('#', ''), 16);
  const r1 = (hex(color1) >> 16) & 255, g1 = (hex(color1) >> 8) & 255, b1 = hex(color1) & 255;
  const r2 = (hex(color2) >> 16) & 255, g2 = (hex(color2) >> 8) & 255, b2 = hex(color2) & 255;
  
  const r = Math.round(r1 + factor * (r2 - r1));
  const g = Math.round(g1 + factor * (g2 - g1));
  const b = Math.round(b1 + factor * (b2 - b1));
  
  const toHex = (n) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

const isHex = (color) => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color);

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const hexToRgb = (hex) => {
  const int = parseInt(hex.replace('#', ''), 16);
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
};

const rgbToHex = (r, g, b) => {
  const toHex = (value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

// Преобразует HEX (#RRGGBB) в HSL объект
const hexToHSL = (hex) => {
  let r = parseInt(hex.slice(1, 3), 16) / 255;
  let g = parseInt(hex.slice(3, 5), 16) / 255;
  let b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;

  if (max === min) {
    h = s = 0; 
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
};

// Преобразует HSL обратно в HEX строку
const hslToHex = (h, s, l) => {
  l /= 100;
  const a = s * Math.min(l, 1 - l) / 100;
  const f = n => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
};

const adjustColor = (hex, lOffset, sOffset = 0) => {
  let { h, s, l } = hexToHSL(hex);
  
  // Если базовый цвет уже тёмный (L < 25), мы уменьшаем интенсивность 
  // отрицательного смещения, чтобы сохранить цветовой тон в тенях.
  let calculatedLOffset = lOffset;
  if (l < 25 && lOffset < 0) {
    calculatedLOffset = lOffset * (l / 35); // Смягчаем эффект затемнения
  }

  s = Math.max(0, Math.min(100, s + sOffset));
  
  // Ограничиваем L в диапазоне 5-95%, чтобы избежать "провала" в 
  // абсолютно чёрный (#000) или абсолютно белый (#fff) цвета.
  l = Math.max(5, Math.min(95, l + calculatedLOffset));
  
  return hslToHex(h, s, l);
}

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

// Градиент с любым количеством контрольных точек (равномерно распределены)
const toGradient = (direction, stops) => {
  const steps = (stops.length - 1) || 1;
  return `linear-gradient(${direction}, ${stops
    .map((color, i) => `${color} ${Math.round((i / steps) * 100)}%`)
    .join(', ')})`;
};

/** --- ЦВЕТ ОЦЕНКИ --- **/

const getRankLabel = (score, isNA) => (
  isNA ? 'N/A'
    : score >= 4.5 ? 'TOP'
      : score >= 3.75 ? 'POP'
        : score >= 2.5 ? 'MOP'
          : score >= 1 ? 'FLOP'
            : 'STOP'
);

// Цвет тира: середина между bgColor и rowBgColor (как в карточках FRESH PACK O'FLOW)
const getTierAccent = (tierColors) => (
  interpolateColor(tierColors.bgColor, tierColors.rowBgColor, 0.5)
);

// Среднее значение по тиру (середина его диапазона оценок)
const getTierAverage = (label) => {
  const [min, max] = TIER_SCORE_RANGES[label];
  return (min + max) / 2;
};

// Максимальная из доступных насыщенность.
// Пределы: средняя насыщенность по listBgColor (низ) и по bgColor (верх) всех тиров;
// интервал делится на 5 равных промежутков, берётся середина верхнего из них
// (так как категории заполненности тира в карточке нет, используется самое верхнее значение).
const SATURATION_STEPS = 5;

const getMaxTierSaturation = (colors) => {
  const tiers = Object.values(colors);
  const average = (key) => tiers.reduce((acc, t) => acc + hexToHSL(t[key]).s, 0) / tiers.length;
  const min = average('listBgColor');
  const max = average('bgColor');
  return min + (max - min) * (1 - 0.5 / SATURATION_STEPS);
};

const MAX_RATING_SATURATION = getMaxTierSaturation(ACTIVE_TIER_COLORS);

// Цвет оценки (звезда, числовая и текстовая метки):
// - оценка ниже среднего по тиру: смесь текущего и ПРЕДЫДУЩЕГО тира
//   в отношении percentage % текущего / (100 - percentage) % предыдущего;
// - оценка выше среднего: то же, но со СЛЕДУЮЩИМ тиром;
// - оценка в точности равна среднему: чистый цвет текущего тира;
// где percentage = ratingValue / 5 * 100.
// Если соседнего тира нет (STOP ниже среднего, TOP выше среднего), цвет чистый.
// К результату применяется максимальная из доступных насыщенность.
const getRatingColor = (score) => {
  const value = clamp(score, 0, 5);
  const label = getRankLabel(value, false);
  const index = CARD_COLOR_ORDER.indexOf(label);
  const accent = (i) => getTierAccent(ACTIVE_TIER_COLORS[CARD_COLOR_ORDER[i]]);

  const current = accent(index);
  const average = getTierAverage(label);
  const percentage = (value / 5) * 100;

  let mixed = current;
  if (Math.abs(value - average) < 1e-9) {
    mixed = current;
  } else if (value < average && index > 0) {
    mixed = interpolateColor(accent(index - 1), current, percentage / 100);
  } else if (value > average && index < CARD_COLOR_ORDER.length - 1) {
    mixed = interpolateColor(accent(index + 1), current, percentage / 100);
  }

  const { h, l } = hexToHSL(mixed);
  return hslToHex(h, MAX_RATING_SATURATION, l);
};

/** --- ЦВЕТА ИЗ ОБЛОЖКИ --- **/

// Извлекает из картинки доминирующий цвет, яркий акцентный цвет и тёмный (теневой) цвет
const extractCoverPalette = (img) => {
  const SIZE = 48;
  const BINS = 12;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, SIZE, SIZE);
  const { data } = ctx.getImageData(0, 0, SIZE, SIZE);

  const bins = Array.from({ length: BINS }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  let totalW = 0;
  let count = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  const shadow = { w: 0, r: 0, g: 0, b: 0 };

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    count += 1;
    sumR += r;
    sumG += g;
    sumB += b;

    const { h, s, l } = hexToHSL(rgbToHex(r, g, b));
    const chroma = (s / 100) * (1 - Math.abs((2 * l) / 100 - 1));
    const bin = bins[Math.floor(h / (360 / BINS)) % BINS];
    bin.w += chroma;
    bin.r += r * chroma;
    bin.g += g * chroma;
    bin.b += b * chroma;
    totalW += chroma;

    if (l > 8 && l < 38 && s > 15) {
      const sw = s / 100;
      shadow.w += sw;
      shadow.r += r * sw;
      shadow.g += g * sw;
      shadow.b += b * sw;
    }
  }

  if (!count) return null;

  const mean = rgbToHex(sumR / count, sumG / count, sumB / count);

  // Практически монохромная обложка
  if (totalW < count * 0.04) {
    return { dominant: mean, accent: mean, accentDistinct: false, deep: mean };
  }

  const binColor = (bin) => rgbToHex(bin.r / bin.w, bin.g / bin.w, bin.b / bin.w);

  let dominantIndex = 0;
  bins.forEach((bin, index) => {
    if (bin.w > bins[dominantIndex].w) dominantIndex = index;
  });
  const dominantBin = bins[dominantIndex];
  const dominant = binColor(dominantBin);

  // Акцент: самая весомая группа, не совпадающая с доминирующей и её соседями по кругу оттенков
  let accentIndex = -1;
  bins.forEach((bin, index) => {
    const distance = Math.min(
      Math.abs(index - dominantIndex),
      BINS - Math.abs(index - dominantIndex),
    );
    if (distance < 2 || bin.w <= 0) return;
    if (accentIndex === -1 || bin.w > bins[accentIndex].w) accentIndex = index;
  });

  const accentDistinct = accentIndex !== -1 && bins[accentIndex].w >= dominantBin.w * 0.25;
  const accent = accentDistinct ? binColor(bins[accentIndex]) : dominant;

  const deep = shadow.w > count * 0.02
    ? rgbToHex(shadow.r / shadow.w, shadow.g / shadow.w, shadow.b / shadow.w)
    : dominant;

  return { dominant, accent, accentDistinct, deep };
};

// Роли цветов:
// - центральная часть: оттенки доминирующего цвета (от светлого к тёмному)
// - хедер: оттенки яркого акцентного цвета
// - винил: тёмный глубокий цвет
const buildCoverTheme = ({ dominant, accent, accentDistinct, deep }) => {
  const d = hexToHSL(dominant);
  const a = hexToHSL(accent);
  const v = hexToHSL(deep);
  const chromatic = d.s >= 8;

  const bgSaturation = chromatic ? clamp(d.s, 25, 70) : d.s;
  const bgStops = [62, 48, 34].map((l) => hslToHex(d.h, bgSaturation, l));

  const accentHue = accentDistinct ? a.h : (a.h + 30) % 360;
  const accentSaturation = chromatic ? clamp(Math.max(a.s, 60), 60, 90) : a.s;
  const hdStops = [58, 50, 42].map((l) => hslToHex(accentHue, accentSaturation, l));

  const vinyl = hslToHex(v.h, chromatic ? clamp(v.s, 15, 55) : v.s, 14);

  return { bgStops, hdStops, vinyl };
};

// Загружает картинку и извлекает палитру. isReady = false, пока палитра считается.
const useCoverPalette = (src) => {
  const [state, setState] = React.useState({ src: null, palette: null });

  React.useEffect(() => {
    if (!src) {
      setState({ src: null, palette: null });
      return undefined;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      if (cancelled) return;
      try {
        setState({ src, palette: extractCoverPalette(img) });
      } catch (err) {
        console.error('Не удалось прочитать цвета обложки', err);
        setState({ src, palette: null });
      }
    };
    img.onerror = () => {
      if (!cancelled) setState({ src, palette: null });
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [src]);

  const isCurrent = state.src === src;
  return {
    palette: isCurrent ? state.palette : null,
    isReady: !src || isCurrent,
  };
};

// Цвет текста хедера: светлый или тёмный (оттенок хедера) с лучшим контрастом
const pickHeaderTypo = (stops) => {
  const { h } = hexToHSL(stops[Math.floor(stops.length / 2)]);
  const light = hslToHex(h, 25, 96);
  const dark = hslToHex(h, 45, 9);
  const minContrast = (color) => Math.min(...stops.map((stop) => contrastRatio(color, stop)));
  return minContrast(light) >= minContrast(dark) ? light : dark;
};

// Ручные значения (если заданы) имеют приоритет над цветами из обложки
const resolveStops = (manual, derived) => {
  const valid = manual.filter(isHex);
  if (valid.length >= 2) return valid;
  if (valid.length === 1) return [valid[0], valid[0]];
  return derived ?? ['#FFFFFF', '#FFFFFF'];
};

/** --- АВТОСБОРКА ФОНА ФУТЕРА --- **/

// На чём основан фон футера: 'header' | 'main' | 'both'
const FOOTER_BASIS = 'both';

// Минимальный контраст любого цвета оценки (и серого "пустого" цвета) с фоном футера
const FOOTER_MIN_CONTRAST = 4.5;

// Яркость стопов фона (до проверки контраста) и ограничения
const FOOTER_START_LIGHTNESS = 16;
const FOOTER_END_LIGHTNESS = 9;
const FOOTER_MIN_LIGHTNESS = 3;
const FOOTER_MAX_SATURATION = 45;

// Подпись RELEASE / RANK
const FOOTER_LABEL_OPACITY = 0.6;
const FOOTER_LABEL_MIN_CONTRAST = 4.5;

// Все цвета, которые могут появиться у звезды, числа и названия тира
const PALETTE_SAMPLES = (() => {
  const samples = [WAITING_COLOR];
  for (let score = 0; score <= 5.0001; score += 0.05) {
    samples.push(getRatingColor(Math.min(score, 5)));
  }
  return samples;
})();

const getMinPaletteContrast = (background) => (
  PALETTE_SAMPLES.reduce((min, color) => Math.min(min, contrastRatio(color, background)), Infinity)
);

// Тёмный стоп фона: оттенок источника, ограниченная насыщенность,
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

// Цвет подписи (ftTypo): оттенок фона, яркость подбирается так, чтобы
// с учётом прозрачности подписи контраст со ВСЕМИ стопами был достаточным.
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

// Источники цвета фона футера: [левый стоп, правый стоп].
// Списки идут от нижнего стопа (ближе к футеру) к верхнему.
const getFooterSources = (mode, headerStops, mainStops) => {
  const headerList = [...headerStops].reverse().filter(isHex);
  const mainList = [...mainStops].reverse().filter(isHex);
  const any = headerList[0] ?? mainList[0] ?? '#FFFFFF';
  const ends = (list) => [list[0] ?? any, list[list.length - 1] ?? any];

  if (mode === 'header') return ends(headerList);
  if (mode === 'main') return ends(mainList);
  return [mainList[0] ?? any, headerList[0] ?? any];
};

const buildFooterTheme = ({ header, main }) => {
  const [startSource, endSource] = getFooterSources(FOOTER_BASIS, header, main);
  const ftStop1 = fitFooterStop(startSource, FOOTER_START_LIGHTNESS);
  const ftStop2 = fitFooterStop(endSource, FOOTER_END_LIGHTNESS);
  const ftTypo = pickFooterTypo([ftStop1, ftStop2], startSource);
  return { ftStop1, ftStop2, ftTypo };
};

/** --- COMPONENTS --- **/

// Звезда: чистый цвет оценки (без градиента), частичная заливка по оценке
const Star = ({ 
  ratingValue, 
  color,
  fillPercentage,
  size = 28 
}) => {
  const center = 100;
  const outerRadius = 90;
  const innerRadius = outerRadius * 0.45;
  const id = useMemo(() => Math.random().toString(36).substr(2, 9), []);

  const facetPaths = useMemo(() => {
    const points = [];
    for (let i = 0; i < 10; i++) {
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      const radius = i % 2 === 0 ? outerRadius : innerRadius;
      points.push({ x: center + radius * Math.cos(angle), y: center + radius * Math.sin(angle) });
    }
    return points.map((p, i) => {
      const nextP = points[(i + 1) % 10];
      return `M ${center},${center} L ${p.x},${p.y} L ${nextP.x},${nextP.y} Z`;
    });
  }, []);

  return (
    <div className="relative flex items-center justify-center animate-rating-pulse" style={{ width: size, height: size }}>
      <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible drop-shadow-[0_3px_5px_rgba(0,0,0,0.4)]">
        <defs>
          <mask id={`starMask-${id}`}>
            <rect x="0" y="0" width={`${fillPercentage}%`} height="200" fill="white" />
          </mask>
        </defs>
        <g>
          {facetPaths.map((d, i) => (
            <React.Fragment key={`bg-${i}`}>
              <path d={d} fill={WAITING_COLOR} />
              <path d={d} fill={i % 2 === 0 ? "white" : "black"} fillOpacity={i % 2 === 0 ? 0.05 : 0.08} />
            </React.Fragment>
          ))}
        </g>
        {ratingValue > 0 && (
          <g mask={`url(#starMask-${id})`}>
            {facetPaths.map((d, i) => (
              <React.Fragment key={`fg-${i}`}>
                <path d={d} fill={color} />
                <path d={d} fill={i % 2 === 0 ? "white" : "black"} fillOpacity={i % 2 === 0 ? 0.12 : 0.18} />
              </React.Fragment>
            ))}
          </g>
        )}
        <g fill="none" stroke="rgba(0,0,0,0.1)" strokeWidth="1">
           {facetPaths.map((d, i) => <path key={`s-${i}`} d={d} />)}
        </g>
      </svg>
    </div>
  );
};

const App = () => {
  const cardRef = React.useRef(null);
  const fileInputRef = React.useRef(null);

    const coverLink = '';

    // Ручные значения (необязательно): если заданы, имеют приоритет над цветами из обложки
    const vinylColor = '';
    
    const hdStop1 = '';
    const hdStop2 =  '';
    const hdTypo = '';
   
    const bgStop1 =  '';
    const bgStop2 = '';

    const albumTitle = '';
    const artist = '';

    // Локальная обложка, выбранная пользователем (data URL)
    const [localCover, setLocalCover] = React.useState(null);

    const proxiedCoverLink = useMemo(() => {
  if (!coverLink) return null;
  return `https://images.weserv.nl/?url=${encodeURIComponent(coverLink)}&default=${encodeURIComponent(coverLink)}`;
}, [coverLink]);

    const activeCover = localCover || proxiedCoverLink;

    // Цвета из обложки
    const { palette, isReady: isPaletteReady } = useCoverPalette(activeCover);
    const coverTheme = useMemo(() => (palette ? buildCoverTheme(palette) : null), [palette]);

    const hdStops = useMemo(
      () => resolveStops([hdStop1, hdStop2], coverTheme?.hdStops),
      [hdStop1, hdStop2, coverTheme],
    );
    const bgStops = useMemo(
      () => resolveStops([bgStop1, bgStop2], coverTheme?.bgStops),
      [bgStop1, bgStop2, coverTheme],
    );
    const vinyl = isHex(vinylColor) ? vinylColor : (coverTheme?.vinyl ?? '');
    const headerTypo = useMemo(
      () => (isHex(hdTypo) ? hdTypo : pickHeaderTypo(hdStops)),
      [hdTypo, hdStops],
    );

    // Фон футера (ftStop1, ftStop2) и цвет его подписи (ftTypo) подбираются автоматически
    // на основе хедера и/или основной части
    const { ftStop1, ftStop2, ftTypo } = useMemo(
      () => buildFooterTheme({ header: hdStops, main: bgStops }),
      [hdStops, bgStops],
    );

    const hdLastStop = hdStops[hdStops.length - 1];

    const handleCoverFile = (e) => {
      const file = e.target.files?.[0];
      if (file && file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => setLocalCover(reader.result);
        reader.readAsDataURL(file);
      }
      e.target.value = '';
    };

    const handleDownload = React.useCallback(async () => {
  if (cardRef.current === null || !isPaletteReady) return;
  try {
    // Дожидаемся загрузки шрифтов, чтобы в PNG не попал запасной шрифт
    if (document.fonts?.load) {
      await Promise.all([
        document.fonts.load("900 1em 'Inter'", 'AaБб'),
        document.fonts.load("500 1em 'Inter'", 'AaБб'),
        document.fonts.load("900 1em 'Orbitron'", 'Aa'),
        document.fonts.load("400 1em 'Share Tech Mono'", '0123456789'),
      ]).catch(() => {});
    }
    if (document.fonts?.ready) await document.fonts.ready;

    const dataUrl = await htmlToImage.toPng(cardRef.current, {
      cacheBust: true,
      pixelRatio: 3,
      backgroundColor: null,
       includeQueryParams: true
    });
    const link = document.createElement('a');
    link.download = `${artist} - ${albumTitle}.png`.replace(/\s+/g, '_');
    link.href = dataUrl;
    link.click();
  } catch (err) {
    console.error('Ошибка экспорта:', err);
  }
}, [artist, albumTitle, isPaletteReady]); 

    const scaleMx = 1000;
    const rateArray = [];
    const ratingValue = !rateArray.length ? null : rateArray.reduce((sum, value) => sum + value, 0) / (rateArray.length * (scaleMx / 5));

  const fillPercentage = ratingValue !== null ? (ratingValue / 5) * 100 : 0;
  const displayRating = ratingValue !== null ? ratingValue.toFixed(2).replace('.', ',') : null;

  // Цвет оценки (общий для звезды, числа и названия тира)
  const ratingColor = ratingValue !== null ? getRatingColor(ratingValue) : WAITING_COLOR;
  const tierLabel = ratingValue === null ? 'WAITING…' : getRankLabel(ratingValue, false);

  return (
    <div className="flex items-center justify-center min-h-screen bg-neutral-200 p-4">
      {/* Интеграция шрифтов Orbitron, Share Tech Mono и Inter (метаданные релиза) */}
      <style dangerouslySetInnerHTML={{__html: `
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Share+Tech+Mono&family=Inter:wght@500;900&display=swap');
        .font-orbitron {
          font-family: 'Orbitron', sans-serif;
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
      `}} />

      {/* Скрытое поле выбора локальной обложки (открывается кликом по яблоку винила) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleCoverFile}
      />

      <div ref={cardRef} className="w-full max-w-[450px] aspect-square flex flex-col shadow-2xl overflow-hidden relative">
        {/* HEADER */}
        <div className="h-[32px] flex items-center justify-between pr-6 shrink-0 z-30 text-black"
              style={{
                borderBottom: `${(hexToHSL(hdLastStop).l < 20 && hexToHSL(ftStop1).l < 20 ? '1px solid #ffffff1a' : 'none')}`,
                background: toGradient('to bottom', hdStops)
              }}>
          {/* Блок от левого края карточки до первой точки: заголовок по центру */}
          <div className="flex-1 flex items-center justify-center">
            <span className="font-orbitron text-[10px] tracking-[0.45em] text-black font-black uppercase"
                  style={{
                    color: headerTypo,
                    // компенсация хвостового интервала после последней буквы,
                    // чтобы текст был по центру визуально
                    paddingLeft: '0.45em'
                  }}>GIANNIC REVIEW</span>
          </div>
          <div className="flex space-x-1 shrink-0">
            <div className="w-1.5 h-1.5 rounded-full" style={{background: '#0A3A4A'}}/>
        <div className="w-1.5 h-1.5 rounded-full bg-neutral-300" style={{background: interpolateColor(interpolateColor('#0A3A4A', '#F0F3F4', 0.5), interpolateColor(bgStops[0], bgStops[bgStops.length - 1], 0.5), 0.5)}}/>
            <div className="w-1.5 h-1.5 rounded-full border border-neutral-200" style={{background: '#F0F3F4'}}/>
          </div>
        </div>

        {/* VINYL SECTION */}
        <div className="flex-1 flex flex-col items-center justify-center relative overflow-hidden" 
              style={{
                background: toGradient('to bottom', bgStops)
        }}>
          <div className="relative w-[80%] aspect-square z-10 flex items-center justify-center">
            
            {/* Глубокая тень */}
            <div className="absolute inset-2 rounded-full shadow-[0_30px_60px_-5px_rgba(0,0,0,1)]"></div>
            
            {/* Диск (Vinyl Container) */}
            <div className="absolute inset-0 rounded-full vinyl-base border-[3px] border-black/40 overflow-hidden shadow-inner">
              <div className="absolute inset-0" 
                  style={{
                    background: `radial-gradient(circle, ${adjustColor(vinyl || '#FFFFFF', -30, -10)} 0%, ${vinyl || '#FFFFFF'} 60%, ${adjustColor(vinyl || '#FFFFFF', 5, 5)} 100%)`
                }}/>
              <div className="absolute inset-0 rounded-full border border-white/5" />
              <div className="absolute inset-0 opacity-20" 
      style={{
        background: `repeating-radial-gradient(
          circle at center,
          transparent 0,
          transparent 2px,
          ${interpolateColor(vinyl, '#FFFFFF', 0.1)} 2.5px,
          transparent 3px
        )`
      }} />

  <div className="absolute inset-0 rounded-full border border-white/5" />
              {/* Яблоко (Central Album Cover): клик открывает выбор локального изображения */}
              <div
                className="absolute inset-[18%] rounded-full border-[3px] border-[#13110f] flex items-center justify-center shadow-[0_0_30px_rgba(0,0,0,0.8)] z-20 overflow-hidden cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <img 
  src={activeCover || undefined} 
  alt="Cover"
  crossOrigin="anonymous" 
  className="absolute inset-0 w-full h-full object-cover"
  style={{ display: activeCover ? 'block' : 'none' }}
/>
{!activeCover && <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-indigo-600" />}
                
                {/* Центральное отверстие (Central Hole): клик скачивает карточку */}
                <div className="relative w-6 h-6 rounded-full border border-black/20 shadow-inner flex items-center justify-center z-30"
                      style={{
                        backgroundColor: vinyl ? vinyl : '#FFFFFF'
                      }}>
                        <button 
                        onClick={(e) => { e.stopPropagation(); handleDownload(); }}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-50"
                        title="Скачать карточку"
                      />
                  <div className="w-1.5 h-1.5 bg-neutral-300 rounded-full opacity-50" />
                </div>
              </div>
            </div>
          </div>

          {/* Текстовая подложка: метаданные релиза (Inter, капительное начертание, как в FRESH PACK O'FLOW) */}
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-end pb-8 px-8 pointer-events-none text-center">
            <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/95 via-black/50 to-transparent backdrop-blur-[0.5px]" />
            
            <h2 className="relative w-full text-2xl text-white leading-tight break-words drop-shadow-[0_4px_6px_rgba(0,0,0,0.8)]"
                style={getMetaTextStyle(META_TITLE_WEIGHT)}>
              {albumTitle ? albumTitle : 'Album Title'}
            </h2>
            <h3 className="relative w-full text-sm text-white leading-tight break-words mt-1 opacity-80"
                style={getMetaTextStyle(META_ARTIST_WEIGHT)}>
              {artist ? artist : 'Artist Name'}
            </h3>
          </div>
        </div>

        {/* FOOTER (фон собирается автоматически из хедера и/или основной части) */}
        <div className="h-[56px] flex items-center justify-between px-8 shrink-0 z-30"
              style={{
                borderTop: `${hexToHSL(ftStop1).l < 20 ? '1px solid #ffffff1a' : 'none'}`,
                background: `linear-gradient(to right, ${ftStop1} 0%, ${ftStop2} 100%)`
              }}
        >
          <div className="flex items-center w-full">
            {/* Секция со звездой и рейтингом */}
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

            {/* RELEASE RANK - Strictly positioned between star and tier label */}
            <div className="flex flex-col items-center justify-center flex-1"
                 style={{ opacity: FOOTER_LABEL_OPACITY }}>
              <span className="font-orbitron text-[7px] tracking-[0.3em] font-black uppercase"
                    style={{
                      color: ftTypo
                    }}>RELEASE</span>
              <span className="font-orbitron text-[7px] tracking-[0.3em] font-black uppercase mt-1 leading-none"
                    style={{
                      color: ftTypo
                    }}>RANK</span>
            </div>

            {/* Tier label section with Orbitron font and pure interpolated color */}
            <div className="flex items-center justify-end min-w-[60px]">
              <span 
                className="font-orbitron text-xl font-black tracking-tighter uppercase"
                style={{ color: ratingColor }}>
                {tierLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="h-2 w-full bg-neutral-950 shrink-0 z-30"></div>
      </div>
    </div>
  );
};

export default App;
