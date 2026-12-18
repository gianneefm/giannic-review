import React, { useMemo, useId, useRef, useState } from 'react';
import { Star, TrendingUp, Minus, TrendingDown, XCircle, Plus, X, Edit2, Trash2, AlertTriangle, Crown, Pencil, Check, ListOrdered, Snowflake, Medal, Award, ChevronDown } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Sector } from 'recharts';
import { toPng } from 'html-to-image';

const SEASON_COLORS = {
  TOP:  { bgColor: "#0b6b3a", rowBgColor: "#8fe6b4", listBgColor: "#074023" },
  POP:  { bgColor: "#3f8f4a", rowBgColor: "#b3e6b9", listBgColor: "#26562c" },
  MOP:  { bgColor: "#d4a017", rowBgColor: "#f5dc90", listBgColor: "#7f600e" },
  FLOP: { bgColor: "#c2571a", rowBgColor: "#f0b48f", listBgColor: "#743410" },
  STOP: { bgColor: "#b3122b", rowBgColor: "#f4929f", listBgColor: "#6b0b1a" },
};

const REGULAR_COLORS = {
  TOP:  { bgColor: "#0d634b", rowBgColor: "#8ee6ce", listBgColor: "#083b2d" },
  POP:  { bgColor: "#88b407", rowBgColor: "#daeea0", listBgColor: "#526c04" },
  MOP:  { bgColor: "#F59E0B", rowBgColor: "#fad38f", listBgColor: "#c98208" },
  FLOP: { bgColor: "#c2571a", rowBgColor: "#f0b48f", listBgColor: "#743410" },
  STOP: { bgColor: "#e75151", rowBgColor: "#f49494", listBgColor: "#8b3131" },
};

const TIER_META = [
  { label: "TOP",  icon: Star,         textColorClass: "text-white" },
  { label: "POP",  icon: TrendingUp,   textColorClass: "text-white" },
  { label: "MOP",  icon: Minus,        textColorClass: "text-white" },
  { label: "FLOP", icon: TrendingDown, textColorClass: "text-white" },
  { label: "STOP", icon: XCircle,      textColorClass: "text-white" },
];

const buildTiers = (colors) => TIER_META.map(t => ({ ...t, ...colors[t.label] }));

let tierBase = buildTiers(REGULAR_COLORS);

const NOP_TIER = { label: "NOP", icon: null, bgColor: "#585855", rowBgColor: "#b0afac", textColorClass: "text-white", isNop: true };

const tierScoreRanges = {
  TOP: [4.5, 5],
  POP: [3.75, 4.5],
  MOP: [2.5, 3.75],
  FLOP: [1, 2.5],
  STOP: [0, 1],
};

const getRankLabel = (score, isNA) => isNA ? "N/A" : score >= 4.5 ? "TOP" : score >= 3.75 ? "POP" : score >= 2.5 ? "MOP" : score >= 1 ? "FLOP" : "STOP";

const getTierAccent = (tier) => interpolateColor(tier.bgColor, tier.rowBgColor, 0.5);

const getTierBlend = (score, label, getColor) => {
  const index = tierBase.findIndex(t => t.label === label);
  const tier = tierBase[index];
  const [min, max] = tierScoreRanges[label];
  const mid = (min + max) / 2;
  const clamped = Math.max(min, Math.min(max, score));
  const neighbor = clamped < mid ? tierBase[index + 1] : tierBase[index - 1];
  if (!neighbor || clamped === mid) return getColor(tier);
  return interpolateColor(getColor(tier), getColor(neighbor), Math.abs(clamped - mid) / (max - min));
};

const APP_FONT_FAMILY = "'Inter', sans-serif";
const FONT_LINK_ID = 'app-inter-font';
const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap';

const META_TITLE_WEIGHT = 900;
const META_ARTIST_WEIGHT = 500;
const META_TYPE_WEIGHT = 900;
const META_TYPE_OPACITY = 0.6;

const META_LETTER_SPACING = '0.04em';
const CAPTION_LETTER_SPACING = '0.04em';

const getMetaTextStyle = (weight) => ({
  fontFamily: APP_FONT_FAMILY,
  fontWeight: weight,
  fontVariantCaps: 'small-caps',
  fontSynthesis: 'small-caps',
  letterSpacing: META_LETTER_SPACING,
});

const RELEASE_TYPES = [
  { value: 'Single', suffix: 'Single' },
  { value: 'Maxi-Single', suffix: 'Maxi-Single' },
  { value: 'EP', suffix: 'EP' },
  { value: 'LP', suffix: null },
];
const DEFAULT_RELEASE_TYPE = 'LP';
const isValidReleaseType = (value) => RELEASE_TYPES.some(t => t.value === value);
const getTypeSuffix = (type) => RELEASE_TYPES.find(t => t.value === type)?.suffix ?? null;

const FONT_CSS = `
  :root { --app-font: ${APP_FONT_FAMILY}; --header-date-size: 1.125rem; }
  @media (min-width: 640px) { :root { --header-date-size: 1.5rem; } }
  html, body, #root, button, input, textarea, select, .font-sans, svg text, svg tspan {
    font-family: var(--app-font) !important;
  }
  input.meta-input, select.meta-input {
    font-family: var(--app-font) !important;
    font-variant-caps: small-caps;
    font-synthesis: small-caps;
  }
  select.meta-input option {
    background: #111;
    color: #fff;
  }
  html, body {
    font-synthesis: none;
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
  }
`;

const useAppFont = () => {
  React.useEffect(() => {
    if (document.getElementById(FONT_LINK_ID)) return;
    const preconnect1 = document.createElement('link');
    preconnect1.rel = 'preconnect';
    preconnect1.href = 'https://fonts.googleapis.com';
    const preconnect2 = document.createElement('link');
    preconnect2.rel = 'preconnect';
    preconnect2.href = 'https://fonts.gstatic.com';
    preconnect2.crossOrigin = 'anonymous';
    const link = document.createElement('link');
    link.id = FONT_LINK_ID;
    link.rel = 'stylesheet';
    link.href = FONT_HREF;
    document.head.append(preconnect1, preconnect2, link);
  }, []);
};

const EXPORT_TARGET_WIDTH = 3840;
const EXPORT_MAX_PIXELS = 80_000_000;
const EXPORT_MAX_SIDE = 16384;

const getExportPixelRatio = (element) => {
  const w = Math.max(1, element.offsetWidth);
  const h = Math.max(1, element.offsetHeight);
  const byWidth = EXPORT_TARGET_WIDTH / w;
  const byArea = Math.sqrt(EXPORT_MAX_PIXELS / (w * h));
  const bySide = EXPORT_MAX_SIDE / Math.max(w, h);
  return Math.max(1, Math.min(byWidth, byArea, bySide));
};

const exportElement = async (ref, fileName) => {
  if (!ref.current) return;
  try {
    if (document.fonts?.load) {
      await Promise.all([
        document.fonts.load("900 1em 'Inter'", 'AaБб'),
        document.fonts.load("500 1em 'Inter'", 'AaБб'),
        document.fonts.load("400 1em 'Inter'", 'AaБб'),
      ]).catch(() => {});
    }
    if (document.fonts?.ready) await document.fonts.ready;
    const dataUrl = await toPng(ref.current, {
      quality: 1, pixelRatio: getExportPixelRatio(ref.current), backgroundColor: '#000000', cacheBust: true, skipFonts: false,
    });
    const link = document.createElement('a');
    link.download = `${fileName}.png`;
    link.href = dataUrl;
    link.click();
  } catch (err) {
    console.error('Export failed', err);
  }
};

const getWeekNumber = (date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
};

const getWeekDates = (date) => {
  const d = new Date(date);
  const dayOfWeek = d.getDay();
  const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const startDate = new Date(d);
  startDate.setDate(d.getDate() + diff);
  const endDate = new Date(startDate);
  endDate.setDate(startDate.getDate() + 6);
  return { startDate, endDate };
};

const formatWeekDateRange = (startDate, endDate) => {
  const startMonth = startDate.toLocaleDateString('en-US', { month: 'short' });
  const endMonth = endDate.toLocaleDateString('en-US', { month: 'short' });
  const startYear = startDate.getFullYear();
  const endYear = endDate.getFullYear();
  if (startYear !== endYear) {
    return `${startMonth} ${startDate.getDate()}, ${startYear} – ${endMonth} ${endDate.getDate()}, ${endYear}`;
  }
  return startDate.getMonth() === endDate.getMonth()
    ? `${startMonth} ${startDate.getDate()} – ${endDate.getDate()}, ${endYear}`
    : `${startMonth} ${startDate.getDate()} – ${endMonth} ${endDate.getDate()}, ${endYear}`;
};


const hexToRgb = (hex) => {
  const normalized = hex.replace('#', '');
  const full = normalized.length === 3 ? normalized.split('').map((char) => char + char).join('') : normalized;
  const int = parseInt(full, 16);
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
};

