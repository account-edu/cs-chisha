import qrcode from 'qrcode-generator';

export interface QrDrawOptions {
  foreground?: string;
  background?: string;
  quietZone?: number;
}

function buildQr(value: string) {
  const qr = qrcode(0, 'M');
  qr.addData(value);
  qr.make();
  return qr;
}

export function createQrMatrix(value: string): boolean[][] {
  const qr = buildQr(value);
  const count = qr.getModuleCount();
  return Array.from({ length: count }, (_, row) =>
    Array.from({ length: count }, (_, col) => qr.isDark(row, col)),
  );
}

/** 生成可直接放进 <img> 的二维码 data URL；使用整数像素格子保持清晰。 */
export function qrDataUrl(value: string, cellSize = 3, margin = 2): string {
  return buildQr(value).createDataURL(cellSize, margin);
}

/**
 * 把二维码画进已有 Canvas 上下文。返回实际绘制的正方形边长，
 * 调用方可以据此在预留区域内居中。
 */
export function drawQrToCanvas(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  maxSize: number,
  options: QrDrawOptions = {},
): number {
  const matrix = createQrMatrix(value);
  const quietZone = options.quietZone ?? 2;
  const totalCells = matrix.length + quietZone * 2;
  const cellSize = Math.max(1, Math.floor(maxSize / totalCells));
  const size = cellSize * totalCells;
  const offset = Math.floor((maxSize - size) / 2);
  const left = x + offset;
  const top = y + offset;

  ctx.fillStyle = options.background ?? '#ffffff';
  ctx.fillRect(left, top, size, size);
  ctx.fillStyle = options.foreground ?? '#0f172a';
  matrix.forEach((row, rowIndex) => {
    row.forEach((dark, colIndex) => {
      if (!dark) return;
      ctx.fillRect(
        left + (colIndex + quietZone) * cellSize,
        top + (rowIndex + quietZone) * cellSize,
        cellSize,
        cellSize,
      );
    });
  });
  return size;
}
