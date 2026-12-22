import type { Review } from '../types';
import { drawQrToCanvas } from './qrCode.ts';

const WIDTH = 720;
const FONT_STACK = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif';

export function reviewShareUrl(reviewId: string, origin = window.location.origin): string {
  return `${origin}/reviews/${encodeURIComponent(reviewId)}`;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = [];
  const paragraphs = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  for (const paragraph of paragraphs) {
    if (lines.length >= maxLines) break;
    const chars = [...paragraph];
    if (chars.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const ch of chars) {
      const next = current + ch;
      if (ctx.measureText(next).width > maxWidth && current) {
        lines.push(current);
        current = ch;
        if (lines.length >= maxLines) break;
      } else {
        current = next;
      }
    }
    if (lines.length < maxLines && current) lines.push(current);
  }
  if (lines.length > maxLines) lines.length = maxLines;
  if (lines.length === maxLines) {
    const lastIndex = lines.length - 1;
    const original = paragraphs.join(' ');
    if (lines.join('').length < original.replace(/\s+/g, '').length) {
      let last = lines[lastIndex];
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
      lines[lastIndex] = `${last}…`;
    }
  }
  return lines.length ? lines : ['（无评价文字）'];
}

function loadImage(src: string | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise(resolve => {
    const image = new Image();
    let settled = false;
    const finish = (value: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(null), 3000);
    image.crossOrigin = 'anonymous';
    image.onload = () => finish(image);
    image.onerror = () => finish(null);
    image.src = src;
  });
}

function drawPhoto(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number) {
  if (!image.width || !image.height) return;
  const scale = Math.max(w / image.width, h / image.height);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (image.width - sw) / 2;
  const sy = (image.height - sh) / 2;
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 18);
  ctx.clip();
  ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