const hexToRgba = (hex, alpha) => {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const getNeonStyle = (coreColor, haloColor, intensity = 1) => ({
  borderColor: hexToRgba(coreColor, 0.9),
  boxShadow: [
    `0 0 3px ${hexToRgba(coreColor, 0.9 * intensity)}`,
    `0 0 10px ${hexToRgba(coreColor, 0.5 * intensity)}`,
    `0 0 24px ${hexToRgba(haloColor, 0.85 * intensity)}`,
    `inset 0 0 10px ${hexToRgba(haloColor, 0.45 * intensity)}`,
  ].join(', '),
});

const isValidWeekNumber = (value) => Number.isInteger(value) && value >= 1 && value <= 53;
const isValidWeekYear = (value) => Number.isInteger(value) && value >= 2000 && value <= 2100;

const getWeekYear = (date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  return d.getUTCFullYear();
};

const getDatesFromWeekNumber = (weekNumber, year) => {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;

  const mondayOfWeek1 = new Date(jan4);
  mondayOfWeek1.setUTCDate(jan4.getUTCDate() - jan4Day + 1);

  const startUTC = new Date(mondayOfWeek1);
  startUTC.setUTCDate(mondayOfWeek1.getUTCDate() + (weekNumber - 1) * 7);

  const endUTC = new Date(startUTC);
  endUTC.setUTCDate(startUTC.getUTCDate() + 6);

  return {
    startDate: new Date(startUTC.getUTCFullYear(), startUTC.getUTCMonth(), startUTC.getUTCDate()),
    endDate: new Date(endUTC.getUTCFullYear(), endUTC.getUTCMonth(), endUTC.getUTCDate()),
  };
};

const getCurrentWeekInfo = () => {
  const now = new Date();
  return {
    weekNumber: getWeekNumber(now),
    weekYear: getWeekYear(now),
  };
};

const normalizeKeyPart = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
const getReleaseKey = (title, artist) => `${normalizeKeyPart(title)}\u0000${normalizeKeyPart(artist)}`;

const compareReleases = (a, b) => (b.score ?? -1) - (a.score ?? -1);

const clampRating = (value) => Math.max(0, Math.min(1000, value));

const parseRating = (text) => {
  const n = parseFloat(String(text ?? '').trim().replace(',', '.'));
  return Number.isFinite(n) ? clampRating(n) : null;
};

const ratingToText = (value) =>
  value === null || value === undefined ? '' : String(parseFloat(Number(value).toFixed(6)));

const computeScore = (ratings) => {
  if (!Array.isArray(ratings) || ratings.length === 0) return null;
  const mean = ratings.reduce((acc, v) => acc + v, 0) / ratings.length;
  return Math.max(0, Math.min(5, mean / 200));
};

const normalizeRelease = (item) => {
  let ratings = [];

  if (Array.isArray(item?.ratings)) {
    ratings = item.ratings
      .filter(v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)))
      .map(v => clampRating(Number(v)));
  } else {
    const rawScore = item?.score;
    const hasScore =
      rawScore !== null && rawScore !== undefined && rawScore !== '' && Number.isFinite(Number(rawScore));
    if (hasScore) {
      const fromScore = Math.max(0, Math.min(5, Number(rawScore))) * 200;
      const parsedInput = parseFloat(item?.inputScore);
      const useInput = Number.isFinite(parsedInput) && Math.abs(clampRating(parsedInput) - fromScore) < 1e-6;
      ratings = [useInput ? clampRating(parsedInput) : parseFloat(fromScore.toFixed(6))];
    }
  }

  return {
    title: typeof item?.title === 'string' ? item.title : '',
    artist: typeof item?.artist === 'string' ? item.artist : '',
    type: isValidReleaseType(item?.type) ? item.type : DEFAULT_RELEASE_TYPE,
    coverLink: typeof item?.coverLink === 'string' ? item.coverLink : '',
    ratings,
    score: computeScore(ratings),
  };
};

