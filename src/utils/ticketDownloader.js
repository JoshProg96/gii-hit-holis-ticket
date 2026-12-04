// src/utils/ticketDownloader.js

let qrLibPromise = null;

function ensureQrCodeLib() {
  if (typeof window !== 'undefined' && window.QRCode && window.QRCode.toDataURL) {
    return Promise.resolve(window.QRCode);
  }
  if (qrLibPromise) return qrLibPromise;

  qrLibPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js';
    script.async = true;
    script.onload = () => {
      if (window.QRCode) resolve(window.QRCode);
      else reject(new Error('Library QRCode gagal dimuat'));
    };
    script.onerror = () => reject(new Error('Gagal memuat script QRCode'));
    document.head.appendChild(script);
  });

  return qrLibPromise;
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
  const QRCodeLib = await ensureQrCodeLib();
  const qrDataUrl = await QRCodeLib.toDataURL(ticket.ticket_id, {
    width: 460,
    margin: 2,
    color: { dark: '#0f172a', light: '#ffffff' },
  });

  const qrImg = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = qrDataUrl;
  });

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

  // Nama Acara (maks 2 baris)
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
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#cbd5e1';
  ctx.stroke();

  // Gambar QR Code
  const qrPadding = 22;
  ctx.drawImage(
    qrImg,
    qrBoxX + qrPadding,
    qrBoxY + qrPadding,
    qrBoxSize - qrPadding * 2,
    qrBoxSize - qrPadding * 2
  );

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

  // Trigger download ke perangkat user (Android / iOS / Desktop)
  const safeName = String(ticket.name || 'Jemaat')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_');
  const fileName = `ETiket_${safeName}_${ticket.ticket_id}.png`;

  await new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve();
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      resolve();
    }, 'image/png');
  });
}

export async function downloadAllTicketsImages({ tickets, eventName, eventDate, eventVenue }) {
  for (let i = 0; i < tickets.length; i++) {
    await downloadSingleTicketImage({
      ticket: tickets[i],
      index: i,
      eventName,
      eventDate,
      eventVenue,
    });
    if (i < tickets.length - 1) {
      await new Promise((r) => setTimeout(r, 450));
    }
  }
}
