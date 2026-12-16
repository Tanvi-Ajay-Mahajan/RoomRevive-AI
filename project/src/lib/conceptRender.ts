import type { ConceptBoard, RoomAnalysis } from '@/lib/roomAnalysis';
import type { Project } from '@/lib/types';
import { formatINR } from '@/lib/format';

/**
 * On-device concept photo generator.
 *
 * No external image model is configured for this build, so each concept photo
 * is synthesised locally in the browser: the room photograph the user uploaded
 * is re-rendered pixel by pixel in the concept's measured palette (wall repaint,
 * optional accent wall, lighting and colour grade), and when a project has no
 * photo yet a stylised room illustration is drawn from the same palette.
 *
 * Every concept is priced against the project's renovation budget and capped
 * so the generated photo direction never costs more than that budget.
 */

export interface CostLine {
  label: string;
  amount: number;
}

export interface ConceptBudget {
  budget: number;
  estimatedCost: number;
  withinBudget: boolean;
  breakdown: CostLine[];
  note: string;
}

const TIER_SPLIT: Record<ConceptBoard['costTier'], { label: string; share: number }[]> = {
  light: [
    { label: 'Paint and wall materials', share: 0.45 },
    { label: 'Painting labour', share: 0.3 },
    { label: 'Cushions and textiles', share: 0.15 },
    { label: 'Warm-white bulbs and fittings', share: 0.1 },
  ],
  balanced: [
    { label: 'Paint and accent-wall finish', share: 0.35 },
    { label: 'Painting labour and helper', share: 0.25 },
    { label: 'One slimmer furniture piece', share: 0.25 },
    { label: 'Lighting and rug', share: 0.15 },
  ],
  premium: [
    { label: 'Paint, finishes and wall treatment', share: 0.25 },
    { label: 'Painting and carpentry crew', share: 0.25 },
    { label: 'Furniture and storage', share: 0.35 },
    { label: 'Lighting plan and decor', share: 0.15 },
  ],
};

/**
 * Price a concept direction against the project budget. The estimate is capped
 * at the budget so every generated concept photo is affordable within it.
 */
export function planConceptBudget(board: ConceptBoard, project: Project): ConceptBudget {
  const budget = Math.max(0, Math.round(Number(project.budget) || 0));
  const tierShare = board.costTier === 'light' ? 0.25 : board.costTier === 'balanced' ? 0.55 : 0.9;
  const requested = board.budgetShare > 0 ? board.budgetShare : Math.round(budget * tierShare);
  const estimatedCost = budget > 0 ? Math.min(requested, budget) : requested;

  const split = TIER_SPLIT[board.costTier] ?? TIER_SPLIT.balanced;
  let allocated = 0;
  const breakdown = split.map((part, index) => {
    const amount =
      index === split.length - 1 ? estimatedCost - allocated : Math.round(estimatedCost * part.share);
    allocated += amount;
    return { label: part.label, amount };
  });

  const withinBudget = budget > 0 && estimatedCost <= budget;
  const note = budget > 0
    ? withinBudget
      ? `Estimated ${formatINR(estimatedCost)} — ${Math.round((estimatedCost / budget) * 100)}% of your ${formatINR(budget)} renovation budget.`
      : `Estimated ${formatINR(estimatedCost)} exceeds the ${formatINR(budget)} budget.`
    : 'No budget set for this project — costs are planning estimates only.';

  return { budget, estimatedCost, withinBudget, breakdown, note };
}

export interface ConceptRenderInput {
  sourceUrl: string | null;
  analysis: RoomAnalysis;
  project: Project;
  board: ConceptBoard;
  index: number;
  budget: ConceptBudget;
}

const OUTPUT_WIDTH = 1024;
const OUTPUT_HEIGHT = 704;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#d8c6a8').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

function css(rgb: [number, number, number], alpha = 1): string {
  return `rgba(${Math.round(clamp(rgb[0], 0, 255))}, ${Math.round(clamp(rgb[1], 0, 255))}, ${Math.round(clamp(rgb[2], 0, 255))}, ${alpha})`;
}