const sanitizeReleases = (items) => {
  if (!Array.isArray(items)) return [];

  const seen = new Set();

  return items
    .map(normalizeRelease)
    .filter(item => item.title && item.artist)
    .filter(item => {
      const key = getReleaseKey(item.title, item.artist);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort(compareReleases);
};

const downloadJsonFile = (data, fileName) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileName}.json`;
  link.click();

  URL.revokeObjectURL(url);
};

const SESSION_ID_KEY = 'fresh_pack_session_id';
const DB_NAME = 'fresh_pack';
const DB_STORE = 'sessions';
const STALE_SESSION_MS = 30 * 24 * 60 * 60 * 1000;

const getSessionId = () => {
  try {
    let id = sessionStorage.getItem(SESSION_ID_KEY);
    if (!id) {
      id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      sessionStorage.setItem(SESSION_ID_KEY, id);
    }
    return id;
  } catch (err) {
    console.error('sessionStorage is unavailable', err);
    return null;
  }
};

let dbPromise = null;
const openDb = () => {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(DB_STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return dbPromise;
};

const loadSession = async (id) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).get(id);
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error);
  });
};

const saveSession = async (id, data) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put({ ...data, updatedAt: Date.now() }, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
};

const pruneOldSessions = async (currentId) => {
  try {
    localStorage.removeItem('fresh_pack_session');
    localStorage.removeItem('fresh_pack_last_active');
  } catch (err) {}
  const db = await openDb();
  const request = db.transaction(DB_STORE, 'readwrite').objectStore(DB_STORE).openCursor();
  request.onsuccess = () => {
    const cursor = request.result;
    if (!cursor) return;
    if (cursor.key !== currentId && Date.now() - cursor.value.updatedAt > STALE_SESSION_MS) cursor.delete();
    cursor.continue();
  };
};


const hexToHsl = (hex) => {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn: h = (gn - bn) / d + (gn < bn ? 6 : 0); break;
      case gn: h = (bn - rn) / d + 2; break;
      default: h = (rn - gn) / d + 4; break;
    }
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
};

const hslToHex = (h, s, l) => {
  const sn = s / 100, ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  const toHex = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
};

const TIER_FOOTER_FULL_COUNT = 10;

// --- Цвет футера тира (и доли диаграммы) ---
// НАСЫЩЕННОСТЬ определяется рангом тира по заполненности:
// 1) тиры сортируются по заполненности (при равенстве - по tier ratio);
// 2) нижний предел = средняя насыщенность по listBgColor всех тиров,
//    верхний предел = средняя насыщенность по bgColor всех тиров;
// 3) интервал делится на 5 равных промежутков, берётся середина каждого;
//    самый заполненный тир получает максимальную насыщенность, самый пустой - минимальную,
//    остальные - промежуточные значения по рангу.
// ЯРКОСТЬ определяется как раньше: по заполненности (slots / 10) между rowBgColor и bgColor тира.
// ОТТЕНОК определяется отдельно и здесь не меняется.
const getTierFooterSaturationRange = (tiers) => {
  const average = (colors) => colors.reduce((acc, c) => acc + hexToHsl(c).s, 0) / colors.length;
  return {
    min: average(tiers.map(t => t.listBgColor)),
    max: average(tiers.map(t => t.bgColor)),
  };
};

const getTierFooterSaturation = (rank, count, range) => {
  const t = (rank + 0.5) / count;
  return range.min + (1 - t) * (range.max - range.min);
};

const getTierFooterLightness = (rowBgColor, headerBgColor, factor) => {
  const rowL = hexToHsl(rowBgColor).l;
  const headerL = hexToHsl(headerBgColor).l;
  const f = Math.max(0, Math.min(1, factor));
  return rowL + (headerL - rowL) * f;
};

const compareTierFill = (a, b) => (b.slots - a.slots) || (b.ratio - a.ratio);

const getTierFooterColor = (saturation, lightness, hueColor) =>
  hslToHex(hexToHsl(hueColor).h, saturation, lightness);

const interpolateColor = (color1, color2, factor) => {
  const r1 = parseInt(color1.substring(1, 3), 16), g1 = parseInt(color1.substring(3, 5), 16), b1 = parseInt(color1.substring(5, 7), 16);
  const r2 = parseInt(color2.substring(1, 3), 16), g2 = parseInt(color2.substring(3, 5), 16), b2 = parseInt(color2.substring(5, 7), 16);
  const r = Math.round(r1 + (r2 - r1) * factor), g = Math.round(g1 + (g2 - g1) * factor), b = Math.round(b1 + (b2 - b1) * factor);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
};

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

const getDynamicColor = (score) => {
  const points = CARD_COLOR_POINTS;
  const s = Math.max(points[0][0], Math.min(points[points.length - 1][0], score));
  const i = Math.max(1, points.findIndex(([x]) => s <= x));
  const [x0, p0] = points[i - 1];
  const [x1, p1] = points[i];
  const position = p0 + (p1 - p0) * ((s - x0) / (x1 - x0));
  const low = Math.floor(position);
  const accent = (n) => getTierAccent(tierBase.find(t => t.label === CARD_COLOR_ORDER[n]));
  return interpolateColor(accent(low), accent(Math.min(low + 1, 4)), position - low);
};

const categoryWeights = { TOP: 1.10, POP: 1.05, MOP: 1.00, FLOP: 0.95, STOP: 0.90 };

const QUALITY_SPREAD = 0.04;

const getReleaseWeight = (score, label) => {
  const [min, max] = tierScoreRanges[label];
  const position = max > min ? Math.max(0, Math.min(1, (score - min) / (max - min))) : 0.5;
  return categoryWeights[label] + QUALITY_SPREAD * (position - 0.5);
};

const ReleaseFormModal = ({ isOpen, onClose, onSave, initialData, releases = [] }) => {
  const [formData, setFormData] = useState({ title: '', artist: '', type: '', coverLink: '' });
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  React.useEffect(() => { 
    setError('');
    if (initialData) {
      setFormData({
        title: initialData.title,
        artist: initialData.artist,
        type: isValidReleaseType(initialData.type) ? initialData.type : DEFAULT_RELEASE_TYPE,
        coverLink: initialData.coverLink || ''
      });
    } else {
      setFormData({ title: '', artist: '', type: '', coverLink: '' });
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setFormData(prev => ({ ...prev, coverLink: reader.result }));
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const title = formData.title.trim();
    const artist = formData.artist.trim();
    const type = formData.type;

    if (!title || !artist) { 
      setError('Fill title and artist'); 
      return; 
    }

    if (!isValidReleaseType(type)) {
      setError('Choose type');
      return;
    }

    const newKey = getReleaseKey(title, artist);
    const originalKey = initialData ? getReleaseKey(initialData.title, initialData.artist) : null;
    const isDuplicate = releases.some(r => {
      const key = getReleaseKey(r.title, r.artist);
      return key === newKey && key !== originalKey;
    });
    if (isDuplicate) {
      setError('Release already exists');
      return;
    }

    const payload = { title, artist, type, coverLink: formData.coverLink };

    onSave(payload);
    
    setFormData({ title: '', artist: '', type: '', coverLink: '' });
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 md:p-8 bg-black/80 backdrop-blur-sm">
      <div className="bg-[#111] w-full max-w-xs md:max-w-none md:h-full rounded-[2rem] md:rounded-[3rem] border border-white/10 shadow-2xl font-sans overflow-hidden md:flex md:flex-col">
        <div className="px-6 py-4 md:px-12 md:py-8 border-b border-white/5 bg-white/5 flex justify-between items-center">
          <span className="text-[10px] md:text-2xl font-black uppercase tracking-widest text-white/70">
            {initialData ? 'Edit Release' : 'New Entry'}
          </span>
          <button 
            onClick={onClose} 
            className="text-white/30 hover:text-white hover:bg-white/5 p-1 md:p-3 rounded-full transition-all"
          >
            <X className="size-[18px] md:size-9" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 md:flex-1 md:min-h-0 md:overflow-y-auto md:flex md:flex-col md:items-center md:justify-center md:space-y-0 md:gap-12 md:p-12">
          <div className="flex flex-col items-center">
            <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
            <div 
              onClick={() => fileInputRef.current.click()} 
              className="w-20 h-20 md:w-72 md:h-72 rounded-2xl md:rounded-3xl border-2 border-dashed border-white/10 bg-white/5 flex items-center justify-center cursor-pointer overflow-hidden group"
            >
              {formData.coverLink ? (
                <img src={formData.coverLink} className="w-full h-full object-cover" alt="" />
              ) : (
                <Plus className="size-5 md:size-16 text-white/20 group-hover:text-white/40 transition-colors" />
              )}
            </div>
          </div>

          <div className="space-y-2 md:space-y-6 md:w-full md:max-w-5xl">
            <input 
              className="meta-input w-full bg-white/5 border border-white/10 rounded-xl md:rounded-2xl px-4 py-2 md:px-8 md:py-6 text-white text-[10px] md:text-3xl focus:outline-none focus:border-white/20" 
              style={getMetaTextStyle(META_TITLE_WEIGHT)}
              placeholder="TITLE" 
              value={formData.title} 
              onChange={e => setFormData({...formData, title: e.target.value})} 
            />
            <input 
              className="meta-input w-full bg-white/5 border border-white/10 rounded-xl md:rounded-2xl px-4 py-2 md:px-8 md:py-6 text-white text-[10px] md:text-3xl focus:outline-none focus:border-white/20" 
              style={getMetaTextStyle(META_ARTIST_WEIGHT)}
              placeholder="ARTIST" 
              value={formData.artist} 
              onChange={e => setFormData({...formData, artist: e.target.value})} 
            />
            <div className="relative">
              <select
                required
                aria-label="Type"
                className={`meta-input w-full appearance-none cursor-pointer bg-white/5 border border-white/10 rounded-xl md:rounded-2xl pl-4 pr-10 py-2 md:pl-8 md:pr-16 md:py-6 text-[10px] md:text-3xl focus:outline-none focus:border-white/20 ${formData.type ? 'text-white' : 'text-white/40'}`}
                style={getMetaTextStyle(META_ARTIST_WEIGHT)}
                value={formData.type}
                onChange={e => setFormData({...formData, type: e.target.value})}
              >
                <option value="" disabled>TYPE</option>
                {RELEASE_TYPES.map(t => (
                  <option key={t.value} value={t.value}>{t.value}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-4 md:right-8 top-1/2 -translate-y-1/2 size-3 md:size-8 text-white/30" />
            </div>
          </div>

          {error && <p className="text-red-500 text-[8px] md:text-xl font-black uppercase text-center">{error}</p>}

          <button 
            type="submit" 
            className="w-full md:max-w-5xl py-3 md:py-6 rounded-xl md:rounded-2xl font-black uppercase tracking-widest text-white bg-white/10 hover:bg-white/20 transition-all text-[10px] md:text-2xl border border-white/5"
          >
            {initialData ? 'Update' : 'Save'}
          </button>
        </form>
      </div>
    </div>
  );
};

const ActionMenuModal = ({ isOpen, onClose, onRate, onScores, ratingsCount = 0, onEdit, onDelete }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#111] w-full max-w-[200px] rounded-3xl border border-white/10 shadow-2xl p-2 font-sans">
        <button onClick={onRate} className="w-full flex items-center gap-3 p-4 hover:bg-white/5 rounded-2xl transition-all text-white/80 hover:text-white">
          <Star size={18} /> <span className="text-xs font-black uppercase tracking-widest">Rate</span>
        </button>
        <button onClick={onScores} className="w-full flex items-center gap-3 p-4 hover:bg-white/5 rounded-2xl transition-all text-white/80 hover:text-white">
          <ListOrdered size={18} /> <span className="text-xs font-black uppercase tracking-widest">Scores</span>
          <span className="ml-auto text-[10px] font-black text-white/30">{ratingsCount}</span>
        </button>
        <button onClick={onEdit} className="w-full flex items-center gap-3 p-4 hover:bg-white/5 rounded-2xl transition-all text-white/80 hover:text-white">
          <Edit2 size={18} /> <span className="text-xs font-black uppercase tracking-widest">Edit</span>
        </button>
        <button onClick={onDelete} className="w-full flex items-center gap-3 p-4 hover:bg-red-500/10 rounded-2xl transition-all text-red-500/80 hover:text-red-500">
          <Trash2 size={18} /> <span className="text-xs font-black uppercase tracking-widest">Delete</span>
        </button>
        <button onClick={onClose} className="w-full mt-2 p-3 text-[10px] font-black uppercase text-white/20 hover:text-white transition-all">Cancel</button>
      </div>
    </div>
  );
};

const ConfirmDeleteModal = ({ isOpen, onClose, onConfirm }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
      <div className="bg-[#111] w-full max-w-xs rounded-[2.5rem] border border-red-500/20 shadow-2xl p-8 text-center font-sans">
        <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
          <AlertTriangle className="text-red-500" size={32} />
        </div>
        <h2 className="text-xl font-black uppercase tracking-tighter text-white mb-2">Delete Release?</h2>
        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest leading-relaxed mb-8">This action cannot be undone. The entry will be permanently removed from the pack.</p>
        <div className="flex flex-col gap-3">
          <button onClick={onConfirm} className="w-full py-4 bg-red-500 hover:bg-red-600 rounded-2xl font-black uppercase tracking-widest text-white transition-all shadow-lg shadow-red-500/20">Confirm Delete</button>
          <button onClick={onClose} className="w-full py-4 bg-white/5 hover:bg-white/10 rounded-2xl font-black uppercase tracking-widest text-white/40 transition-all">Go Back</button>
        </div>
      </div>
    </div>
  );
};

const RateModal = ({ isOpen, onClose, onSave }) => {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');

  React.useEffect(() => {
    setValue('');
    setError('');
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const rating = parseRating(value);
    if (rating === null) {
      setError('Invalid score');
      return;
    }
    onSave(rating);
    setValue('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-[#111] w-full max-w-xs rounded-[2rem] border border-white/10 shadow-2xl font-sans overflow-hidden">
        <div className="px-6 py-4 border-b border-white/5 bg-white/5 flex justify-between items-center">
          <span className="text-[10px] font-black uppercase tracking-widest text-white/70">Rate Release</span>
          <button
            onClick={onClose}
            className="text-white/30 hover:text-white hover:bg-white/5 p-1 rounded-full transition-all"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="relative">
            <input
              type="number"
              min="0"
              max="1000"
              step="0.1"
              autoFocus
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-white font-black text-[10px] focus:outline-none focus:border-white/20"
              placeholder="SCORE (0-1000)"
              value={value}
              onChange={e => setValue(e.target.value)}
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[8px] text-white/20 font-black">/1000</span>
          </div>

          {error && <p className="text-red-500 text-[8px] font-black uppercase text-center">{error}</p>}

          <button
            type="submit"
            className="w-full py-3 rounded-xl font-black uppercase tracking-widest text-white bg-white/10 hover:bg-white/20 transition-all text-[10px] border border-white/5"
          >
            Add Score
          </button>
        </form>
      </div>
    </div>
  );
};

const ScoresModal = ({ isOpen, onClose, release, onUpdate, onDelete }) => {
  const [editingIndex, setEditingIndex] = useState(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const editInputRef = useRef(null);

  React.useEffect(() => {
    setEditingIndex(null);
    setDraft('');
    setError('');
  }, [isOpen]);

  React.useEffect(() => {
    if (editingIndex !== null && editInputRef.current) {
      editInputRef.current.focus();
    }
  }, [editingIndex]);

  if (!isOpen || !release) return null;

  const ratings = release.ratings || [];
  const hasScore = release.score !== null && release.score !== undefined;
  const scoreText = hasScore ? (release.score.toFixed(3).endsWith('0') ? release.score.toFixed(2) : release.score.toFixed(3)) : '—';

  const startEdit = (index) => {
    setEditingIndex(index);
    setDraft(ratingToText(ratings[index]));
    setError('');
  };

  const confirmEdit = () => {
    const rating = parseRating(draft);
    if (rating === null) {
      setError('Invalid score');
      return;
    }
    onUpdate(editingIndex, rating);
    setEditingIndex(null);
    setDraft('');
    setError('');
  };

  const handleDeleteRow = (index) => {
    onDelete(index);
    setEditingIndex(null);
    setDraft('');
    setError('');
  };

  const handleClearDraft = () => {
    setDraft('');
    setError('');
    if (editInputRef.current) editInputRef.current.focus();
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-[#111] w-full max-w-xs rounded-[2rem] border border-white/10 shadow-2xl font-sans overflow-hidden">
        <div className="px-6 py-4 border-b border-white/5 bg-white/5 flex justify-between items-center">
          <span className="text-[10px] font-black uppercase tracking-widest text-white/70">Scores</span>
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-black tracking-widest" style={{ color: hasScore ? getDynamicColor(release.score) : '#4B5563' }}>{scoreText}</span>
            <button
              onClick={onClose}
              className="text-white/30 hover:text-white hover:bg-white/5 p-1 rounded-full transition-all"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-2 max-h-[60vh] overflow-y-auto">
          {ratings.length === 0 && (
            <p className="text-center text-gray-500/80 font-black uppercase text-[10px] tracking-widest py-4">NO SCORES YET</p>
          )}

          {ratings.map((rating, index) => {
            const isEditingRow = editingIndex === index;
            return (
              <div key={index} className="flex items-center gap-2">
                <span className="w-5 text-[9px] font-black text-white/30 text-right">{index + 1}</span>
                <div className="relative flex-grow">
                  <input
                    ref={isEditingRow ? editInputRef : null}
                    type="number"
                    min="0"
                    max="1000"
                    step="0.1"
                    disabled={!isEditingRow}
                    className={`w-full border rounded-xl pl-3 pr-16 py-2 font-black text-[10px] focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${isEditingRow ? 'bg-white/10 border-white/30 text-white' : 'bg-white/5 border-white/10 text-white/50 cursor-not-allowed'}`}
                    value={isEditingRow ? draft : ratingToText(rating)}
                    onChange={e => setDraft(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && isEditingRow) { e.preventDefault(); confirmEdit(); } }}
                  />
                  <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                    {isEditingRow ? (
                      <button
                        onClick={confirmEdit}
                        className="p-1.5 rounded-full text-emerald-400 hover:bg-emerald-500/10 transition-all"
                      >
                        <Check size={14} />
                      </button>
                    ) : (
                      <button
                        onClick={() => startEdit(index)}
                        className="p-1.5 rounded-full text-white/40 hover:text-white hover:bg-white/5 transition-all"
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                    <button
                      onClick={isEditingRow ? handleClearDraft : () => handleDeleteRow(index)}
                      className="p-1.5 rounded-full text-red-500/70 hover:text-red-500 hover:bg-red-500/10 transition-all"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {error && <p className="text-red-500 text-[8px] font-black uppercase text-center pt-1">{error}</p>}
        </div>
      </div>
    </div>
  );
};

const GOLD_METALLIC = 'linear-gradient(135deg, #8a6414 0%, #f7e08a 18%, #d4af37 36%, #fff6c4 50%, #c9a227 64%, #f1d36b 82%, #8a6414 100%)';
const SILVER_METALLIC = 'linear-gradient(135deg, #6b7280 0%, #f1f5f9 18%, #b8c0cc 36%, #ffffff 50%, #a3acb9 64%, #e2e8f0 82%, #6b7280 100%)';
const BRONZE_METALLIC = 'linear-gradient(135deg, #5a3210 0%, #e8b07a 18%, #b87333 36%, #f6d0a4 50%, #a5612a 64%, #dca064 82%, #5a3210 100%)';
const isPerfectScore = (score) => score !== null && score !== undefined && score >= 5;

const GOLD_SLOTS = 5;
const SILVER_SLOTS = 3;
const BRONZE_SLOTS = 2;

// Диапазоны счёта в STOP: релиз со счётом <= max занимает slots мест.
// Нулевой или близкий к нулю релиз занимает 10 мест.
// Число мест определяет заполненность тира (для яркости и ранжирования тиров по заполненности).
const STOP_SLOT_RANGES = [
  { max: 0.1,      slots: 10 },
  { max: 0.25,     slots: 6 },
  { max: 0.5,      slots: 4 },
  { max: 0.75,     slots: 2 },
  { max: Infinity, slots: 1 },
];

const getStopReleaseSlots = (score) => {
  const s = score ?? 0;
  return STOP_SLOT_RANGES.find(range => s <= range.max).slots;
};

const getPodiumInfo = (label, releases) => {
  const goldCount = label === 'TOP' ? releases.filter(r => isPerfectScore(r.score)).length : 0;
  const hasPodium = goldCount > 0 && releases.length >= goldCount + 2;
  return { goldCount, hasPodium };
};

const getTierSlotCount = (label, releases) => {
  if (label === 'STOP') {
    return releases.reduce((acc, r) => acc + getStopReleaseSlots(r.score), 0);
  }
  const { goldCount, hasPodium } = getPodiumInfo(label, releases);
  const regularCount = releases.length - goldCount - (hasPodium ? 2 : 0);
  return goldCount * GOLD_SLOTS + (hasPodium ? SILVER_SLOTS + BRONZE_SLOTS : 0) + regularCount;
};

const MEDALS = {
  gold: {
    gradient: GOLD_METALLIC, glow: 'rgba(247, 224, 138, 0.45)',
    Icon: Crown, iconFill: '#f7d774', iconStroke: '#8a6414', scoreColor: '#3b2a06',
    frameWidth: '6px', outerRadius: 'rounded-[1.25rem]', innerRadius: 'rounded-2xl',
    iconBox: 'top-2 left-2 p-1.5 sm:p-2', icon: 'size-5 sm:size-6',
    badge: 'px-3 py-1.5 rounded-bl-xl', badgeText: 'text-xs sm:text-sm',
    textPad: 'p-4', title: 'text-2xl sm:text-2xl', artist: 'text-xl sm:text-xl',
  },
  silver: {
    gradient: SILVER_METALLIC, glow: 'rgba(226, 232, 240, 0.40)',
    Icon: Medal, iconFill: '#e5e7eb', iconStroke: '#6b7280', scoreColor: '#1f2937',
    frameWidth: '4px', outerRadius: 'rounded-2xl', innerRadius: 'rounded-xl',
    iconBox: 'top-1.5 left-1.5 p-1 sm:p-1.5', icon: 'size-3.5 sm:size-5',
    badge: 'px-2 py-1 rounded-bl-lg', badgeText: 'text-[9px] sm:text-xs',
    textPad: 'p-2.5 sm:p-3', title: 'text-sm sm:text-lg', artist: 'text-[10px] sm:text-sm',
  },
  bronze: {
    gradient: BRONZE_METALLIC, glow: 'rgba(205, 127, 50, 0.40)',
    Icon: Award, iconFill: '#e0a46a', iconStroke: '#5a3210', scoreColor: '#2b1608',
    frameWidth: '4px', outerRadius: 'rounded-2xl', innerRadius: 'rounded-xl',
    iconBox: 'top-1.5 left-1.5 p-1 sm:p-1.5', icon: 'size-3.5 sm:size-5',
    badge: 'px-2 py-1 rounded-bl-lg', badgeText: 'text-[9px] sm:text-xs',
    textPad: 'p-2.5 sm:p-3', title: 'text-sm sm:text-lg', artist: 'text-[10px] sm:text-sm',
  },
};

// Рамка простых релизов (без медали). Сделана по той же схеме, что и медальные:
// внешний контейнер с фоном и padding, а не CSS border / outline / ring,
// чтобы html-to-image стабильно рисовал её на экспортируемых изображениях.
const SIMPLE_FRAME_WIDTH_PX = 2;
const SIMPLE_FRAME_OUTER_RADIUS_PX = 12;
const SIMPLE_FRAME = {
  background: 'rgba(255, 255, 255, 0.35)',
  padding: `${SIMPLE_FRAME_WIDTH_PX}px`,
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
  outerRadius: `${SIMPLE_FRAME_OUTER_RADIUS_PX}px`,
  innerRadius: `${SIMPLE_FRAME_OUTER_RADIUS_PX - SIMPLE_FRAME_WIDTH_PX}px`,
};

const ReleaseItem = ({ title, artist, type, score, coverLink, medal = null, onClick }) => {
  const hasScore = score !== null && score !== undefined;
  const medalKey = isPerfectScore(score) ? 'gold' : medal;
  const m = medalKey ? MEDALS[medalKey] : null;
  const color = hasScore ? getDynamicColor(score) : undefined;
  const scoreText = hasScore ? (score.toFixed(3).endsWith('0') ? score.toFixed(2) : score.toFixed(3)) : '';
  const typeSuffix = getTypeSuffix(type);

  const outerStyle = m
    ? { background: m.gradient, padding: m.frameWidth, boxShadow: `0 0 22px ${m.glow}` }
    : {
        background: SIMPLE_FRAME.background,
        padding: SIMPLE_FRAME.padding,
        boxShadow: SIMPLE_FRAME.boxShadow,
        borderRadius: SIMPLE_FRAME.outerRadius,
      };

  return (
    <div
      onClick={onClick}
      className={`relative group w-full aspect-square transition-transform duration-300 hover:scale-105 active:scale-95 text-left font-sans cursor-pointer ${m ? m.outerRadius : ''}`}
      style={outerStyle}
    >
      <div
        className={`relative w-full h-full overflow-hidden bg-white/10 ${m ? `${m.innerRadius} border border-black/50` : ''}`}
        style={m ? undefined : { borderRadius: SIMPLE_FRAME.innerRadius }}
      >
        <img src={coverLink || 'https://via.placeholder.com/300?text=NO+IMAGE'} crossOrigin="anonymous" alt="" className="absolute inset-0 w-full h-full object-cover" />
        {m && (
          <div className={`absolute z-20 rounded-full bg-black/60 flex items-center justify-center ${m.iconBox}`}>
            <m.Icon className={m.icon} fill={m.iconFill} stroke={m.iconStroke} strokeWidth={1.5} />
          </div>
        )}
        {hasScore && (
          <div
            className={`absolute top-0 right-0 z-20 text-center border-l border-b ${m ? `${m.badge} border-black/40` : 'bg-black px-2 py-1 rounded-tr-xl rounded-bl-md border-white/10 min-w-[28px]'}`}
            style={m ? { background: m.gradient } : undefined}
          >
            <span
              className={`font-sans font-extrabold tracking-tighter ${m ? m.badgeText : 'text-[9px]'}`}
              style={{ color: m ? m.scoreColor : color }}
            >{scoreText}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent opacity-90" />
        <div className={`absolute bottom-0 left-0 w-full flex flex-col justify-end items-start overflow-hidden font-sans ${m ? m.textPad : 'p-2.5'}`}>
          <h3
            className={`text-white leading-tight w-full break-words ${m ? m.title : 'text-[10px]'}`}
            style={getMetaTextStyle(META_TITLE_WEIGHT)}
          >
            {title}
            {typeSuffix && (
              <span style={{ fontWeight: META_TYPE_WEIGHT, opacity: META_TYPE_OPACITY }}>{' · '}{typeSuffix}</span>
            )}
          </h3>
          <p
            className={`text-white/80 leading-tight mt-1 w-full break-words ${m ? m.artist : 'text-[8px]'}`}
            style={getMetaTextStyle(META_ARTIST_WEIGHT)}
          >{artist}</p>
        </div>
      </div>
    </div>
  );
};

const TierRow = ({ label, icon: Icon, bgColor, rowBgColor, listBgColor, textColorClass, isNop = false, neonEnabled = true, releases, computedColor, emptyColor, tierRatio, onRowClick, onReleaseClick }) => {
  const rowRef = useRef(null);
  const avg = releases.length ? releases.reduce((acc, r) => acc + (r.score ?? 0), 0) / releases.length : 0;
  const neonStyle = neonEnabled ? getNeonStyle(rowBgColor, bgColor, isNop ? 0.35 : 1) : {};

  const { goldCount, hasPodium } = getPodiumInfo(label, releases);

  const renderItem = (rel, medal = null) => (
    <ReleaseItem {...rel} medal={medal} onClick={(e) => { e.stopPropagation(); onReleaseClick(rel); }} />
  );

  const releaseNodes = releases.map((rel, idx) => {
    if (isPerfectScore(rel.score)) {
      return (
        <div key={idx} className="w-full flex justify-center pointer-events-auto py-2">
          <div className="w-full max-w-[16rem] sm:max-w-[20rem]">{renderItem(rel)}</div>
        </div>
      );
    }
    if (hasPodium && idx === goldCount) {
      return (
        <div key={idx} className="w-full flex justify-center gap-2 pointer-events-auto py-2">
          <div className="w-[calc(50%-0.25rem)] max-w-[17rem]">{renderItem(rel, 'silver')}</div>
          <div className="w-[calc(50%-0.25rem)] max-w-[17rem]">{renderItem(releases[idx + 1], 'bronze')}</div>
        </div>
      );
    }
    if (hasPodium && idx === goldCount + 1) return null;
    return (
      <div key={idx} className="w-[calc(50%-0.75rem)] xs:w-[calc(33.33%-0.75rem)] sm:w-32 md:w-36 pointer-events-auto">
        {renderItem(rel)}
      </div>
    );
  });
  return (
    <section ref={rowRef} className="-mx-4 px-4 pt-4 mb-8 last:mb-0 pb-8 font-sans">
      <div className="bg-black p-0.5 rounded-3xl"> 
        <div className={`flex flex-col sm:flex-row rounded-2xl overflow-hidden ${neonEnabled ? 'border-2' : 'border border-white/10 shadow-md'} relative group/row transition-all`} style={{ background: `${listBgColor ?? rowBgColor}`, ...neonStyle }}>
          <div className={`flex flex-col items-center justify-center py-6 sm:py-0 sm:w-28 md:w-32 flex-shrink-0 gap-1 ${textColorClass} shadow-xl ${isNop ? '' : 'cursor-pointer hover:brightness-110'}`} 
               onClick={isNop ? undefined : () => exportElement(rowRef, `Tier-${label}`)} style={{ background: `${bgColor}` }}>
            {Icon && <Icon className="size-6 sm:size-7 opacity-90" />}
            <h2 className="text-xl md:text-2xl font-black uppercase tracking-tighter text-center leading-none">{label}</h2>
          </div>
          <div className="flex flex-wrap justify-center p-4 gap-3 flex-grow min-h-44 cursor-crosshair relative" onClick={(e) => { if (e.target === e.currentTarget || e.target.id === 'empty-slot') onRowClick(); }}>
            {releases.length ? releaseNodes : <div id="empty-slot" className="flex items-center justify-center w-full h-36 border-2 border-dashed border-gray-400/40 rounded-xl px-4 text-center text-gray-500/80 font-black uppercase text-xs tracking-widest">NO SUCH RELEASES</div>}
            <div className="absolute inset-0 bg-white/5 opacity-0 group-hover/row:opacity-100 pointer-events-none flex items-center justify-center transition-opacity"><Plus className="text-white/20" size={48} /></div>
          </div>
        </div>
      </div>
      {!isNop && (
        <RankFooter neonEnabled={neonEnabled} avgScore={avg} isNAState={!releases.length} tierRatio={tierRatio} tierLabel={label} computedColor={computedColor} emptyColor={emptyColor}
                    labelText={<div className="flex flex-col items-start uppercase font-black tracking-widest text-sm leading-tight"><span style={{ color: computedColor }}>{label}</span><span className="text-gray-400">RATIO</span></div>} />
      )}
    </section>
  );
};

const GradientStar = ({ percentage, score, sizeClass = 'size-7', isNA = false, customGradientStops = null, starColor, emptyColor = '#374151', onStarClick }) => {
  const uniqueId = useId().replace(/:/g, "");
  const fillPercent = Math.max(0, Math.min(100, percentage));
  const activeColor = starColor || (isNA ? '#4B5563' : getDynamicColor(score));
  const { starPath, facets } = useMemo(() => {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? 90 : 40;
      pts.push({ x: 100 + r * Math.cos(a), y: 100 + r * Math.sin(a) });
    }
    return {
      starPath: `M ${pts[0].x},${pts[0].y} ` + pts.map(p => `L ${p.x},${p.y}`).join(" ") + " Z",
      facets: pts.map((p, i) => `M 100,100 L ${p.x},${p.y} L ${pts[(i + 1) % 10].x},${pts[(i + 1) % 10].y} Z`)
    };
  }, []);
  return (
    <span className={`${sizeClass} inline-flex items-center justify-center relative cursor-pointer`} onClick={onStarClick}>
      <svg width="100%" height="100%" viewBox="0 0 200 200" style={{ filter: 'drop-shadow(1px 1px 3px rgba(0,0,0,0.5))' }}>
        <defs>
          <clipPath id={`clip-${uniqueId}`}><path d={starPath} /></clipPath>
          <linearGradient id={`grad-${uniqueId}`} x1="0%" y1="0%" x2="100%" y2="0%">
            {customGradientStops ? customGradientStops.map((s, i) => <stop key={i} offset={`${s.offset}%`} stopColor={s.color} />) :
              <><stop offset="0%" stopColor={activeColor} /><stop offset={`${fillPercent}%`} stopColor={activeColor} /><stop offset={`${fillPercent}%`} stopColor={emptyColor} /><stop offset="100%" stopColor={emptyColor} /></>}
          </linearGradient>
        </defs>
        <path d={starPath} fill={`url(#grad-${uniqueId})`} />
        <g clipPath={`url(#clip-${uniqueId})`}>
          {facets.map((d, i) => <path key={i} d={d} fill={i % 2 === 0 ? "white" : "black"} fillOpacity={i % 2 === 0 ? 0.07 : 0.12} />)}
        </g>
        <path d={starPath} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="1.5" />
      </svg>
    </span>
  );
};

