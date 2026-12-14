import type { Project, RoomType, StylePreference } from '@/lib/types';

/**
 * Deterministic, dependency-free room photo analysis.
 *
 * The maths below runs on the actual pixels of the photo the user uploaded, so
 * the palette, brightness, contrast and warmth figures are measurements of that
 * image. There is no external vision model configured for this build, so the
 * recommendations are rule-based design guidance derived from those
 * measurements rather than generated prose.
 */

export interface ColorSwatch {
  hex: string;
  name: string;
  share: number;
}

export interface PaletteEntry {
  role: 'wall' | 'secondary' | 'accent' | 'trim';
  hex: string;
  name: string;
}

export type LightingLevel = 'low' | 'moderate' | 'bright';
export type RoomTone = 'warm' | 'neutral' | 'cool';

export interface RoomAnalysis {
  dominantColors: ColorSwatch[];
  palette: PaletteEntry[];
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  lighting: LightingLevel;
  tone: RoomTone;
  summary: string;
  recommendations: string[];
  pixelSample: number;
  width: number;
  height: number;
}

export interface ConceptBoard {
  title: string;
  style: StylePreference;
  summary: string;
  palette: { hex: string; name: string; role: string }[];
  materials: string[];
  furniture: string[];
  lighting: string[];
  costTier: 'light' | 'balanced' | 'premium';
  budgetShare: number;
  effort: string;
}