function drawShareCard(review: Review, photo: HTMLImageElement | null): HTMLCanvasElement {
  const measure = document.createElement('canvas').getContext('2d');
  const content = `“${String(review.content || '').trim()}”`;
  const contentFont = `italic 17px ${FONT_STACK}`;
  let lines: string[] = [];
  if (measure) {
    measure.font = contentFont;
    lines = wrapLines(measure, content, 552, 6);
  } else {
    lines = [content.slice(0, 120)];
  }

  const boxY = photo ? 524 : 264;
  const boxH = lines.length * 28 + 36;
  const reviewerY = boxY + boxH + 48;
  const qrSize = 112;
  const qrX = WIDTH - 60 - qrSize;
  const qrY = reviewerY - 34;
  const footerLineY = Math.max(reviewerY + 48, qrY + qrSize + 18);
  const footerTextY = footerLineY + 28;
  const height = Math.max(680, footerTextY + 34);

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器不支持 Canvas');

  // 渐变底色 + 白色卡片
  const gradient = ctx.createLinearGradient(0, 0, WIDTH, height);
  gradient.addColorStop(0, '#f59e0b');
  gradient.addColorStop(0.5, '#f97316');
  gradient.addColorStop(1, '#f43f5e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.fillStyle = '#ffffff';
  roundRectPath(ctx, 24, 24, WIDTH - 48, height - 48, 28);
  ctx.fill();

  // 品牌头部
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 28px ${FONT_STACK}`;
  ctx.fillText('吃啥', 60, 80);
  const brandWidth = ctx.measureText('吃啥').width;
  ctx.fillStyle = '#ea580c';
  ctx.font = `800 22px ${FONT_STACK}`;
  ctx.fillText('ChiSha', 60 + brandWidth + 10, 79);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `13px ${FONT_STACK}`;
  ctx.fillText('校园食堂与美食评价社区', 60, 104);

  const pill = '同学用餐分享';
  ctx.font = `700 13px ${FONT_STACK}`;
  const pillW = ctx.measureText(pill).width + 28;
  const pillX = WIDTH - 60 - pillW;
  ctx.fillStyle = '#ffedd5';
  roundRectPath(ctx, pillX, 62, pillW, 28, 14);
  ctx.fill();
  ctx.fillStyle = '#9a3412';
  ctx.fillText(pill, pillX + 14, 81);

  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(60, 126);
  ctx.lineTo(WIDTH - 60, 126);
  ctx.stroke();

  // 档口 / 菜品 / 评分
  ctx.fillStyle = '#ea580c';
  ctx.font = `600 18px ${FONT_STACK}`;
  ctx.fillText(String(review.stallName || '奉贤校区'), 60, 164);
  if (review.dishName) {
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 28px ${FONT_STACK}`;
    ctx.fillText(String(review.dishName), 60, 202);
  }
  const rounded = Math.max(0, Math.min(5, Math.round(Number(review.rating) || 0)));
  ctx.font = `20px ${FONT_STACK}`;
  ctx.fillStyle = '#f59e0b';
  ctx.fillText('★'.repeat(rounded), 60, 240);
  if (rounded < 5) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('★'.repeat(5 - rounded), 60 + ctx.measureText('★'.repeat(rounded)).width + (rounded ? 2 : 0), 240);
  }
  ctx.fillStyle = '#334155';
  ctx.font = `700 16px ${FONT_STACK}`;
  ctx.fillText(`${(Number(review.rating) || 0).toFixed(1)} 分`, 60 + 112, 239);

  // 实拍图（存在且加载成功时）
  if (photo) drawPhoto(ctx, photo, 60, 264, 600, 240);

  // 评价文字
  ctx.fillStyle = '#f8fafc';
  roundRectPath(ctx, 60, boxY, 600, boxH, 18);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  roundRectPath(ctx, 60, boxY, 600, boxH, 18);
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.font = contentFont;
  lines.forEach((line, index) => {
    ctx.fillText(line, 84, boxY + 42 + index * 28);
  });

  // 评价者
  const name = String(review.userName || '同学');
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(82, reviewerY, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b45309';
  ctx.font = `700 18px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText(name.slice(0, 1), 82, reviewerY + 6);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1e293b';
  ctx.font = `700 16px ${FONT_STACK}`;
  ctx.fillText(name, 116, reviewerY - 2);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `12px ${FONT_STACK}`;
  ctx.fillText(String(review.userDepartment || '学生认证'), 116, reviewerY + 18);

  // 分享二维码：使用真实评价详情链接，写入下载卡片
  ctx.fillStyle = '#ffffff';
  roundRectPath(ctx, qrX - 6, qrY - 6, qrSize + 12, qrSize + 12, 12);
  ctx.fill();
  drawQrToCanvas(ctx, reviewShareUrl(review.id), qrX, qrY, qrSize, {
    foreground: '#0f172a',
    background: '#ffffff',
    quietZone: 2,
  });

  // 页脚
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(60, footerLineY);
  ctx.lineTo(WIDTH - 60, footerLineY);
  ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.font = `12px ${FONT_STACK}`;
  ctx.fillText('吃啥 · 上海师范大学奉贤校区', 60, footerTextY);
  ctx.textAlign = 'right';
  ctx.fillText('扫码查看同学评价', WIDTH - 60, footerTextY);
  ctx.textAlign = 'left';

  return canvas;
}

async function encodePng(review: Review, photo: HTMLImageElement | null): Promise<Blob> {
  const canvas = drawShareCard(review, photo);
  return new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('图片生成失败'));
      }, 'image/png');
    } catch (error) {
      reject(error instanceof Error ? error : new Error('图片生成失败'));
    }
  });
}

export async function createShareCardBlob(review: Review): Promise<Blob> {
  const photo = await loadImage(review.photos?.[0]);
  try {
    return await encodePng(review, photo);
  } catch {
    // 跨域图片可能污染画布，去掉实拍图后重试一次
    if (photo) return encodePng(review, null);
    throw new Error('当前浏览器无法生成分享卡片图片');
  }
}

export function shareCardFilename(review: Pick<Review, 'id' | 'stallName'>): string {
  const id = String(review.id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60) || 'review';
  const stall = String(review.stallName || '')
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24) || '吃啥';
  return `吃啥-${stall}-${id}.png`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