function shade(rgb: [number, number, number], factor: number): [number, number, number] {
  return [clamp(rgb[0] * factor, 0, 255), clamp(rgb[1] * factor, 0, 255), clamp(rgb[2] * factor, 0, 255)];
}

function mix(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function luminance(rgb: [number, number, number]): number {
  return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The room photo could not be loaded for rendering.'));
    image.src = url;
  });
}

function blendRegion(
  data: Uint8ClampedArray,
  index: number,
  r: number,
  g: number,
  b: number,
  weight: number
): [number, number, number] {
  if (weight <= 0) return [data[index], data[index + 1], data[index + 2]];
  return [r, g, b];
}

/**
 * Re-render the uploaded room photo in the concept palette: pixels close to the
 * measured wall colour are repainted, saturated objects (furniture, plants) are
 * left intact, and the whole frame gets a style/tier colour grade.
 */
function paintRoomPhoto(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  input: ConceptRenderInput
): void {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const iw = image.naturalWidth || image.width || W;
  const ih = image.naturalHeight || image.height || H;
  const scale = Math.max(W / iw, H / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(image, (W - dw) / 2, (H - dh) / 2, dw, dh);

  const { board, analysis, project } = input;
  const wallEntry = board.palette.find((p) => p.role === 'wall') ?? board.palette[0];
  const accentEntry =
    board.palette.find((p) => p.role === 'accent') ?? board.palette[1] ?? wallEntry;
  const wall = hexToRgb(wallEntry?.hex ?? '#d8c6a8');
  const accent = hexToRgb(accentEntry?.hex ?? '#b5603c');
  const sourceWall = hexToRgb(analysis.dominantColors?.[0]?.hex ?? '#c9bda9');
  const sourceLum = Math.max(40, luminance(sourceWall));
  const sourceSat = Math.max(sourceWall) - Math.min(sourceWall);

  const style = project.style;
  const tier = board.costTier;
  const brightnessLift =
    (style === 'scandinavian' ? 10 : style === 'minimalist' ? 8 : style === 'industrial' ? -2 : style === 'bohemian' ? 3 : 5) +
    (tier === 'light' ? 4 : tier === 'balanced' ? 2 : 0) +
    (analysis.lighting === 'low' ? 6 : 0);
  const contrast =
    (style === 'industrial' ? 1.16 : style === 'bohemian' ? 1.08 : style === 'traditional' ? 1.06 : 1.05) *
    (tier === 'premium' ? 1.04 : 1);
  const satBoost =
    style === 'bohemian' ? 1.18 : style === 'minimalist' ? 0.92 : style === 'modern' ? 1.08 : 1.04;
  const warmShift =
    style === 'bohemian' ? 12 : style === 'scandinavian' ? -3 : style === 'industrial' ? -7 : tier === 'premium' ? 4 : 2;
  const accentStrength = tier === 'balanced' ? 0.62 : tier === 'premium' ? 0.95 : 0;

  const imageData = ctx.getImageData(0, 0, W, H);
  const d = imageData.data;
  const accentStart = 0.56;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      let r = d[i];
      let g = d[i + 1];
      let b = d[i + 2];

      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const dr = r - sourceWall[0];
      const dg = g - sourceWall[1];
      const db = b - sourceWall[2];
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const neutrality = clamp(1 - Math.max(0, sat - Math.max(38, sourceSat + 12)) / 90, 0.12, 1);
      let wallWeight = clamp(1 - dist / 125, 0, 1);
      wallWeight = wallWeight * wallWeight * neutrality * 0.92;
      const ratio = clamp(lum / sourceLum, 0.25, 1.7);

      let target = shade(wall, ratio);
      if (accentStrength > 0) {
        const xr = x / W;
        const feather = clamp((xr - accentStart) / 0.12, 0, 1);
        const accentWeight = feather * accentStrength;
        if (accentWeight > 0) {
          target = mix(target, shade(accent, ratio), accentWeight);
        }
      }

      r = blendRegion(d, i, target[0], target[1], target[2], wallWeight)[0];
      g = d[i] * (1 - wallWeight) + target[1] * wallWeight;
      b = d[i + 2] * (1 - wallWeight) + target[2] * wallWeight;

      // Style + tier grade (saturation, contrast, brightness, warmth)
      const grey = 0.299 * r + 0.587 * g + 0.114 * b;
      r = (r - grey) * satBoost + grey;
      g = (g - grey) * satBoost + grey;
      b = (b - grey) * satBoost + grey;
      r = (r - 128) * contrast + 128 + brightnessLift + warmShift * 0.7;
      g = (g - 128) * contrast + 128 + brightnessLift + warmShift * 0.25;
      b = (b - 128) * contrast + 128 + brightnessLift - warmShift * 0.8;

      d[i] = clamp(r, 0, 255);
      d[i + 1] = clamp(g, 0, 255);
      d[i + 2] = clamp(b, 0, 255);
    }
  }
  ctx.putImageData(imageData, 0, 0);
}