const NAMED_COLORS: { name: string; hex: string }[] = [
  { name: 'White', hex: '#ffffff' },
  { name: 'Off White', hex: '#f5f2ec' },
  { name: 'Cream', hex: '#f1e6cf' },
  { name: 'Beige', hex: '#d8c6a8' },
  { name: 'Sand', hex: '#cbb289' },
  { name: 'Terracotta', hex: '#b5603c' },
  { name: 'Rust', hex: '#9c4a2a' },
  { name: 'Warm Grey', hex: '#a09a92' },
  { name: 'Cool Grey', hex: '#8f949a' },
  { name: 'Charcoal', hex: '#3b3b3f' },
  { name: 'Black', hex: '#141416' },
  { name: 'Walnut', hex: '#5c4033' },
  { name: 'Oak', hex: '#a9805a' },
  { name: 'Mustard', hex: '#c99a2e' },
  { name: 'Olive', hex: '#7d8259' },
  { name: 'Sage', hex: '#9caf88' },
  { name: 'Forest Green', hex: '#31543f' },
  { name: 'Teal', hex: '#2f6f6b' },
  { name: 'Navy', hex: '#2a3a5c' },
  { name: 'Sky Blue', hex: '#a7c4d8' },
  { name: 'Blush', hex: '#e3b8b0' },
  { name: 'Rose', hex: '#c97f86' },
  { name: 'Plum', hex: '#6b4159' },
  { name: 'Marigold', hex: '#e2a63b' },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function toHex(r: number, g: number, b: number): string {
  const part = (value: number) =>
    clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function hexToHsl(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map((value) => value / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  if (max === min) return [0, 0, lightness];
  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hue: number;
  if (max === r) hue = ((g - b) / delta + (g < b ? 6 : 0)) / 6;
  else if (max === g) hue = ((b - r) / delta + 2) / 6;
  else hue = ((r - g) / delta + 4) / 6;
  return [hue * 360, saturation, lightness];
}

export function hslToHex(hue: number, saturation: number, lightness: number): string {
  const h = ((hue % 360) + 360) % 360 / 360;
  const s = clamp(saturation, 0, 1);
  const l = clamp(lightness, 0, 1);
  if (s === 0) {
    const value = l * 255;
    return toHex(value, value, value);
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    let temp = t;
    if (temp < 0) temp += 1;
    if (temp > 1) temp -= 1;
    if (temp < 1 / 6) return p + (q - p) * 6 * temp;
    if (temp < 1 / 2) return q;
    if (temp < 2 / 3) return p + (q - p) * (2 / 3 - temp) * 6;
    return p;
  };
  return toHex(channel(h + 1 / 3) * 255, channel(h) * 255, channel(h - 1 / 3) * 255);
}

export function shiftLightness(hex: string, amount: number): string {
  const [hue, saturation, lightness] = hexToHsl(hex);
  return hslToHex(hue, saturation, clamp(lightness + amount, 0.04, 0.97));
}

export function rotateHue(hex: string, degrees: number): string {
  const [hue, saturation, lightness] = hexToHsl(hex);
  return hslToHex(hue + degrees, saturation, lightness);
}

export function nameColor(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  let best = NAMED_COLORS[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of NAMED_COLORS) {
    const [cr, cg, cb] = hexToRgb(candidate.hex);
    const distance = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = candidate;
    }
  }
  return best.name;
}

interface Bucket {
  count: number;
  r: number;
  g: number;
  b: number;
}

/**
 * Measure a room photo from raw RGBA pixels.
 * Pure function: safe to run in a browser canvas or a Node test.
 */
export function analyzePixels(
  data: Uint8ClampedArray | number[],
  width: number,
  height: number
): RoomAnalysis {
  const buckets = new Map<number, Bucket>();
  let lumaSum = 0;
  let lumaSquareSum = 0;
  let saturationSum = 0;
  let warmthSum = 0;
  let samples = 0;

  const total = width * height;
  const step = Math.max(1, Math.floor(Math.sqrt(total / 20000)));

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const index = (y * width + x) * 4;
      const alpha = data[index + 3] ?? 255;
      if (alpha < 16) continue;
      const r = data[index];
      const g = data[index + 1];
      const b = data[index + 2];

      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      lumaSum += luma;
      lumaSquareSum += luma * luma;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      saturationSum += max === 0 ? 0 : (max - min) / max;
      warmthSum += r - b;

      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.count += 1;
        bucket.r += r;
        bucket.g += g;
        bucket.b += b;
      } else {
        buckets.set(key, { count: 1, r, g, b });
      }
      samples += 1;
    }
  }

  if (samples === 0) {
    return {
      dominantColors: [{ hex: '#d8c6a8', name: 'Beige', share: 1 }],
      palette: [
        { role: 'wall', hex: '#efe7d8', name: 'Off White' },
        { role: 'secondary', hex: '#d8c6a8', name: 'Beige' },
        { role: 'accent', hex: '#b5603c', name: 'Terracotta' },
        { role: 'trim', hex: '#f5f2ec', name: 'Off White' },
      ],
      brightness: 0,
      contrast: 0,
      saturation: 0,
      warmth: 0,
      lighting: 'low',
      tone: 'neutral',
      summary: 'The photo could not be read, so no measurements are available.',
      recommendations: ['Try a JPG or PNG photo taken in daylight with the room fully visible.'],
      pixelSample: 0,
      width,
      height,
    };
  }

  const meanLuma = lumaSum / samples;
  const variance = Math.max(0, lumaSquareSum / samples - meanLuma * meanLuma);
  const brightness = clamp((meanLuma / 255) * 100, 0, 100);
  const contrast = clamp((Math.sqrt(variance) / 128) * 100, 0, 100);
  const saturation = clamp((saturationSum / samples) * 100, 0, 100);
  const warmth = clamp((warmthSum / samples / 255) * 100, -100, 100);

  const ordered = [...buckets.values()].sort((a, b) => b.count - a.count);
  const merged: { r: number; g: number; b: number; count: number }[] = [];
  for (const bucket of ordered) {
    const r = bucket.r / bucket.count;
    const g = bucket.g / bucket.count;
    const b = bucket.b / bucket.count;
    const near = merged.find(
      (item) => (item.r - r) ** 2 + (item.g - g) ** 2 + (item.b - b) ** 2 < 900
    );
    if (near) {
      near.r = (near.r * near.count + r * bucket.count) / (near.count + bucket.count);
      near.g = (near.g * near.count + g * bucket.count) / (near.count + bucket.count);
      near.b = (near.b * near.count + b * bucket.count) / (near.count + bucket.count);
      near.count += bucket.count;
    } else {
      merged.push({ r, g, b, count: bucket.count });
    }
    if (merged.length >= 6) break;
  }

  merged.sort((a, b) => b.count - a.count);
  const dominantColors: ColorSwatch[] = merged.slice(0, 5).map((item) => {
    const hex = toHex(item.r, item.g, item.b);
    return {
      hex,
      name: nameColor(hex),
      share: Math.round((item.count / samples) * 100) / 100,
    };
  });

  const byLightness = [...dominantColors].sort(
    (a, b) => hexToHsl(b.hex)[2] - hexToHsl(a.hex)[2]
  );
  const bySaturation = [...dominantColors].sort(
    (a, b) => hexToHsl(b.hex)[1] - hexToHsl(a.hex)[1]
  );
  const base = dominantColors[0].hex;
  const palette: PaletteEntry[] = [
    {
      role: 'wall',
      hex: shiftLightness(base, 0.16),
      name: nameColor(shiftLightness(base, 0.16)),
    },
    {
      role: 'secondary',
      hex: dominantColors[1]?.hex ?? shiftLightness(base, -0.12),
      name: dominantColors[1]?.name ?? nameColor(shiftLightness(base, -0.12)),
    },
    {
      role: 'accent',
      hex: bySaturation[0].hex,
      name: bySaturation[0].name,
    },
    {
      role: 'trim',
      hex: byLightness[0].hex,
      name: byLightness[0].name,
    },
  ];

  const lighting: LightingLevel = brightness < 38 ? 'low' : brightness < 62 ? 'moderate' : 'bright';
  const tone: RoomTone = warmth > 8 ? 'warm' : warmth < -8 ? 'cool' : 'neutral';

  const summary = `This photo measures ${Math.round(brightness)}% brightness with ${tone} undertones and ${dominantColors[0].name.toLowerCase()} as the dominant colour (${Math.round(
    dominantColors[0].share * 100
  )}% of the frame). Contrast is ${contrast < 22 ? 'soft' : contrast < 45 ? 'moderate' : 'strong'} and colour intensity is ${Math.round(
    saturation
  )}%.`;

  const recommendations: string[] = [];
  if (lighting === 'low') {
    recommendations.push(
      'The room reads dark: add a layered plan with ceiling ambient light, one task light and one accent light before choosing dark paint.'
    );
  } else if (lighting === 'bright') {
    recommendations.push(
      'Daylight is strong, so mid-tone or deep wall colours will hold up without washing out; avoid very pale shades near large windows.'
    );
  } else {
    recommendations.push(
      'Lighting is balanced, so you can go one step lighter or darker than the current wall shade without changing the feel of the room.'
    );
  }
  if (contrast < 22) {
    recommendations.push(
      'Low contrast can look flat: pick a trim or accent that is at least two shades darker than the wall colour.'
    );
  }
  if (saturation > 55) {
    recommendations.push(
      'Colour intensity is high. Keep large surfaces neutral and repeat the strong colour only on one wall or in textiles.'
    );
  }
  if (warmth > 18) {
    recommendations.push(
      'Warm cast is dominant. A cool accent (sage, teal or soft grey-blue) balances yellow light from bulbs and evening sun.'
    );
  }
  if (warmth < -18) {
    recommendations.push(
      'The space skews cool. Warm woods, brass hardware or a terracotta accent will stop it feeling clinical.'
    );
  }
  if (dominantColors[0].share > 0.55) {
    recommendations.push(
      `${dominantColors[0].name} covers most of the frame, so break it up with texture (rug, curtains, cushions) instead of another flat painted surface.`
    );
  }

  return {
    dominantColors,
    palette,
    brightness: Math.round(brightness),
    contrast: Math.round(contrast),
    saturation: Math.round(saturation),
    warmth: Math.round(warmth),
    lighting,
    tone,
    summary,
    recommendations: recommendations.slice(0, 5),
    pixelSample: samples,
    width,
    height,
  };
}