const RankFooter = ({ avgScore, isNAState, tierRatio, tierLabel, labelText, computedColor, emptyColor, neonEnabled = true }) => {
  const footerStarPercentage = isNAState ? 100 : tierRatio * 100;
  const neonStyle = neonEnabled ? getNeonStyle(computedColor, computedColor, 0.6) : undefined;
  return (
    <div className="flex flex-row items-center justify-center p-4 select-none bg-black rounded-2xl border border-white/10 backdrop-blur-md mt-4 gap-8 text-center font-sans" style={neonStyle}>
      <div className="flex-shrink-0 font-bold">{labelText}</div>
      <div className="flex flex-col items-center gap-1">
        <GradientStar percentage={footerStarPercentage} score={avgScore} sizeClass="size-10 sm:size-12" isNA={false} starColor={computedColor} emptyColor={emptyColor}/>
        {!isNAState && <span className="font-sans text-base sm:text-lg font-black tracking-tighter" style={{ color: computedColor }}>{(tierRatio * 100).toFixed(2)}%</span>}
      </div>
    </div>
  );
};

const ActiveSector = (props) => {
  const { cx, cy, midAngle, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
  const RADIAN = Math.PI / 180;
  const nx = cx + 12 * Math.cos(-midAngle * RADIAN), ny = cy + 12 * Math.sin(-midAngle * RADIAN);
  return (
    <g transform={`translate(${nx - cx}, ${ny - cy})`}>
      <Sector cx={cx} cy={cy} innerRadius={innerRadius} outerRadius={outerRadius} startAngle={startAngle} endAngle={endAngle} fill={fill} />
    </g>
  );
};

const invertColor = (hex) => {
  const { r, g, b } = hexToRgb(hex);
  const toHex = (v) => (255 - v).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

const getLabelColor = (hex) => {
  const lightness = hexToHsl(hex).l;
  if (lightness < 50) return '#ffffff';
  else if (lightness > 55) return '#111827';
  else return invertColor(hex);
};

const MusicRankingFooter = ({ avgScore, isNAState, pieData, dominantIndex, dominantLabel, dominantColor, tierBase, tierStats }) => {
  const footerRef = useRef(null);

  const finalPieData = useMemo(() => {
    if (isNAState) return [{ name: "EMPTY", value: 1, fill: "#4B5563" }];
    return pieData
      .filter(data => data.value > 0)
      .map(data => ({ ...data, fill: data.color }));
  }, [isNAState, pieData]);

  const activeCount = finalPieData.length;

  const filteredActiveIndex = useMemo(() => {
    if (isNAState || dominantIndex === -1) return -1;
    return finalPieData.findIndex(d => d.name === dominantLabel);
  }, [finalPieData, dominantLabel, isNAState, dominantIndex]);

  const customGradientStops = useMemo(() => {
    if (isNAState || !tierStats || tierStats.length === 0) return null;

    let cumulativeOffset = 0;
    const stops = [];
    const orderedTierStats = tierBase.map(baseTier => tierStats.find(stat => stat.label === baseTier.label))
                                    .filter(stat => stat !== undefined);

    orderedTierStats.forEach((stat, index) => {
      if (stat.ratio > 0) {
        const color = stat.computedColor;
        const offset = cumulativeOffset * 100;
        stops.push({ offset: Math.max(0, offset).toFixed(2), color: color });
        if (index < orderedTierStats.length - 1) {
          cumulativeOffset += stat.ratio;
        }
      }
    });

    if (cumulativeOffset < 1 && stops.length > 0) {
        stops.push({ offset: "100.00", color: stops[stops.length - 1].color });
    }

    if (stops.length > 0 && parseFloat(stops[0].offset) > 0) {
        stops.unshift({ offset: "0.00", color: stops[0].color });
    }

    if (stops.length === 1) {
        stops.push({ offset: "100.00", color: stops[0].color });
    }

    return stops;
  }, [isNAState, tierStats, tierBase]);

  const textGradientStyle = useMemo(() => {
    if (!customGradientStops) return 'none';
    const stops = customGradientStops.map(s => `${s.color} ${s.offset}%`).join(', ');
    return `linear-gradient(to right, ${stops})`;
  }, [customGradientStops]);

  const reverseRankLabelGradient = useMemo(() => {
    if (!customGradientStops) return 'none';
    const reversedColors = [...customGradientStops].reverse();
    const stops = reversedColors.map((s, idx) => {
      const offset = (idx / (reversedColors.length - 1)) * 100;
      return `${s.color} ${offset}%`;
    }).join(', ');
    return `linear-gradient(to right, ${stops})`;
  }, [customGradientStops]);

  const renderCustomizedLabel = (props) => {
    const { cx, cy, innerRadius, outerRadius, percent, name, startAngle, endAngle, fill } = props;
    const labelColor = getLabelColor(fill);
    const RADIAN = Math.PI / 180;
    if (isNAState || (activeCount === 1 && !isNAState)) return null;
    const midAngle = (startAngle + endAngle) / 2;
    const tierRatio = percent * 100;
    const radius = (innerRadius + outerRadius) / 2;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);
    if (tierRatio < 5) return null;
    const baseFontSize = activeCount > 3 ? 9 : 11;
    const isOneLine = tierRatio <= 10;
    const rotationAngle = isOneLine ? -midAngle : 0;
    return (
      <g transform={`translate(${x}, ${y})`}>
        <text
          x={0} y={0} fill={labelColor} textAnchor="middle" dominantBaseline="central"
          transform={`rotate(${rotationAngle})`}
          className="font-sans font-black uppercase tracking-tighter pointer-events-none"
          style={{ fontSize: `${baseFontSize}px` }}
        >
          {isOneLine ? (
            <tspan x={0} dy="0.3em" style={{ fill: labelColor, opacity: 0.9 }}>{`${name} ${tierRatio.toFixed(1)}%`}</tspan>
          ) : (<>
              <tspan x={0} dy="-0.6em" className="fill-white/90" style={{ fill: labelColor, opacity: 0.9 }}
>{name}</tspan>
              <tspan x={0} dy="1.2em" style={{ fontSize: `${baseFontSize - 1}px`, fontWeight: 700,  fill: labelColor, opacity: 0.9 }}
>{`${tierRatio.toFixed(1)}%`}</tspan>
            </>
          )}
        </text>
      </g>
    );
  };

  const captions = {
    'TOP': 'EXCESSIVE REPLAY SYNDROME',
    'POP': 'CERTIFIED FRESH',
    'MOP': 'NGNT | (NOT GREAT, NOT TERRIBLE)',
    'FLOP': 'SKIP-FRIENDLY',
    'STOP': 'COMPLETELY ARGGH'
  };

  const currentCaption = isNAState ? 'READY FOR RUSH…' : captions[dominantLabel];
  const captionLines = currentCaption.split(' | ');

  const captionColor = isNAState
    ? dominantColor
    : (tierBase.find(t => t.label === dominantLabel)?.bgColor ?? dominantColor);

  return (
    <footer ref={footerRef} className="mt-12 w-full flex flex-col items-center justify-center select-none overflow-hidden mb-12 font-sans bg-black">
      <div className="w-full px-4 sm:px-10 flex flex-col items-center min-h-[620px]">
        <div className="w-full flex flex-col items-center pt-8">
          <div className="w-64 h-64 sm:w-80 sm:h-80 md:w-96 md:h-96 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={finalPieData} innerRadius={0} outerRadius="80%" dataKey="value" label={renderCustomizedLabel} labelLine={false} stroke="none" activeIndex={filteredActiveIndex} activeShape={ActiveSector}>
                  {finalPieData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.fill} stroke="none" />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            {!isNAState && activeCount === 1 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10 text-center">
                <h2 className="text-4xl sm:text-6xl font-black uppercase tracking-tighter leading-none" style={{ color: finalPieData[0].fill }}>{finalPieData[0].name}</h2>
                <span className="text-xl sm:text-2xl font-black text-white/80 tracking-widest mt-1">100%</span>
              </div>
            )}
          </div>
          <div className="mt-12 mb-10 w-full flex flex-row items-center gap-4 justify-center px-4 pl-0 sm:pl-12">
            <div className="flex flex-col items-end sm:items-start leading-tight text-right sm:text-left">
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-500 whitespace-nowrap">MAIN VIBE</span>
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-500 whitespace-nowrap">OF THE WEEK:</span>
            </div>
            <div className="flex flex-col items-start leading-[0.85]">
              {captionLines.map((line, idx) => {
                const isSubtext = line.includes('(');
                return <span key={idx} className={`font-black uppercase ${isSubtext ? '' : 'text-3xl sm:text-3xl'}`} style={{ color: captionColor, letterSpacing: CAPTION_LETTER_SPACING, fontSize: isSubtext ? '0.75rem' : undefined, lineHeight: isSubtext ? '1.2' : undefined, marginTop: isSubtext ? '0.25rem' : undefined }}>{line}</span>
              })}
            </div>
          </div>
        </div>
        <div className="pb-16 flex flex-col items-center w-full">
          <span className="text-xl sm:text-2xl font-black uppercase tracking-widest mb-4" style={{ color: isNAState ? '#4B5563' : 'rgb(55, 65, 81)' }}>Week Rank</span>
          <div className="flex flex-row items-center gap-6 sm:gap-12">
            <div className="flex flex-col items-center gap-2">
              <div className="relative">
                <GradientStar percentage={100} score={avgScore} sizeClass="size-15 sm:size-15" isNA={isNAState} customGradientStops={customGradientStops} starColor={isNAState ? '#647280' : dominantColor} onStarClick={() => exportElement(footerRef, 'Main-Rank')} />
              </div>
              {!isNAState && <span className="text-2xl sm:text-4xl font-black tracking-tighter leading-none" style={{ backgroundImage: textGradientStyle, color: customGradientStops ? 'transparent' : dominantColor, WebkitBackgroundClip: customGradientStops ? 'text' : 'border-box', backgroundClip: customGradientStops ? 'text' : 'border-box' }}>{avgScore.toFixed(3).endsWith('0') ? avgScore.toFixed(2) : avgScore.toFixed(3)}</span>}
            </div>
            <span className="text-5xl sm:text-9xl font-black uppercase tracking-tighter" style={{ backgroundImage: reverseRankLabelGradient !== 'none' ? reverseRankLabelGradient : 'none', WebkitBackgroundClip: reverseRankLabelGradient !== 'none' ? 'text' : 'border-box', backgroundClip: reverseRankLabelGradient !== 'none' ? 'text' : 'border-box', color: isNAState ? '#4B5563' : (reverseRankLabelGradient !== 'none' ? 'transparent' : dominantColor) }}>{getRankLabel(avgScore, isNAState)}</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

const SEASON_EDITION_LABEL = 'DECEMBER SEASON';

const EDITION_COLOR = '#b5fff8';

const HEADER_TITLE_SIZE = 'clamp(1.5rem, 8.5vw, 5rem)';
const HEADER_DATE_SIZE = 'var(--header-date-size)';
const EDITION_FONT_SIZE = `calc((${HEADER_TITLE_SIZE} + ${HEADER_DATE_SIZE}) / 3)`;

const SEASON_START_WEEK = 49;
const SEASON_END_WEEK = 52;
const isSeasonWeek = (week) => week >= SEASON_START_WEEK && week <= SEASON_END_WEEK;

const EditionBadge = () => (
  <div className="flex items-center gap-3 w-full max-w-4xl mt-3"  style={{color: '#000000'}}>
    <span className="h-px flex-1" style={{ background: `linear-gradient(to right, transparent, ${EDITION_COLOR})`, color: '#000000'}} />
    <span 
      className="inline-flex items-center gap-[0.45em] font-black uppercase whitespace-nowrap rounded-full border-2 px-4 py-1 leading-none"
      style={{ fontSize: EDITION_FONT_SIZE, letterSpacing: '0.08em', background: 'linear-gradient(to bottom, #00afe0, #52ffee)', color: '#f0f3f4', borderColor:'#000000' }}
    >
      <Snowflake aria-hidden="true" style={{ width: '1em', height: '0.5em', flexShrink: 0, color: '#f0f3f4' }} />
      {SEASON_EDITION_LABEL}
      <Snowflake aria-hidden="true" style={{ width: '0.5em', height: '0.5em', flexShrink: 0 }} />
    </span>
    <span className="h-px flex-1" style={{ background: `linear-gradient(to bottom, #29ffff, #b5fff8)` }} />
  </div>
);

const WEEK_TEXT_CLASS = 'text-sm sm:text-base font-extrabold tracking-widest uppercase';

const WEEK_INPUT_CLASS = `${WEEK_TEXT_CLASS} bg-transparent text-center text-gray-300 border-b-2 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`;

const Header = ({ weekNumber, weekYear, dateRangeText, showSeasonBadge = true, onWeekChange }) => {
  const ref = useRef(null);
  const [isEditingWeek, setIsEditingWeek] = useState(false);
  const [draftWeek, setDraftWeek] = useState('');
  const [draftYear, setDraftYear] = useState('');
  const [weekError, setWeekError] = useState(false);
  const [yearError, setYearError] = useState(false);

  const titleGradient = `linear-gradient(to right, ${tierBase.map(t => getTierAccent(t)).join(', ')})`;

  const startWeekEdit = () => {
    setDraftWeek(String(weekNumber));
    setDraftYear(String(weekYear));
    setWeekError(false);
    setYearError(false);
    setIsEditingWeek(true);
  };

  const cancelWeekEdit = () => {
    setIsEditingWeek(false);
    setWeekError(false);
    setYearError(false);
  };

  const confirmWeekEdit = () => {
    const w = Number(draftWeek);
    const y = Number(draftYear);
    const weekOk = isValidWeekNumber(w);
    const yearOk = isValidWeekYear(y);
    if (!weekOk || !yearOk) {
      setWeekError(!weekOk);
      setYearError(!yearOk);
      return;
    }
    onWeekChange?.(w, y);
    setIsEditingWeek(false);
    setWeekError(false);
    setYearError(false);
  };

  const handleEditKeyDown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); confirmWeekEdit(); }
    if (e.key === 'Escape') cancelWeekEdit();
  };

  return (
    <header className="flex flex-col items-center mb-10 text-center select-none pb-4 font-sans relative" ref={ref}>
      <div className="absolute inset-0 z-50 opacity-0 cursor-pointer" onClick={() => { if (!isEditingWeek) exportElement(ref, 'Header'); }} />
      <h1 className="font-black tracking-tighter uppercase bg-clip-text text-transparent leading-[1.2] px-8" style={{ backgroundImage: titleGradient, whiteSpace: 'nowrap', WebkitBackgroundClip: 'text', backgroundClip: 'text', fontSize: HEADER_TITLE_SIZE }}>FRESH PACK O'FLOW</h1>
      {showSeasonBadge && <EditionBadge />}
      <p className="font-bold mt-3 text-gray-400" style={{ fontSize: HEADER_DATE_SIZE }}>{dateRangeText}</p>

      <div className="relative z-[60] mt-1 flex items-center justify-center gap-2">
        {isEditingWeek ? (
          <>
            <span className={`${WEEK_TEXT_CLASS} text-gray-600`}>WEEK</span>
            <input
              type="number"
              min="1"
              max="53"
              step="1"
              autoFocus
              aria-label="Week number"
              value={draftWeek}
              onChange={e => { setDraftWeek(e.target.value); setWeekError(false); }}
              onKeyDown={handleEditKeyDown}
              className={`${WEEK_INPUT_CLASS} w-14 ${weekError ? 'border-red-500' : 'border-gray-600'}`}
            />
            <input
              type="number"
              min="2000"
              max="2100"
              step="1"
              aria-label="Year"
              value={draftYear}
              onChange={e => { setDraftYear(e.target.value); setYearError(false); }}
              onKeyDown={handleEditKeyDown}
              className={`${WEEK_INPUT_CLASS} w-20 ${yearError ? 'border-red-500' : 'border-gray-600'}`}
            />
            <button
              type="button"
              onClick={confirmWeekEdit}
              aria-label="Confirm week number and year"
              className="p-1 rounded-full text-emerald-400 hover:bg-emerald-500/10 transition-all"
            >
              <Check size={18} />
            </button>
          </>
        ) : (
          <p onClick={startWeekEdit} className={`${WEEK_TEXT_CLASS} text-gray-600 hover:text-gray-400 cursor-text transition-colors`}>WEEK {weekNumber}</p>
        )}
      </div>
    </header>
  );
};

