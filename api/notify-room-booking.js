import nodemailer from 'nodemailer';

const formatPhone62 = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 9) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return `62${digits}`;
};

const sendFonnteWa = async (token, targetPhone, message) => {
  if (!token || !targetPhone) return 'SKIPPED';
  try {
    const res = await fetch('https://api.fonnte.com/send', {
      method: 'POST',
      headers: {
        Authorization: token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        target: targetPhone,
        message,
        countryCode: '62',
      }),
    });
    const data = await res.json();
    return data.status ? 'SENT' : `FAILED: ${data.reason || 'Unknown'}`;
  } catch (err) {
    return `ERROR: ${err.message}`;
  }
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const {
    type, // 'NEW_BOOKING' | 'DECISION'
    booking,
    requireApproval = false,
    approverName = 'Ko Randy',
    approverWhatsapp = '',
    approverEmail = '',
    dashboardUrl = '',
    publicUrl = '',
  } = req.body || {};

  if (!booking) {
    return res.status(400).json({ error: 'Data booking tidak ditemukan' });
  }

  const fonnteToken = process.env.FONNTE_TOKEN;
  const adminPhone = formatPhone62(approverWhatsapp);
  const borrowerPhone = formatPhone62(booking.whatsapp);

  const results = {
    waApprover: 'SKIPPED',
    waBorrower: 'SKIPPED',
    emailApprover: 'SKIPPED',
  };

  // =========================================================================
  // SKENARIO A: PEMINJAM BARU SAJA SUBMIT DI #/rooms
  // =========================================================================
  if (type === 'NEW_BOOKING') {
    if (requireApproval) {
      // 1. Saklar ON -> Kirim WA ke Ko Randy untuk Approval
      const msgToApprover = [
        `Shalom *${approverName}*,`,
        ``,
        `🔔 *PERMOHONAN APPROVAL RUANGAN BARU*`,
        `• *Kode Booking:* ${booking.id}`,
        `• *Ruangan:* ${booking.room_name}`,
        `• *Kegiatan:* ${booking.event_title}`,
        `• *Tanggal:* ${booking.booking_date}`,
        `• *Waktu:* ${booking.start_time} - ${booking.end_time} WIB`,
        `• *Peminjam:* ${booking.borrower_name} (${booking.department})`,
        `• *WA Peminjam:* ${booking.whatsapp}`,
        booking.notes ? `• *Catatan:* ${booking.notes}` : null,
        ``,
        `Klik link dashboard untuk Setujui / Tolak:\n${dashboardUrl}`,
      ]
        .filter(Boolean)
        .join('\n');

      results.waApprover = await sendFonnteWa(fonnteToken, adminPhone, msgToApprover);

      // 2. Kirim Salinan ke Email Ko Randy (Backup jika WA disconnect)
      if (approverEmail && process.env.GMAIL_USER && process.env.GMAIL_CLIENT_ID) {
        try {
          const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
              type: 'OAuth2',
              user: process.env.GMAIL_USER,
              clientId: process.env.GMAIL_CLIENT_ID,
              clientSecret: process.env.GMAIL_CLIENT_SECRET,
              refreshToken: process.env.GMAIL_REFRESH_TOKEN,
            },
          });

          await transporter.sendMail({
            from: `"GII Holis Connect" <${process.env.GMAIL_USER}>`,
            to: approverEmail,
            subject: `[Approval Ruangan] ${booking.room_name} - ${booking.event_title} (${booking.booking_date})`,
            html: `
              <div style="font-family: sans-serif; max-width: 520px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
                <h3 style="margin-top: 0; color: #0f766e;">Permohonan Approval Ruangan Baru</h3>
                <p>Shalom <strong>${approverName}</strong>, ada pengajuan peminjaman ruangan baru yang menunggu persetujuan:</p>
                <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                  <tr><td style="padding: 6px 0; color: #64748b;">Kode Booking</td><td><strong>${booking.id}</strong></td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b;">Ruangan</td><td><strong>${booking.room_name}</strong></td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b;">Kegiatan</td><td>${booking.event_title}</td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b;">Tanggal & Jam</td><td>${booking.booking_date} (${booking.start_time} - ${booking.end_time} WIB)</td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b;">Peminjam</td><td>${booking.borrower_name} (${booking.department})</td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b;">No. WA Peminjam</td><td>${booking.whatsapp}</td></tr>
                  ${booking.notes ? `<tr><td style="padding: 6px 0; color: #64748b;">Catatan</td><td>${booking.notes}</td></tr>` : ''}
                </table>
                <div style="margin-top: 18px;">
                  <a href="${dashboardUrl}" style="display: inline-block; padding: 10px 18px; background-color: #0d9488; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 13px;">
                    Buka Dashboard Approval
                  </a>
                </div>
              </div>
            `,
          });
          results.emailApprover = 'SENT';
        } catch (err) {
          results.emailApprover = `ERROR: ${err.message}`;
        }
      }
    } else {
      // Saklar OFF (Auto-Approve) -> Kirim Bukti WA ke Peminjam + Info Singkat ke Ko Randy
      const msgToBorrower = [
        `Shalom *${booking.borrower_name}* (${booking.department}),`,
        ``,
        `✅ *PEMINJAMAN RUANGAN DISETUJUI (AUTO-APPROVED)*`,
        `• *Kode Booking:* ${booking.id}`,
        `• *Ruangan:* ${booking.room_name}`,
        `• *Kegiatan:* ${booking.event_title}`,
        `• *Tanggal:* ${booking.booking_date}`,
        `• *Waktu:* ${booking.start_time} - ${booking.end_time} WIB`,
        ``,
        `Slot ruangan sudah dikunci untuk kegiatan Anda. Mohon menjaga kebersihan & ketertiban fasilitas gereja. Tuhan Yesus memberkati!`,
        publicUrl ? `\nCek jadwal: ${publicUrl}` : '',
      ].join('\n');

      const msgInfoApprover = [
        `Shalom *${approverName}*, info peminjaman ruangan (Auto-Approved):`,
        `• *${booking.room_name}* | ${booking.booking_date} (${booking.start_time}-${booking.end_time})`,
        `• *Kegiatan:* ${booking.event_title} — *${booking.borrower_name}* (${booking.department})`,
      ].join('\n');

      results.waBorrower = await sendFonnteWa(fonnteToken, borrowerPhone, msgToBorrower);
      results.waApprover = await sendFonnteWa(fonnteToken, adminPhone, msgInfoApprover);
    }
  }

  // =========================================================================
  // SKENARIO B: KO RANDY KLIK "SETUJUI" ATAU "TOLAK" DI DASHBOARD ADMIN
  // =========================================================================
  if (type === 'DECISION') {
    const isApproved = booking.status === 'APPROVED';
    const msgDecisionToBorrower = [
      `Shalom *${booking.borrower_name}* (${booking.department}),`,
      ``,
      isApproved
        ? `✅ *PENGAJUAN PEMINJAMAN RUANGAN DISETUJUI*`
        : `❌ *PENGAJUAN PEMINJAMAN RUANGAN DITOLAK*`,
      `• *Kode Booking:* ${booking.id}`,
      `• *Ruangan:* ${booking.room_name}`,
      `• *Kegiatan:* ${booking.event_title}`,
      `• *Tanggal:* ${booking.booking_date}`,
      `• *Waktu:* ${booking.start_time} - ${booking.end_time} WIB`,
      ``,
      isApproved
        ? `Pengajuan Anda telah disetujui oleh *${approverName}*. Silakan gunakan ruangan sesuai jadwal & mohon menjaga kebersihan fasilitas gereja. Tuhan Yesus memberkati!`
        : `Mohon maaf, pengajuan Anda belum dapat disetujui oleh *${approverName}*. Silakan pilih jadwal/ruangan lain di:\n${publicUrl}`,
    ].join('\n');

    results.waBorrower = await sendFonnteWa(fonnteToken, borrowerPhone, msgDecisionToBorrower);
  }

  return res.status(200).json({ status: 'OK', results });
}
