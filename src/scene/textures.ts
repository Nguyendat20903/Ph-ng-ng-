import * as THREE from 'three';

export interface ProceduralTextureSet {
  greigeTileColor: THREE.CanvasTexture;
  greigeTileBump: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  aluPanelColor: THREE.CanvasTexture;
  aluPanelBump: THREE.CanvasTexture;
  acousticFeltBump: THREE.CanvasTexture;
  rugColor: THREE.CanvasTexture;
  rugBump: THREE.CanvasTexture;
  woodMelamineColor: THREE.CanvasTexture;
  oakDoorColor: THREE.CanvasTexture;
  linenColor: THREE.CanvasTexture;
  monitorMainColor: THREE.CanvasTexture;
  monitorLeftColor: THREE.CanvasTexture;
  monitorRightColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Large-format matte Greige porcelain floor tiles (gạch greige khổ lớn 60x60cm)
 * with subtle natural warm stone/greige mottling and crisp recessed grout joints.
 */
function createGreigeTileTextures(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const rand = seededRand(8821);
  const grid = 2; // 2x2 tiles per texture tile -> repeated to match 60x60cm tiles across 3.2x4.2m
  const cell = size / grid;

  // Base grout color (warm muted grey-taupe)
  cCtx.fillStyle = '#918a80';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#404040';
  bCtx.fillRect(0, 0, size, size);

  const grout = 3;
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const x0 = gx * cell + grout;
      const y0 = gy * cell + grout;
      const w = cell - grout * 2;
      const h = cell - grout * 2;

      // Subtle per-tile greige tonal shift
      const delta = (rand() - 0.5) * 10;
      const r = Math.round(189 + delta);
      const g = Math.round(183 + delta * 0.96);
      const b = Math.round(173 + delta * 0.92);

      cCtx.fillStyle = `rgb(${r},${g},${b})`;
      cCtx.fillRect(x0, y0, w, h);

      // Soft natural porcelain stone clouds & micro-mineral speckles clipped inside each tile
      cCtx.save();
      cCtx.beginPath();
      cCtx.rect(x0, y0, w, h);
      cCtx.clip();

      for (let k = 0; k < 22; k++) {
        const cx = x0 + rand() * w;
        const cy = y0 + rand() * h;
        const rad = 24 + rand() * 68;
        const light = rand() > 0.45;
        const grad = cCtx.createRadialGradient(cx, cy, 2, cx, cy, rad);
        grad.addColorStop(
          0,
          light ? 'rgba(218, 212, 202, 0.14)' : 'rgba(138, 132, 122, 0.13)'
        );
        grad.addColorStop(1, 'rgba(185, 179, 169, 0)');
        cCtx.fillStyle = grad;
        cCtx.fillRect(x0, y0, w, h);
      }

      // Delicate stone veining
      for (let v = 0; v < 4; v++) {
        cCtx.strokeStyle =
          v % 2 === 0 ? 'rgba(225, 220, 212, 0.18)' : 'rgba(132, 126, 118, 0.12)';
        cCtx.lineWidth = 1.1 + rand() * 1.6;
        cCtx.beginPath();
        const sy = y0 + rand() * h;
        cCtx.moveTo(x0, sy);
        cCtx.bezierCurveTo(
          x0 + w * 0.35,
          sy + (rand() - 0.5) * 44,
          x0 + w * 0.65,
          sy + (rand() - 0.5) * 44,
          x0 + w,
          sy + (rand() - 0.5) * 28
        );
        cCtx.stroke();
      }
      cCtx.restore();

      // Bump map: crisp raised smooth tile face with subtle beveled edge
      bCtx.fillStyle = '#dcdcdc';
      bCtx.fillRect(x0, y0, w, h);
      bCtx.strokeStyle = '#9a9a9a';
      bCtx.lineWidth = 2;
      bCtx.strokeRect(x0 + 1, y0 + 1, w - 2, h - 2);
    }
  }

  const color = new THREE.CanvasTexture(colorCanvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;
  // 3.2m / 1.2m = 2.667, 4.2m / 1.2m = 3.5 -> realistic ~60x60cm tiles!
  color.repeat.set(2.67, 3.5);
  color.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2.67, 3.5);
  bump.anisotropy = maxAniso;

  return { color, bump };
}

/**
 * Brushed Aluminum Composite Panel (Tấm Alu xước ánh kim cao cấp)
 * Subtle champagne-titanium brushed hairline finish with micro directional grain.
 */
function createAluPanelTextures(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const rand = seededRand(5150);

  // Subtle satin warm titanium-silver Alu metallic sheen
  const baseGrad = cCtx.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, '#c8c6c2');
  baseGrad.addColorStop(0.5, '#d7d5d0');
  baseGrad.addColorStop(1, '#bebcb7');
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Fine vertical brushed aluminum micro-streaks
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const alpha = 0.03 + rand() * 0.08;
    const bright = rand() > 0.48;
    cCtx.strokeStyle = bright
      ? `rgba(252, 250, 246, ${alpha})`
      : `rgba(92, 94, 98, ${alpha})`;
    cCtx.lineWidth = 0.6 + rand() * 1.1;
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.lineTo(x + (rand() - 0.5) * 1.5, size);
    cCtx.stroke();

    const bv = bright ? 148 : 110;
    bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.lineWidth = 0.8;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, size);
    bCtx.stroke();
  }

  const color = new THREE.CanvasTexture(colorCanvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(2, 3);
  color.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 3);
  bump.anisotropy = maxAniso;

  return { color, bump };
}

function createPlasterBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const rand = seededRand(991);

  for (let i = 0; i < size * size; i++) {
    const v = Math.round(125 + (rand() - 0.5) * 20);
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = maxAniso;
  return tex;
}

function createAcousticFeltBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const rand = seededRand(3344);

  for (let i = 0; i < size * size; i++) {
    const v = Math.round(120 + (rand() - 0.5) * 62);
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAniso;
  return tex;
}

function createWoodGrainTexture(
  baseHex: string,
  grainRgba: string,
  seed: number,
  maxAniso: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    ctx.strokeStyle = grainRgba;
    ctx.lineWidth = 0.8 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + (rand() - 0.5) * 10,
      size * 0.33,
      x + (rand() - 0.5) * 10,
      size * 0.66,
      x + (rand() - 0.5) * 6,
      size
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createLinenTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(712);

  ctx.fillStyle = '#e5e0d8';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = `rgba(160, 152, 142, ${0.07 + rand() * 0.08})`;
    ctx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 3) {
    ctx.fillStyle = `rgba(255, 252, 246, ${0.08 + rand() * 0.08})`;
    ctx.fillRect(x, 0, 1, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Pro-gamer multi-monitor textures:
 * - 'main': Cyberpunk synthwave neon horizon & gaming HUD radar
 * - 'left': Streaming / Discord / Telemetry bars
 * - 'right': DAW Audio / Synth Waveform & Game Library tiles
 */
function createGamingMonitorTexture(
  variant: 'main' | 'left' | 'right',
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d')!;

  if (variant === 'main') {
    // Deep cyber-violet -> electric cyan twilight horizon
    const grad = ctx.createLinearGradient(0, 0, 512, 288);
    grad.addColorStop(0, '#090d24');
    grad.addColorStop(0.5, '#1d1145');
    grad.addColorStop(1, '#082c4c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 288);

    // Glowing neon synth sun
    const sunGrad = ctx.createRadialGradient(256, 138, 12, 256, 138, 95);
    sunGrad.addColorStop(0, '#f43f5e');
    sunGrad.addColorStop(0.5, '#c026d3');
    sunGrad.addColorStop(1, 'rgba(192, 38, 211, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(256, 138, 95, 0, Math.PI * 2);
    ctx.fill();

    // Retro cyber perspective grid on bottom half
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.lineWidth = 1.4;
    for (let y = 172; y <= 280; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(256 + i * 24, 172);
      ctx.lineTo(256 + i * 95, 288);
      ctx.stroke();
    }

    // Crisp jagged cyber mountains
    ctx.fillStyle = '#0c0a1f';
    ctx.beginPath();
    ctx.moveTo(0, 175);
    ctx.lineTo(75, 118);
    ctx.lineTo(148, 152);
    ctx.lineTo(230, 108);
    ctx.lineTo(315, 154);
    ctx.lineTo(418, 114);
    ctx.lineTo(512, 165);
    ctx.lineTo(512, 180);
    ctx.lineTo(0, 180);
    ctx.closePath();
    ctx.fill();

    // Gaming crosshair & minimal HUD brackets
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 96, 44);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(28, 32, 74, 8);
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(28, 46, 52, 8);
  } else if (variant === 'left') {
    // Dark tactical chat / voice comms / GPU monitor layout
    ctx.fillStyle = '#0c101a';
    ctx.fillRect(0, 0, 512, 288);

    // Sidebar
    ctx.fillStyle = '#151b2b';
    ctx.fillRect(0, 0, 115, 288);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i === 1 ? '#22d3ee' : '#334155';
      ctx.fillRect(16, 22 + i * 38, 82, 16);
    }

    // Performance graphs (cyan & magenta waveforms)
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 135; x < 490; x += 18) {
      const y = 95 + Math.sin(x * 0.04) * 28;
      if (x === 135) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#d946ef';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 135; x < 490; x += 18) {
      const y = 195 + Math.cos(x * 0.055) * 26;
      if (x === 135) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else {
    // Music DAW / Audio Mixer tracks matching the instrument corner!
    ctx.fillStyle = '#0f121d';
    ctx.fillRect(0, 0, 512, 288);

    const trackCols = ['#22d3ee', '#a855f7', '#f59e0b', '#10b981', '#ec4899'];
    trackCols.forEach((col, idx) => {
      const ty = 22 + idx * 48;
      ctx.fillStyle = '#181e30';
      ctx.fillRect(18, ty, 476, 36);
      ctx.fillStyle = col;
      ctx.fillRect(18, ty, 12, 36);
      // Audio clip waveform bars
      for (let b = 0; b < 32; b++) {
        const bh = 6 + ((b * 13 + idx * 7) % 22);
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.78;
        ctx.fillRect(44 + b * 13, ty + 18 - bh / 2, 8, bh);
      }
      ctx.globalAlpha = 1;
    });
  }

  // Translucent dark taskbar
  ctx.fillStyle = 'rgba(7, 10, 18, 0.9)';
  ctx.fillRect(0, 268, 512, 20);
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(228, 273, 10, 10);
  ctx.fillStyle = '#d946ef';
  ctx.fillRect(246, 273, 10, 10);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(264, 273, 10, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(18, 15, 12, 0.40)');
  grad.addColorStop(0.65, 'rgba(18, 15, 12, 0.15)');
  grad.addColorStop(1, 'rgba(18, 15, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Woven architectural low-pile bouclé/wool area rug (Thảm trải sàn khu vực bàn PC)
 * Warm taupe-greige woven texture with dark charcoal geometric architectural border.
 */
function createRugTextures(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const rand = seededRand(7421);

  // Warm stone-greige woven base
  cCtx.fillStyle = '#9b958c';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle multi-tone woven horizontal/vertical yarn threads
  for (let y = 0; y < size; y += 3) {
    const shade = Math.round(142 + (rand() - 0.5) * 28);
    cCtx.fillStyle = `rgb(${shade + 6},${shade + 2},${shade - 5})`;
    cCtx.fillRect(0, y, size, 2);

    const bv = Math.round(115 + (rand() - 0.5) * 56);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    cCtx.fillStyle = `rgba(235, 228, 218, ${0.06 + rand() * 0.08})`;
    cCtx.fillRect(x, 0, 2, size);
  }

  // Refined dark-charcoal & warm-ivory double inset architectural border frame
  cCtx.strokeStyle = 'rgba(42, 44, 49, 0.72)';
  cCtx.lineWidth = 14;
  cCtx.strokeRect(26, 26, size - 52, size - 52);

  cCtx.strokeStyle = 'rgba(236, 230, 220, 0.65)';
  cCtx.lineWidth = 4;
  cCtx.strokeRect(42, 42, size - 84, size - 84);

  // Subtle modern asymmetric minimalist line-art motif across center
  cCtx.strokeStyle = 'rgba(54, 52, 48, 0.25)';
  cCtx.lineWidth = 3;
  cCtx.beginPath();
  cCtx.moveTo(42, 165);
  cCtx.lineTo(size - 42, 165);
  cCtx.moveTo(185, 42);
  cCtx.lineTo(185, size - 42);
  cCtx.stroke();

  const color = new THREE.CanvasTexture(colorCanvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.anisotropy = maxAniso;

  return { color, bump };
}

export function createDimensionTagTexture(text: string, accent = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = accent ? 'rgba(176, 134, 78, 0.94)' : 'rgba(24, 23, 21, 0.90)';
  ctx.beginPath();
  ctx.roundRect(10, 10, 236, 52, 10);
  ctx.fill();

  ctx.strokeStyle = accent ? 'rgba(255, 241, 218, 0.85)' : 'rgba(245, 242, 236, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 37);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralTextures(maxAniso: number): ProceduralTextureSet {
  const greigeTile = createGreigeTileTextures(maxAniso);
  const plasterBump = createPlasterBumpTexture(maxAniso);
  const aluPanel = createAluPanelTextures(maxAniso);
  const acousticFeltBump = createAcousticFeltBumpTexture(maxAniso);
  const rug = createRugTextures(maxAniso);
  const woodMelamineColor = createWoodGrainTexture(
    '#c9b398',
    'rgba(115, 92, 68, 0.20)',
    1024,
    maxAniso
  );
  const oakDoorColor = createWoodGrainTexture(
    '#7c6855',
    'rgba(48, 36, 26, 0.28)',
    2048,
    maxAniso
  );
  const linenColor = createLinenTexture(maxAniso);
  const monitorMainColor = createGamingMonitorTexture('main', maxAniso);
  const monitorLeftColor = createGamingMonitorTexture('left', maxAniso);
  const monitorRightColor = createGamingMonitorTexture('right', maxAniso);
  const contactShadow = createContactShadowTexture();

  return {
    greigeTileColor: greigeTile.color,
    greigeTileBump: greigeTile.bump,
    plasterBump,
    aluPanelColor: aluPanel.color,
    aluPanelBump: aluPanel.bump,
    acousticFeltBump,
    rugColor: rug.color,
    rugBump: rug.bump,
    woodMelamineColor,
    oakDoorColor,
    linenColor,
    monitorMainColor,
    monitorLeftColor,
    monitorRightColor,
    contactShadow,
    dispose: () => {
      greigeTile.color.dispose();
      greigeTile.bump.dispose();
      plasterBump.dispose();
      aluPanel.color.dispose();
      aluPanel.bump.dispose();
      acousticFeltBump.dispose();
      rug.color.dispose();
      rug.bump.dispose();
      woodMelamineColor.dispose();
      oakDoorColor.dispose();
      linenColor.dispose();
      monitorMainColor.dispose();
      monitorLeftColor.dispose();
      monitorRightColor.dispose();
      contactShadow.dispose();
    },
  };
}