const FreshPackOFlow = () => {
  useAppFont();
  const sessionId = useMemo(() => getSessionId(), []);
  const initialWeek = useMemo(() => getCurrentWeekInfo(), []);
  const importInputRef = useRef(null);

  const [releases, setReleases] = useState([]);
  const [weekNumber, setWeekNumber] = useState(initialWeek.weekNumber);
  const [weekYear, setWeekYear] = useState(initialWeek.weekYear);

  const [isLoaded, setIsLoaded] = useState(false);
  const canSaveRef = useRef(false);

  const isSeason = isSeasonWeek(weekNumber);
  tierBase = buildTiers(isSeason ? SEASON_COLORS : REGULAR_COLORS);
  
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isRateOpen, setIsRateOpen] = useState(false);
  const [isScoresOpen, setIsScoresOpen] = useState(false);
  const [selectedRelease, setSelectedRelease] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  const currentRelease = useMemo(() => {
    if (!selectedRelease) return null;
    return releases.find(r => r.title === selectedRelease.title && r.artist === selectedRelease.artist) || selectedRelease;
  }, [releases, selectedRelease]);

  const weekInfo = useMemo(() => {
    const { startDate, endDate } = getDatesFromWeekNumber(weekNumber, weekYear);
    return {
      weekNumber,
      weekYear,
      dateRangeText: formatWeekDateRange(startDate, endDate),
    };
  }, [weekNumber, weekYear]);

  React.useEffect(() => {
    let cancelled = false;

    const restore = async () => {
      try {
        if (!sessionId) return;
        const saved = await loadSession(sessionId);
        if (cancelled) return;
        if (saved) {
          setReleases(sanitizeReleases(saved.releases));
          if (isValidWeekNumber(saved.weekNumber)) setWeekNumber(saved.weekNumber);
          if (isValidWeekYear(saved.weekYear)) setWeekYear(saved.weekYear);
        }
        canSaveRef.current = true;
        pruneOldSessions(sessionId).catch(() => {});
      } catch (err) {
        console.error('Failed to load session data', err);
      } finally {
        if (!cancelled) setIsLoaded(true);
      }
    };

    restore();
    return () => { cancelled = true; };
  }, [sessionId]);

  React.useEffect(() => {
    if (!isLoaded || !canSaveRef.current) return;
    saveSession(sessionId, { weekNumber, weekYear, releases })
      .catch(err => console.error('Failed to save session data', err));
  }, [isLoaded, sessionId, weekNumber, weekYear, releases]);

  const metrics = useMemo(() => {
    const grouped = { TOP: [], POP: [], MOP: [], FLOP: [], STOP: [], NOP: [] };
    const scored = releases.filter(r => r.score !== null);
    releases.forEach(r => grouped[r.score === null ? 'NOP' : getRankLabel(r.score, false)].push(r));

    const totalW = scored.reduce(
      (acc, r) => acc + getReleaseWeight(r.score, getRankLabel(r.score, false)),
      0
    );

    // 1) Базовые показатели каждого тира (оттенок определяется как и раньше)
    const baseStats = tierBase.map(t => {
      const rels = grouped[t.label];
      const count = rels.length;
      const slots = getTierSlotCount(t.label, rels);
      const wNum = rels.reduce(
        (acc, r) => acc + getReleaseWeight(r.score, t.label),
        0
      );

      const tierAvg = count ? rels.reduce((acc, r) => acc + r.score, 0) / count : null;
      const hueColor = tierAvg === null ? t.bgColor : getTierBlend(tierAvg, t.label, tier => tier.bgColor);

      return {
        label: t.label,
        ratio: totalW > 0 ? wNum / totalW : 0,
        val: wNum,
        slots,
        hueColor,
        rowBgColor: t.rowBgColor,
        headerBgColor: t.bgColor,
      };
    });

    // 2) Ранжирование тиров по заполненности (при равенстве - по tier ratio)
    const saturationRange = getTierFooterSaturationRange(tierBase);
    const rankByLabel = {};
    [...baseStats].sort(compareTierFill).forEach((s, i) => { rankByLabel[s.label] = i; });

    // 3) Насыщенность - по рангу; яркость - как раньше (slots / 10); оттенок - прежний
    const tierStats = baseStats.map(s => {
      const saturation = getTierFooterSaturation(rankByLabel[s.label], baseStats.length, saturationRange);
      const lightness = getTierFooterLightness(s.rowBgColor, s.headerBgColor, s.slots / TIER_FOOTER_FULL_COUNT);
      return {
        ...s,
        computedColor: getTierFooterColor(saturation, lightness, s.hueColor),
        emptyColor: '#585858',
      };
    });

    return {
      grouped,
      colors: tierStats.reduce((a, s) => ({ ...a, [s.label]: s.computedColor }), {}),
      emptyColors: tierStats.reduce((a, s) => ({ ...a, [s.label]: s.emptyColor }), {}),
      ratios: tierStats.reduce((a, s) => ({ ...a, [s.label]: s.ratio }), {}),
      pie: tierStats.map(s => ({ name: s.label, value: s.val, color: s.computedColor })),
      dominant: tierStats.reduce((p, c) => (c.val > p.val ? c : p), { val: -1 }),
      avg: scored.length ? scored.reduce((a, b) => a + b.score, 0) / scored.length : 0,
      scoredCount: scored.length,
      tierStats
    };
  }, [releases, isSeason]);

  const handleSave = (data) => {
    if (isEditing) {
      setReleases(prev =>
        prev
          .map(r => (
            r.title === selectedRelease.title && r.artist === selectedRelease.artist
              ? { ...data, ratings: r.ratings || [], score: r.score ?? null }
              : r
          ))
          .sort(compareReleases)
      );
    } else {
      setReleases(prev => [...prev, { ...data, ratings: [], score: null }].sort(compareReleases));
    }

    setIsEditing(false);
    setSelectedRelease(null);
  };

  const handleDelete = () => {
    setReleases(prev =>
      prev.filter(r => !(r.title === selectedRelease.title && r.artist === selectedRelease.artist))
    );
    setIsConfirmOpen(false);
    setSelectedRelease(null);
  };

  const updateSelectedRatings = (updater) => {
    if (!selectedRelease) return;
    setReleases(prev =>
      prev
        .map(r => {
          if (!(r.title === selectedRelease.title && r.artist === selectedRelease.artist)) return r;
          const ratings = updater(r.ratings || []);
          return { ...r, ratings, score: computeScore(ratings) };
        })
        .sort(compareReleases)
    );
  };

  const handleAddRating = (value) => {
    updateSelectedRatings(ratings => [...ratings, value]);
  };

  const handleUpdateRating = (index, value) => {
    updateSelectedRatings(ratings => ratings.map((v, i) => (i === index ? value : v)));
  };

  const handleDeleteRating = (index) => {
    updateSelectedRatings(ratings => ratings.filter((_, i) => i !== index));
  };

  const handleExportJson = () => {
    const payload = {
      version: 1,
      weekNumber,
      weekYear,
      releases,
    };

    downloadJsonFile(
      payload,
      `fresh-pack-week-${weekYear}-${String(weekNumber).padStart(2, '0')}`
    );
  };

  const handleImportJson = (e) => {
    const input = e.target;
    const file = input.files?.[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);

        const nextWeekNumber = Number(parsed.weekNumber);
        const nextWeekYear = Number(parsed.weekYear);

        if (!isValidWeekNumber(nextWeekNumber)) {
          throw new Error('Invalid week number');
        }

        if (!isValidWeekYear(nextWeekYear)) {
          throw new Error('Invalid week year');
        }

        const nextReleases = sanitizeReleases(parsed.releases);

        setReleases(nextReleases);
        setWeekNumber(nextWeekNumber);
        setWeekYear(nextWeekYear);

        setIsFormOpen(false);
        setIsMenuOpen(false);
        setIsConfirmOpen(false);
        setIsRateOpen(false);
        setIsScoresOpen(false);
        setSelectedRelease(null);
        setIsEditing(false);
      } catch (err) {
        console.error('Import failed', err);
        alert('Invalid JSON file');
      } finally {
        input.value = '';
      }
    };

    reader.onerror = () => {
      alert('Could not read file');
      input.value = '';
    };

    reader.readAsText(file);
  };

  const handleResetAll = () => {
    const shouldReset = window.confirm(
      'Clear all releases and return week to current?'
    );

    if (!shouldReset) return;

    const currentWeek = getCurrentWeekInfo();

    setReleases([]);
    setWeekNumber(currentWeek.weekNumber);
    setWeekYear(currentWeek.weekYear);

    setIsFormOpen(false);
    setIsMenuOpen(false);
    setIsConfirmOpen(false);
    setIsRateOpen(false);
    setIsScoresOpen(false);
    setSelectedRelease(null);
    setIsEditing(false);
  };

  const handleWeekChange = (week, year) => {
    setWeekNumber(week);
    setWeekYear(year);
  };

  if (!isLoaded) return <div className="min-h-screen bg-black" />;

  return (
    <div className="min-h-screen bg-black text-white p-4 sm:p-8 font-sans">
      <style>{FONT_CSS}</style>
      <div className="max-w-5xl mx-auto">
        <Header {...weekInfo} showSeasonBadge={isSeason} onWeekChange={handleWeekChange} />

        <div className="mb-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <button
            onClick={handleExportJson}
            className="px-5 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] transition-all"
          >
            Export JSON
          </button>

          <button
            onClick={() => importInputRef.current?.click()}
            className="px-5 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] transition-all"
          >
            Import JSON
          </button>

          <button
            onClick={handleResetAll}
            className="px-5 py-3 rounded-2xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 font-black uppercase tracking-widest text-[10px] transition-all"
          >
            Reset
          </button>

          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleImportJson}
          />
        </div>

        <main className="space-y-4">
          {(metrics.grouped.NOP.length ? [...tierBase, NOP_TIER] : tierBase).map(t => (
            <TierRow
              key={t.label}
              {...t}
              releases={metrics.grouped[t.label]}
              tierRatio={metrics.ratios[t.label]}
              computedColor={metrics.colors[t.label]}
              emptyColor={metrics.emptyColors[t.label]}
              neonEnabled={isSeason}
              onRowClick={() => {
                setIsEditing(false);
                setSelectedRelease(null);
                setIsFormOpen(true);
              }}
              onReleaseClick={(rel) => {
                setSelectedRelease(rel);
                setIsMenuOpen(true);
              }}
            />
          ))}
        </main>

        <MusicRankingFooter
          avgScore={metrics.avg}
          isNAState={!metrics.scoredCount}
          pieData={metrics.pie}
          dominantLabel={metrics.dominant.label}
          dominantColor={!metrics.scoredCount ? '#647280' : metrics.colors[metrics.dominant.label]}
          tierBase={tierBase}
          tierStats={metrics.tierStats}
        />
      </div>

      <ActionMenuModal
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        ratingsCount={currentRelease?.ratings?.length ?? 0}
        onRate={() => {
          setIsMenuOpen(false);
          setIsRateOpen(true);
        }}
        onScores={() => {
          setIsMenuOpen(false);
          setIsScoresOpen(true);
        }}
        onEdit={() => {
          setIsMenuOpen(false);
          setIsEditing(true);
          setIsFormOpen(true);
        }}
        onDelete={() => {
          setIsMenuOpen(false);
          setIsConfirmOpen(true);
        }}
      />

      <ReleaseFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setIsEditing(false);
          setSelectedRelease(null);
        }}
        onSave={handleSave}
        initialData={isEditing ? selectedRelease : null}
        releases={releases}
      />

      <RateModal
        isOpen={isRateOpen}
        onClose={() => {
          setIsRateOpen(false);
          setSelectedRelease(null);
        }}
        onSave={handleAddRating}
      />

      <ScoresModal
        isOpen={isScoresOpen}
        onClose={() => {
          setIsScoresOpen(false);
          setSelectedRelease(null);
        }}
        release={currentRelease}
        onUpdate={handleUpdateRating}
        onDelete={handleDeleteRating}
      />

      <ConfirmDeleteModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
};

export default FreshPackOFlow;
