import nodemailer from 'nodemailer';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const {
    toEmail,
    name,
    tickets = [],
    eventName,
    eventDate,
    eventVenue,
    enableQr = true,
  } = req.body;

  if (!toEmail) {
    return res.status(400).json({ error: 'Email tujuan wajib diisi' });
  }

  const isQrActive = enableQr !== false;

  const ticketItemsHtml = tickets
    .map((t, idx) => {
      if (isQrActive) {
        return `
          <div style="background-color: #ffffff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 18px 12px; margin-bottom: 16px; text-align: center;">
            <p style="margin: 0 0 4px 0; font-size: 11px; color: #64748b; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px;">
              TIKET #${idx + 1} (${t.category || 'Umum'})
            </p>
            <h3 style="margin: 0 0 14px 0; color: #0f172a; font-size: 17px; font-weight: bold;">
              ${t.name}
            </h3>
            
            <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
              <tr>
                <td align="center">
                  <img src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${t.ticket_id}" 
                       alt="QR Code Tiket" 
                       width="180" 
                       height="180" 
                       style="display: block; width: 180px; height: 180px; border: 1px solid #cbd5e1; padding: 8px; border-radius: 10px; background-color: #ffffff; margin: 0 auto;" />
                </td>
              </tr>
            </table>

            <div style="margin-top: 12px;">
              <span style="font-family: monospace; font-weight: bold; color: #0d9488; font-size: 13px; background-color: #f1f5f9; padding: 6px 14px; border-radius: 6px; display: inline-block; letter-spacing: 1px;">
                ${t.ticket_id}
              </span>
            </div>
          </div>
        `;
      }

      // Tampilan bersih TANPA QR Code saat acara tidak memakai QR
      return `
        <div style="background-color: #ffffff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px 16px; margin-bottom: 10px;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td align="left" style="font-size: 14px; color: #0f172a;">
                <span style="color: #64748b; font-weight: bold; font-size: 12px;">#${idx + 1}</span>&nbsp;&nbsp;
                <strong>${t.name}</strong>
              </td>
              <td align="right">
                <span style="font-family: monospace; font-weight: bold; color: #0d9488; font-size: 11px; background-color: #f0fdfa; border: 1px solid #99f6e4; padding: 4px 10px; border-radius: 6px; display: inline-block;">
                  ${t.ticket_id}
                </span>
              </td>
            </tr>
          </table>
        </div>
      `;
    })
    .join('');

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 550px; margin: 0 auto; background-color: #f8fafc; padding: 16px; border-radius: 12px; border: 1px solid #e2e8f0;">
      <div style="background-color: #0f172a; padding: 18px; text-align: center; border-radius: 8px 8px 0 0;">
        <h2 style="color: #ffffff; margin: 0; font-size: 18px;">
          ${isQrActive ? 'GII Holis - E-Tiket Konfirmasi' : 'GII Holis - Konfirmasi Pendaftaran'}
        </h2>
      </div>
      <div style="background-color: #ffffff; padding: 20px 16px; border-radius: 0 0 8px 8px; border: 1px solid #e2e8f0; border-top: none;">
        <h3 style="color: #0d9488; margin-top: 0; font-size: 16px;">Halo, ${name}!</h3>
        <p style="color: #334155; font-size: 13px; line-height: 1.5; margin-bottom: 16px;">
          ${
            isQrActive
              ? 'Terima kasih telah melakukan pendaftaran. Berikut adalah detail konfirmasi dan <strong>E-Tiket QR</strong> untuk kegiatan:'
              : 'Terima kasih telah melakukan pendaftaran. Data kehadiran Anda telah tercatat pada sistem kami untuk kegiatan:'
          }
        </p>
        
        <div style="background-color: #f1f5f9; padding: 12px 14px; border-radius: 8px; margin-bottom: 20px; font-size: 12px; color: #334155;">
          <p style="margin: 0 0 4px 0;">📌 <strong>Acara:</strong> ${eventName}</p>
          <p style="margin: 0 0 4px 0;">📅 <strong>Waktu:</strong> ${eventDate}</p>
          <p style="margin: 0;">📍 <strong>Lokasi:</strong> ${eventVenue}</p>
        </div>

        <h4 style="color: #0f172a; font-size: 13px; margin: 0 0 14px 0; text-align: center; text-transform: uppercase; letter-spacing: 0.5px;">
          ${isQrActive ? 'Daftar E-Tiket Resmi' : `Daftar Peserta Terdaftar (${tickets.length} Orang)`}
        </h4>

        ${ticketItemsHtml}

        <p style="color: #64748b; font-size: 11px; text-align: center; margin: 16px 0 0 0; line-height: 1.4;">
          ${
            isQrActive
              ? 'Tunjukkan QR Code di atas kepada petugas check-in saat memasuki ruangan ibadah/kegiatan.'
              : 'Simpan email ini sebagai bukti pendaftaran resmi Anda. Sampai jumpa di acara, Tuhan Yesus memberkati!'
          }
        </p>
        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 16px 0;" />
        <p style="color: #94a3b8; font-size: 10px; text-align: center; margin: 0;">
          GII Hok Im Tong Holis Bandung — Otomasi Pendaftaran Jemaat
        </p>
      </div>
    </div>
  `;

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        type: 'OAuth2',
        user: process.env.GOOGLE_EMAIL_USER,
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        refreshToken: process.env.GOOGLE_REFRESH_TOKEN,
      },
    });

    const subject = isQrActive
      ? `[E-Tiket Resmi] Pendaftaran ${eventName} - ${name}`
      : `[Konfirmasi Pendaftaran] ${eventName} - ${name}`;

    const info = await transporter.sendMail({
      from: `"Panitia GII Holis" <${process.env.GOOGLE_EMAIL_USER}>`,
      to: toEmail,
      subject,
      html: htmlContent,
    });

    return res.status(200).json({ success: true, messageId: info.messageId });
  } catch (error) {
    console.error('Google OAuth2 Mail Error:', error);
    return res.status(500).json({ error: error.message });
  }
}