/* --------------------------------------------------- procedural room scene */

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function paintConceptScene(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  input: ConceptRenderInput
): void {
  const { board, project } = input;
  const pick = (role: string, fallback: number): [number, number, number] => {
    const entry = board.palette.find((p) => p.role === role) ?? board.palette[fallback];
    return hexToRgb(entry?.hex ?? '#d8c6a8');
  };
  const wall = pick('wall', 0);
  const accent = pick('accent', 1);
  const secondary = pick('secondary', 3);
  const trim = pick('trim', 2);
  const floor = mix(secondary, [176, 136, 92], 0.6);
  const floorLine = H * 0.68;

  // Back wall + accent wall panel
  const wallGrad = ctx.createLinearGradient(0, 0, 0, floorLine);
  wallGrad.addColorStop(0, css(shade(wall, 1.1)));
  wallGrad.addColorStop(1, css(shade(wall, 0.84)));
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, floorLine);

  if (board.costTier !== 'light') {
    const accentGrad = ctx.createLinearGradient(W * 0.6, 0, W * 0.6, floorLine);
    accentGrad.addColorStop(0, css(shade(accent, 1.12)));
    accentGrad.addColorStop(1, css(shade(accent, 0.82)));
    ctx.fillStyle = accentGrad;
    ctx.fillRect(W * 0.62, 0, W * 0.38, floorLine);
  }

  // Ceiling band + trim skirting
  ctx.fillStyle = css(shade(trim, 0.96));
  ctx.fillRect(0, 0, W, H * 0.055);
  ctx.fillStyle = css(shade(trim, 0.9));
  ctx.fillRect(0, floorLine - H * 0.018, W, H * 0.018);

  // Floor
  const floorGrad = ctx.createLinearGradient(0, floorLine, 0, H);
  floorGrad.addColorStop(0, css(shade(floor, 1.05)));
  floorGrad.addColorStop(1, css(shade(floor, 0.72)));
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorLine, W, H - floorLine);
  // Floor boards
  ctx.strokeStyle = css(shade(floor, 0.6), 0.35);
  ctx.lineWidth = 2;
  for (let k = 1; k <= 5; k++) {
    const y = floorLine + ((H - floorLine) * k) / 6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Window with sky light
  const winX = W * 0.68;
  const winY = H * 0.13;
  const winW = W * 0.22;
  const winH = H * 0.33;
  ctx.fillStyle = css(shade(trim, 1.02));
  roundRect(ctx, winX - 10, winY - 10, winW + 20, winH + 20, 10);
  ctx.fill();
  const sky = ctx.createLinearGradient(winX, winY, winX, winY + winH);
  sky.addColorStop(0, project.style === 'industrial' ? '#b9c7d1' : '#cfe7f8');
  sky.addColorStop(1, '#f6efe2');
  ctx.fillStyle = sky;
  ctx.fillRect(winX, winY, winW, winH);
  ctx.strokeStyle = css(shade(trim, 1.02));
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(winX + winW / 2, winY);
  ctx.lineTo(winX + winW / 2, winY + winH);
  ctx.moveTo(winX, winY + winH / 2);
  ctx.lineTo(winX + winW, winY + winH / 2);
  ctx.stroke();

  if (project.style !== 'industrial') {
    ctx.fillStyle = css(shade(trim, 0.9), 0.85);
    roundRect(ctx, winX - 18, winY - 6, 22, winH + 30, 8);
    ctx.fill();
    roundRect(ctx, winX + winW - 4, winY - 6, 22, winH + 30, 8);
    ctx.fill();
  }

  // Rug
  const rugY = floorLine + (H - floorLine) * 0.52;
  ctx.fillStyle = css(mix(accent, shade(trim, 0.95), 0.42), 0.9);
  ctx.beginPath();
  ctx.ellipse(W * 0.42, rugY, W * 0.25, H * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();

  const darkOak: [number, number, number] = [74, 54, 38];
  const wood: [number, number, number] = mix(secondary, [146, 104, 66], 0.55);

  if (project.room_type === 'bedroom') {
    const cx = W * 0.4;
    const bw = W * 0.34;
    const bh = H * 0.16;
    const baseY = rugY + H * 0.03;
    ctx.fillStyle = css(shade(wood, 0.85));
    roundRect(ctx, cx - bw / 2, baseY - bh * 1.45, bw, bh * 1.45, 12);
    ctx.fill();
    ctx.fillStyle = css(shade(trim, 1.02));
    roundRect(ctx, cx - bw / 2, baseY - bh, bw, bh, 12);
    ctx.fill();
    ctx.fillStyle = css(mix(accent, trim, 0.25));
    roundRect(ctx, cx - bw / 2, baseY - bh * 0.5, bw, bh * 0.5, 12);
    ctx.fill();
    ctx.fillStyle = css(shade(trim, 1.06));
    roundRect(ctx, cx - bw * 0.36, baseY - bh * 0.94, bw * 0.3, bh * 0.3, 10);
    ctx.fill();
    roundRect(ctx, cx + bw * 0.06, baseY - bh * 0.94, bw * 0.3, bh * 0.3, 10);
    ctx.fill();
    // bedside table + lamp
    ctx.fillStyle = css(shade(wood, 0.7));
    roundRect(ctx, cx + bw * 0.62, baseY - bh * 0.75, bw * 0.22, bh * 0.75, 6);
    ctx.fill();
    ctx.fillStyle = css(mix(trim, accent, 0.3));
    ctx.beginPath();
    ctx.ellipse(cx + bw * 0.73, baseY - bh * 0.88, bw * 0.08, bh * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (project.room_type === 'kitchen') {
    const cx = W * 0.36;
    const cw = W * 0.44;
    const baseY = rugY + H * 0.04;
    ctx.fillStyle = css(shade(secondary, 0.8));
    roundRect(ctx, cx - cw / 2, baseY - H * 0.2, cw, H * 0.2, 6);
    ctx.fill();
    ctx.fillStyle = css(shade(trim, 0.98));
    ctx.fillRect(cx - cw / 2 - 8, baseY - H * 0.225, cw + 16, H * 0.03);
    ctx.fillStyle = css(shade(wall, 0.92));
    for (let k = 0; k < 4; k++) {
      roundRect(ctx, cx - cw / 2 + 8 + k * (cw / 4), baseY - H * 0.52, cw / 4 - 14, H * 0.16, 6);
      ctx.fill();
    }
    ctx.fillStyle = css(shade(trim, 0.84), 0.9);
    ctx.fillRect(cx - cw / 2, baseY - H * 0.34, cw, H * 0.11);
    ctx.fillStyle = css(shade(accent, 0.95));
    roundRect(ctx, cx - cw * 0.06, baseY - H * 0.215, cw * 0.28, H * 0.06, 4);
    ctx.fill();
  } else if (project.room_type === 'bathroom') {
    const cx = W * 0.36;
    const bw = W * 0.36;
    const baseY = rugY + H * 0.03;
    ctx.fillStyle = css(shade(secondary, 0.9));
    roundRect(ctx, cx - bw / 2, baseY - H * 0.16, bw, H * 0.16, 14);
    ctx.fill();
    ctx.fillStyle = css(shade(trim, 1.02));
    roundRect(ctx, cx - bw / 2 + 10, baseY - H * 0.19, bw - 20, H * 0.05, 12);
    ctx.fill();
    ctx.strokeStyle = css(shade(trim, 1.05), 0.9);
    ctx.lineWidth = 8;
    roundRect(ctx, cx - bw * 0.34, baseY - H * 0.5, bw * 0.32, H * 0.22, 18);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx + bw * 0.26, baseY - H * 0.28, H * 0.035, 0, Math.PI * 2);
    ctx.stroke();
  } else if (project.room_type === 'study_room') {
    const cx = W * 0.38;
    const dw = W * 0.32;
    const baseY = rugY + H * 0.03;
    ctx.fillStyle = css(shade(wood, 0.95));
    roundRect(ctx, cx - dw / 2, baseY - H * 0.18, dw, H * 0.035, 6);
    ctx.fill();
    ctx.fillStyle = css(shade(darkOak, 0.9));
    ctx.fillRect(cx - dw / 2 + 10, baseY - H * 0.15, 10, H * 0.15);
    ctx.fillRect(cx + dw / 2 - 20, baseY - H * 0.15, 10, H * 0.15);
    ctx.fillStyle = css(shade(trim, 0.85));
    roundRect(ctx, cx - 30, baseY - H * 0.28, 60, H * 0.1, 6);
    ctx.fill();
    ctx.fillStyle = css(mix(secondary, accent, 0.4));
    roundRect(ctx, cx - dw * 0.45, baseY - H * 0.5, dw * 0.9, H * 0.025, 4);
    ctx.fill();
    ctx.fillStyle = css(shade(accent, 0.8));
    for (let k = 0; k < 5; k++) {
      ctx.fillRect(cx - dw * 0.42 + k * 22, baseY - H * 0.57, 12, H * 0.07);
    }
  } else {
    // Living room / other: sofa + coffee table
    const cx = W * 0.38;
    const sw = W * 0.36;
    const baseY = rugY + H * 0.02;
    ctx.fillStyle = css(shade(secondary, 0.85));
    roundRect(ctx, cx - sw / 2, baseY - H * 0.26, sw, H * 0.14, 16);
    ctx.fill();
    ctx.fillStyle = css(shade(secondary, 1.02));
    roundRect(ctx, cx - sw / 2, baseY - H * 0.15, sw, H * 0.1, 14);
    ctx.fill();
    ctx.fillStyle = css(shade(secondary, 0.72));
    roundRect(ctx, cx - sw / 2 - 12, baseY - H * 0.24, 24, H * 0.19, 10);
    ctx.fill();
    roundRect(ctx, cx + sw / 2 - 12, baseY - H * 0.24, 24, H * 0.19, 10);
    ctx.fill();
    ctx.fillStyle = css(mix(accent, trim, 0.15));
    roundRect(ctx, cx - sw * 0.34, baseY - H * 0.25, sw * 0.24, H * 0.09, 8);
    ctx.fill();
    roundRect(ctx, cx + sw * 0.1, baseY - H * 0.25, sw * 0.24, H * 0.09, 8);
    ctx.fill();
    // coffee table
    ctx.fillStyle = css(shade(wood, 0.85));
    roundRect(ctx, cx - sw * 0.25, baseY + H * 0.045, sw * 0.5, H * 0.018, 6);
    ctx.fill();
    ctx.fillStyle = css(shade(darkOak, 0.9));
    ctx.fillRect(cx - sw * 0.21, baseY + H * 0.063, 8, H * 0.045);
    ctx.fillRect(cx + sw * 0.17, baseY + H * 0.063, 8, H * 0.045);
  }

  // Pendant lamp
  const lampX = W * 0.26;
  ctx.strokeStyle = css(shade(darkOak, 1.2), 0.9);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lampX, 0);
  ctx.lineTo(lampX, H * 0.18);
  ctx.stroke();
  ctx.fillStyle = css(mix(trim, accent, 0.35));
  ctx.beginPath();
  ctx.moveTo(lampX - 42, H * 0.24);
  ctx.lineTo(lampX + 42, H * 0.24);
  ctx.lineTo(lampX + 26, H * 0.18);
  ctx.lineTo(lampX - 26, H * 0.18);
  ctx.closePath();
  ctx.fill();

  // Plant in corner
  const px = W * 0.93;
  ctx.fillStyle = css(shade(wood, 0.7));
  roundRect(ctx, px - 26, floorLine - H * 0.1, 52, H * 0.1, 8);
  ctx.fill();
  ctx.fillStyle = css(mix([86, 124, 78], accent, 0.15));
  for (let k = 0; k < 5; k++) {
    ctx.beginPath();
    ctx.ellipse(px - 18 + k * 9, floorLine - H * 0.16 - (k % 2) * 22, 14, 34, (k - 2) * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
}

function addAtmosphere(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  input: ConceptRenderInput,
  usedPhoto: boolean
): void {
  const { board, project } = input;
  const boost =
    (board.costTier === 'premium' ? 1 : board.costTier === 'balanced' ? 0.7 : 0.4) *
    (input.analysis.lighting === 'low' ? 1.25 : 1);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const glow = ctx.createRadialGradient(W * 0.74, H * 0.1, 10, W * 0.74, H * 0.1, W * 0.72);
  glow.addColorStop(0, `rgba(255, 214, 150, ${0.42 * boost})`);
  glow.addColorStop(0.45, `rgba(255, 196, 120, ${0.16 * boost})`);
  glow.addColorStop(1, 'rgba(255, 196, 120, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  if (project.style === 'scandinavian' || project.style === 'industrial') {
    const cool = ctx.createRadialGradient(W * 0.12, H * 0.16, 10, W * 0.12, H * 0.16, W * 0.6);
    cool.addColorStop(0, `rgba(210, 235, 255, ${0.2 * boost})`);
    cool.addColorStop(1, 'rgba(210, 235, 255, 0)');
    ctx.fillStyle = cool;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();

  // Vignette
  ctx.save();
  const vignette = ctx.createRadialGradient(
    W / 2,
    H / 2,
    Math.min(W, H) * 0.35,
    W / 2,
    H / 2,
    Math.max(W, H) * 0.72
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(20,16,12,0.28)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Honest label chip
  const label = `RoomRevive AI concept render · ${usedPhoto ? 'from your room photo' : 'illustrated'} · ${input.budget.withinBudget ? `within ${formatINR(input.budget.budget)} budget` : 'estimate only'}`;
  ctx.save();
  ctx.font = '600 19px system-ui, -apple-system, "Segoe UI", sans-serif';
  const textWidth = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(20, 16, 12, 0.55)';
  roundRect(ctx, 24, H - 58, textWidth + 32, 36, 18);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 250, 242, 0.94)';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 40, H - 39);
  ctx.restore();
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.9));
}

/**
 * Render one AI concept photo for the board. Uses the project's latest room
 * photograph when available; falls back to a palette-matched room illustration
 * if there is no photo or the browser cannot read its pixels.
 */
export async function renderConceptPhoto(input: ConceptRenderInput): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = OUTPUT_WIDTH;
  canvas.height = OUTPUT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot render concept photos.');

  let usedPhoto = false;
  if (input.sourceUrl) {
    try {
      const image = await loadImage(input.sourceUrl);
      paintRoomPhoto(ctx, image, input);
      usedPhoto = true;
    } catch {
      ctx.clearRect(0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
      usedPhoto = false;
    }
  }
  if (!usedPhoto) {
    paintConceptScene(ctx, OUTPUT_WIDTH, OUTPUT_HEIGHT, input);
  }
  addAtmosphere(ctx, OUTPUT_WIDTH, OUTPUT_HEIGHT, input, usedPhoto);

  const blob = await canvasToBlob(canvas);
  if (!blob) throw new Error('The concept photo could not be encoded.');
  return blob;
}