const ROOM_MATERIALS: Record<RoomType, string[]> = {
  bedroom: ['Cotton or linen curtains', 'Low-VOC emulsion for walls', 'Engineered wood or vitrified flooring'],
  living_room: ['Washable emulsion for walls', 'Vitrified tiles or engineered wood', 'Performance fabric for seating'],
  kitchen: ['Moisture-resistant emulsion', 'Anti-skid ceramic floor tiles', 'Quartz or granite countertop'],
  bathroom: ['Anti-fungal bathroom paint', 'Anti-skid ceramic tiles', 'Chrome or brushed-brass fittings'],
  study_room: ['Matt emulsion for walls', 'Engineered wood flooring', 'Acoustic pin board or cork'],
  other: ['Low-VOC emulsion for walls', 'Durable flooring', 'Neutral trim paint'],
};

const STYLE_NOTES: Record<StylePreference, { furniture: string[]; lighting: string[]; materials: string[] }> = {
  modern: {
    furniture: ['Low-profile sofa or bed with clean lines', 'Handleless storage units', 'Glass or metal coffee table'],
    lighting: ['Recessed ceiling spots', 'Linear pendant over the table', 'Warm-white 2700K bulbs'],
    materials: ['Matte laminate finishes', 'Powder-coated metal', 'Large-format tiles'],
  },
  minimalist: {
    furniture: ['One statement seating piece', 'Closed storage to hide clutter', 'Wall-mounted shelf'],
    lighting: ['Single sculptural pendant', 'Hidden LED cove strip', 'Dimmable warm bulbs'],
    materials: ['Micro-topping or matte paint', 'Pale oak veneer', 'Linen textiles'],
  },
  traditional: {
    furniture: ['Carved wooden bed or sofa', 'Display cabinet', 'Upholstered armchair'],
    lighting: ['Brass chandelier', 'Table lamps with fabric shades', 'Warm-white bulbs'],
    materials: ['Solid sheesham or teak', 'Printed cotton textiles', 'Polished stone floor'],
  },
  scandinavian: {
    furniture: ['Light oak furniture', 'Slipcovered sofa', 'Simple open shelving'],
    lighting: ['Paper or opal glass pendant', 'Floor lamp with linen shade', 'Warm diffused light'],
    materials: ['Whitewashed oak', 'Wool and cotton textiles', 'Matte white paint'],
  },
  industrial: {
    furniture: ['Metal-framed shelving', 'Leather or canvas seating', 'Reclaimed wood table'],
    lighting: ['Exposed filament pendants', 'Track lighting', 'Black metal fixtures'],
    materials: ['Exposed brick or concrete finish', 'Blackened steel', 'Distressed wood'],
  },
  bohemian: {
    furniture: ['Rattan or cane seating', 'Floor cushions', 'Open textile storage'],
    lighting: ['Woven pendant shades', 'Fairy or string lights', 'Warm amber bulbs'],
    materials: ['Cane and jute', 'Block-print cotton', 'Terracotta accessories'],
  },
  custom: {
    furniture: ['Pieces that match your existing favourites', 'Mixed wood and metal storage', 'Flexible modular seating'],
    lighting: ['One ambient and one task light', 'Dimmable warm-white bulbs', 'Accent lamp for evenings'],
    materials: ['Durable paint finish', 'Locally available flooring', 'Washable upholstery'],
  },
};

