import { formatShortVND, type DreamGoal } from '../types/finance';

export interface PostcardMeta {
  familyName: string;
  periodLabel: string;
  seasonBadge: string;
  cumulativeSavings: number;
  dreamGoal: DreamGoal;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Composes a crisp 1080x1350 Polaroid family postcard from a live WebGL snapshot.
 * Never includes private Income figures so it is 100% safe to share in family Zalo groups!
 */
export async function composePolaroidPostcard(
  webglDataUrl: string,
  meta: PostcardMeta
): Promise<{ dataUrl: string; blob: Blob | null }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = webglDataUrl;
  });

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Soft pastel backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#e0f2fe');
  bg.addColorStop(0.55, '#f0fdf4');
  bg.addColorStop(1, '#fef3c7');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Polaroid white card with soft drop shadow
  const cardX = 56;
  const cardY = 56;
  const cardW = W - 112;
  const cardH = H - 112;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 40);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  // 3D Island Photo Window (center-cropped cover fit)
  const photoX = cardX + 36;
  const photoY = cardY + 36;
  const photoW = cardW - 72;
  const photoH = 880;

  ctx.save();
  drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 28);
  ctx.clip();

  const imgRatio = img.width / img.height;
  const boxRatio = photoW / photoH;
  let drawW = photoW;
  let drawH = photoH;
  let offsetX = photoX;
  let offsetY = photoY;

  if (imgRatio > boxRatio) {
    drawH = photoH;
    drawW = photoH * imgRatio;
    offsetX = photoX - (drawW - photoW) / 2;
  } else {
    drawW = photoW;
    drawH = photoW / imgRatio;
    offsetY = photoY - (drawH - photoH) / 2;
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();

  // Caption Block
  const textX = photoX + 8;
  const baseTextY = photoY + photoH + 74;

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 44px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`🏡 ${meta.familyName}`, textX, baseTextY);

  ctx.fillStyle = '#64748b';
  ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`${meta.seasonBadge}  •  ${meta.periodLabel}`, textX, baseTextY + 48);

  // Two clean stat badges (Savings & Dream Goal — never prints Income!)
  const goalPct = Math.min(
    100,
    Math.round((meta.cumulativeSavings / Math.max(1, meta.dreamGoal.target)) * 100)
  );

  const pillY = baseTextY + 86;
  drawRoundedRect(ctx, textX, pillY, 420, 74, 22);
  ctx.fillStyle = '#ecfdf5';
  ctx.fill();
  ctx.fillStyle = '#047857';
  ctx.font = '800 30px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`🐷 Bỏ heo: ${formatShortVND(meta.cumulativeSavings)}`, textX + 24, pillY + 47);

  drawRoundedRect(ctx, textX + 440, pillY, 440, 74, 22);
  ctx.fillStyle = '#fffbeb';
  ctx.fill();
  ctx.fillStyle = '#b45309';
  ctx.font = '800 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const shortGoal =
    meta.dreamGoal.title.length > 18
      ? `${meta.dreamGoal.title.slice(0, 17)}…`
      : meta.dreamGoal.title;
  ctx.fillText(`🌱 ${shortGoal}: ${goalPct}%`, textX + 462, pillY + 47);

  // Subtle footer watermark
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Đảo Chi Tiêu Gia Đình 3D  •  Ghi sổ vui mỗi ngày', textX, cardY + cardH - 34);

  const dataUrl = canvas.toDataURL('image/png', 0.92);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png', 0.92));
  return { dataUrl, blob };
}
