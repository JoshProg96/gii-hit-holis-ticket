// src/utils/ticketDownloader.js
// Generator QR Code 100% Lokal + Native iOS/Android Save Image

// Minimal QR Code Encoder (Byte Mode, Version 1-4, ECC-L)
const QR_EXP = new Uint8Array(512);
const QR_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    QR_EXP[i] = x;
    QR_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) QR_EXP[i] = QR_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return QR_EXP[QR_LOG[a] + QR_LOG[b]];
}

function rsGeneratorPoly(ecLen) {
  let poly = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], QR_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Array(data.length + ecLen).fill(0);
  for (let i = 0; i < data.length; i++) res[i] = data[i];
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

function buildQrMatrix(text) {
  const bytes = new TextEncoder().encode(String(text));
  // Version 2-L (25x25) supports up to 32 bytes; Version 3-L (29x29) supports up to 53 bytes
  const ver = bytes.length <= 32 ? 2 : 3;
  const size = ver * 4 + 17;
  const dataCap = ver === 2 ? 34 : 55;
  const ecLen = ver === 2 ? 10 : 15;

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  bytes.forEach((b) => pushBits(b, 8));
  pushBits(0, Math.min(4, dataCap * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    codewords.push(byte);
  }
  const pads = [0xec, 0x11];
  let padIdx = 0;
  while (codewords.length < dataCap) {
    codewords.push(pads[padIdx % 2]);
    padIdx++;
  }

  const ecBytes = rsEncode(codewords, ecLen);
  const fullBits = [];
  [...codewords, ...ecBytes].forEach((b) => {
    for (let i = 7; i >= 0; i--) fullBits.push((b >>> i) & 1);
  });

  const grid = Array.from({ length: size }, () => new Array(size).fill(null));
  const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));

  const setMod = (r, c, val, func = true) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      grid[r][c] = val ? 1 : 0;
      if (func) isFunc[r][c] = true;
    }
  };

  // Finder patterns + separators
  const drawFinder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
        setMod(r0 + r, c0 + c, inOuter && (inInner || onBorder), true);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment pattern (center at size - 7, size - 7 for ver 2 & 3)
  const ac = size - 7;
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const val = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
      setMod(ac + r, ac + c, val, true);
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setMod(6, i, i % 2 === 0, true);
    setMod(i, 6, i % 2 === 0, true);
  }

  // Reserve format info & dark module
  setMod(size - 8, 8, true, true);
  for (let i = 0; i < 9; i++) {
    if (!isFunc[8][i]) setMod(8, i, false, true);
    if (!isFunc[i][8]) setMod(i, 8, false, true);
  }
  for (let i = 0; i < 8; i++) {
    setMod(8, size - 1 - i, false, true);
    setMod(size - 1 - i, 8, false, true);
  }

  // Zigzag data placement
  let bitIdx = 0;
  let up = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const r = up ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (!isFunc[r][c]) {
          const bit = bitIdx < fullBits.length ? fullBits[bitIdx++] : 0;
          // Mask pattern 0: (r + c) % 2 === 0
          const masked = bit ^ ((r + c) % 2 === 0 ? 1 : 0);
          grid[r][c] = masked;
        }
      }
    }
    up = !up;
  }

  // Format bits for ECC-L (01) + Mask 0 (000) -> 0x77C4
  const fmt = 0x77c4;
  for (let i = 0; i <= 5; i++) setMod(8, i, (fmt >>> (14 - i)) & 1, true);
  setMod(8, 7, (fmt >>> 8) & 1, true);
  setMod(8, 8, (fmt >>> 7) & 1, true);
  setMod(7, 8, (fmt >>> 6) & 1, true);
  for (let i = 0; i <= 5; i++) setMod(5 - i, 8, (fmt >>> i) & 1, true);

  for (let i = 0; i <= 7; i++) setMod(size - 1 - i, 8, (fmt >>> (14 - i)) & 1, true);
  for (let i = 0; i <= 7; i++) setMod(8, size - 8 + i, (fmt >>> (7 - i)) & 1, true);

  return grid;
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapTextLines(ctx, text, maxWidth) {
  const words = String(text || '').split(' ');
  const lines = [];
  let currentLine = words[0] || '';

  for (let i = 1; i < words.length; i++) {
    const word = words[i];
    const width = ctx.measureText(currentLine + ' ' + word).width;
    if (width < maxWidth) {
      currentLine += ' ' + word;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

export async function downloadSingleTicketImage({
  ticket,
  index = 0,
  eventName = 'Acara GII Holis',
  eventDate = '-',
  eventVenue = 'GII Holis Bandung',
}) {
  const width = 760;
  const height = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Background luar
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);

  // Kartu putih utama
  drawRoundedRect(ctx, 40, 40, width - 80, height - 80, 28);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Header Teal GII Holis
  ctx.save();
  drawRoundedRect(ctx, 40, 40, width - 80, 220, 28);
  ctx.clip();
  ctx.fillStyle = '#0d9488';
  ctx.fillRect(40, 40, width - 80, 220);
  ctx.restore();

  // Label gereja
  ctx.fillStyle = '#ccfbf1';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('E-TIKET RESMI • GII HOLIS BANDUNG', width / 2, 102);

  // Nama Acara
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  const titleLines = wrapTextLines(ctx, eventName, width - 140).slice(0, 2);
  titleLines.forEach((line, i) => {
    ctx.fillText(line, width / 2, 152 + i * 38);
  });

  // Info Tanggal & Lokasi
  ctx.fillStyle = '#f0fdfa';
  ctx.font = '20px sans-serif';
  ctx.fillText(`📅 ${eventDate}   •   📍 ${eventVenue}`, width / 2, 232);

  // Nomor Urut Tiket
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`TIKET #${index + 1} (${(ticket.category || 'UMUM').toUpperCase()})`, width / 2, 315);

  // Nama Peserta
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 36px sans-serif';
  const nameLines = wrapTextLines(ctx, ticket.name, width - 140).slice(0, 2);
  nameLines.forEach((line, i) => {
    ctx.fillText(line, width / 2, 368 + i * 42);
  });

  // Kotak Bingkai QR
  const qrBoxSize = 410;
  const qrBoxX = (width - qrBoxSize) / 2;
  const qrBoxY = 440;
  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 24);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#cbd5e1';
  ctx.stroke();

  // Gambar QR Matrix langsung di Canvas (0ms, tanpa CDN)
  const matrix = buildQrMatrix(ticket.ticket_id);
  const modules = matrix.length;
  const quietZone = 24;
  const drawArea = qrBoxSize - quietZone * 2;
  const cell = drawArea / modules;

  ctx.fillStyle = '#0f172a';
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (matrix[r][c]) {
        ctx.fillRect(
          Math.floor(qrBoxX + quietZone + c * cell),
          Math.floor(qrBoxY + quietZone + r * cell),
          Math.ceil(cell),
          Math.ceil(cell)
        );
      }
    }
  }

  // Badge Kode Tiket
  const badgeW = 320;
  const badgeH = 56;
  drawRoundedRect(ctx, (width - badgeW) / 2, 875, badgeW, badgeH, 14);
  ctx.fillStyle = '#f0fdfa';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#99f6e4';
  ctx.stroke();

  ctx.fillStyle = '#115e59';
  ctx.font = 'bold 28px monospace';
  ctx.fillText(ticket.ticket_id, width / 2, 912);

  // Footer instruksi
  ctx.fillStyle = '#64748b';
  ctx.font = '18px sans-serif';
  ctx.fillText('Tunjukkan QR Code ini kepada petugas di pintu masuk', width / 2, 972);

  const safeName = String(ticket.name || 'Jemaat')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_');
  const fileName = `ETiket_${safeName}_${ticket.ticket_id}.png`;

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;

  // 1. Jika di iOS / Android yang mendukung Share Sheet File -> langsung muncul opsi "Save Image" ke Galeri/Photos
  const file = new File([blob], fileName, { type: 'image/png' });
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  if (isMobile && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: `E-Tiket ${eventName}`,
      });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      // Lanjut ke metode download standar jika share sheet ditutup/gagal
    }
  }

  // 2. Fallback Download Standar (Desktop & Browser Android/iOS)
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