/**
 * Build three concrete makeover directions from a measured analysis and the
 * project brief. Cost shares are planning guidance against the project budget.
 */
export function generateConcepts(analysis: RoomAnalysis, project: Project): ConceptBoard[] {
  const style = project.style;
  const notes = STYLE_NOTES[style] ?? STYLE_NOTES.custom;
  const base = analysis.dominantColors[0]?.hex ?? '#d8c6a8';
  const wall = shiftLightness(base, 0.2);
  const accent = rotateHue(base, 150);
  const deep = shiftLightness(base, -0.3);
  const roomMaterials = ROOM_MATERIALS[project.room_type] ?? ROOM_MATERIALS.other;
  const budget = Number(project.budget) || 0;

  return [
    {
      title: 'Refresh the existing palette',
      style,
      summary: `Keep the ${analysis.dominantColors[0].name.toLowerCase()} base that already works in this photo and lift it with one cleaner trim shade. Lowest risk, quickest turnaround.`,
      palette: [
        { role: 'wall', hex: wall, name: nameColor(wall) },
        { role: 'trim', hex: '#f5f2ec', name: 'Off White' },
        { role: 'accent', hex: shiftLightness(accent, 0.05), name: nameColor(shiftLightness(accent, 0.05)) },
      ],
      materials: [...roomMaterials, 'Repaint trim and doors in the same off-white'],
      furniture: ['Keep existing furniture layout', notes.furniture[0], 'Add two textured cushions in the accent shade'],
      lighting: [notes.lighting[2], 'Replace any cool-white bulbs with warm-white'],
      costTier: 'light',
      budgetShare: budget ? Math.round(budget * 0.25) : 0,
      effort: '1–2 weekends, mostly painting and styling',
    },
    {
      title: 'Contrast-led update',
      style,
      summary: `Use the measured ${Math.round(analysis.brightness)}% brightness and ${analysis.contrast < 22 ? 'soft' : 'present'} contrast to add a defined accent wall plus darker joinery.`,
      palette: [
        { role: 'wall', hex: shiftLightness(base, 0.1), name: nameColor(shiftLightness(base, 0.1)) },
        { role: 'accent', hex: deep, name: nameColor(deep) },
        { role: 'trim', hex: '#f5f2ec', name: 'Off White' },
        { role: 'secondary', hex: accent, name: nameColor(accent) },
      ],
      materials: [...roomMaterials, 'One accent-wall coat in the deep shade'],
      furniture: [notes.furniture[0], 'Replace one bulky item with a slimmer profile', 'Add a rug that repeats the accent colour'],
      lighting: [notes.lighting[0], notes.lighting[1]],
      costTier: 'balanced',
      budgetShare: budget ? Math.round(budget * 0.55) : 0,
      effort: '2–4 weekends with one helper for painting',
    },
    {
      title: `Full ${STYLE_LABELS_FALLBACK[style] ?? 'style'} makeover`,
      style,
      summary: `A complete ${(STYLE_LABELS_FALLBACK[style] ?? style).toLowerCase()} pass: new palette, new storage and lighting plan for the whole ${ROOM_TYPE_FALLBACK[project.room_type] ?? 'room'}.`,
      palette: [
        { role: 'wall', hex: wall, name: nameColor(wall) },
        { role: 'accent', hex: rotateHue(base, 190), name: nameColor(rotateHue(base, 190)) },
        { role: 'trim', hex: '#efe9dd', name: 'Off White' },
        { role: 'secondary', hex: deep, name: nameColor(deep) },
      ],
      materials: [...roomMaterials, ...notes.materials],
      furniture: notes.furniture,
      lighting: notes.lighting,
      costTier: 'premium',
      budgetShare: budget ? Math.round(budget * 0.9) : 0,
      effort: '4–6 weekends or a hired crew for painting and carpentry',
    },
  ];
}

const STYLE_LABELS_FALLBACK: Record<string, string> = {
  modern: 'Modern',
  minimalist: 'Minimalist',
  traditional: 'Traditional',
  scandinavian: 'Scandinavian',
  industrial: 'Industrial',
  bohemian: 'Bohemian',
  custom: 'Custom',
};

const ROOM_TYPE_FALLBACK: Record<string, string> = {
  bedroom: 'bedroom',
  living_room: 'living room',
  kitchen: 'kitchen',
  bathroom: 'bathroom',
  study_room: 'study room',
  other: 'room',
};
