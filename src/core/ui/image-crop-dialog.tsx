'use client';

import { Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from './button';
import { Modal } from './modal';

const CANVAS_SIZE = 280;
const MIN_SCALE = 1;
const MAX_SCALE = 3;
const SCALE_STEP = 0.1;

function drawCrop(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  s: number,
  off: { x: number; y: number },
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

  const aspect = img.width / img.height;
  let drawW: number;
  let drawH: number;
  if (aspect > 1) {
    drawH = CANVAS_SIZE * s;
    drawW = drawH * aspect;
  } else {
    drawW = CANVAS_SIZE * s;
    drawH = drawW / aspect;
  }
  const drawX = (CANVAS_SIZE - drawW) / 2 + off.x;
  const drawY = (CANVAS_SIZE - drawH) / 2 + off.y;

  ctx.save();
  ctx.beginPath();
  ctx.arc(CANVAS_SIZE / 2, CANVAS_SIZE / 2, CANVAS_SIZE / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(CANVAS_SIZE / 2, CANVAS_SIZE / 2, CANVAS_SIZE / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.beginPath();
  ctx.arc(CANVAS_SIZE / 2, CANVAS_SIZE / 2, CANVAS_SIZE / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export interface ImageCropDialogProps {
  open: boolean;
  file: File | null;
  onCrop: (blob: Blob) => void;
  onCancel: () => void;
  pending?: boolean;
}

export function ImageCropDialog({ open, file, onCrop, onCancel, pending }: ImageCropDialogProps) {
  const t = useTranslations('profile');

  if (!file) {
    return (
      <Modal open={false} onClose={onCancel} title={t('cropTitle')}>
        <div />
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onCancel} title={t('cropTitle')}>
      <CropCanvas file={file} onCrop={onCrop} pending={pending} onCancel={onCancel} />
    </Modal>
  );
}

function CropCanvas({
  file,
  onCrop,
  onCancel,
  pending,
}: {
  file: File;
  onCrop: (blob: Blob) => void;
  onCancel: () => void;
  pending?: boolean;
}) {
  const t = useTranslations('profile');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragging = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      const canvas = canvasRef.current;
      if (canvas) drawCrop(canvas, img, 1, { x: 0, y: 0 });
    };
    img.src = URL.createObjectURL(file);
    return () => URL.revokeObjectURL(img.src);
  }, [file]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas && imageRef.current) drawCrop(canvas, imageRef.current, scale, offset);
  }, [scale, offset]);

  const handleScale = (delta: number) => {
    setScale((s) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s + delta)));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    dragging.current = true;
    lastPos.current = { x: e.clientX, y: e.clientY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const dx = e.clientX - lastPos.current.x;
    const dy = e.clientY - lastPos.current.y;
    lastPos.current = { x: e.clientX, y: e.clientY };
    setOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
  };

  const handlePointerUp = () => {
    dragging.current = false;
  };

  const handleCrop = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(
      (blob) => {
        if (blob) onCrop(blob);
      },
      'image/webp',
      0.85,
    );
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="relative cursor-grab overflow-hidden rounded-full active:cursor-grabbing"
        style={{ width: CANVAS_SIZE, height: CANVAS_SIZE }}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="touch-none"
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => handleScale(-SCALE_STEP)}
          disabled={scale <= MIN_SCALE}
          className="rounded-full p-1.5 text-fg-muted hover:bg-surface-muted disabled:opacity-30"
          aria-label={t('zoomOut')}
        >
          <Minus className="size-4" />
        </button>
        <input
          type="range"
          min={MIN_SCALE}
          max={MAX_SCALE}
          step={SCALE_STEP}
          value={scale}
          onChange={(e) => setScale(Number(e.target.value))}
          className="w-40 accent-[var(--primary)]"
        />
        <button
          type="button"
          onClick={() => handleScale(SCALE_STEP)}
          disabled={scale >= MAX_SCALE}
          className="rounded-full p-1.5 text-fg-muted hover:bg-surface-muted disabled:opacity-30"
          aria-label={t('zoomIn')}
        >
          <Plus className="size-4" />
        </button>
      </div>

      <div className="flex w-full gap-3">
        <Button variant="ghost" onClick={onCancel} disabled={pending} className="flex-1">
          {t('cancel')}
        </Button>
        <Button onClick={handleCrop} disabled={pending} className="flex-1">
          {pending ? t('uploading') : t('save')}
        </Button>
      </div>
    </div>
  );
}
