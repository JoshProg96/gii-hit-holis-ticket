import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  // Validasi keamanan Cron Vercel atau pemicu manual dari Admin
  const authHeader = req.headers.authorization;
  const isVercelCron = authHeader === `Bearer ${process.env.CRON_SECRET}`;
  const isManualTest = req.query?.manual === 'true';

  if (process.env.CRON_SECRET && !isVercelCron && !isManualTest) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  const fonnteToken = process.env.FONNTE_TOKEN;

  if (!supabaseUrl || !supabaseServiceKey) {
    return res.status(500).json({ error: 'Konfigurasi Supabase belum lengkap di Environment Variables.' });
  }

  if (!fonnteToken) {
    return res.status(200).json({
      status: 'SKIPPED',
      message: 'FONNTE_TOKEN belum dipasang di Vercel. Pengiriman otomatis dilewati.'
    });
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  // Hitung tanggal hari ini berdasarkan zona waktu WIB (Asia/Jakarta, UTC+7)
  const nowUtc = new Date();
  const wibDate = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
  const currentYear = wibDate.getUTCFullYear();
  const currentMonth = wibDate.getUTCMonth() + 1; // 1-12
  const currentDay = wibDate.getUTCDate(); // 1-31

  try {
    // Ambil semua jemaat aktif yang belum dikirimi ucapan di tahun berjalan
    const { data: members, error } = await supabase
      .from('congregation_members')
      .select('*')
      .eq('is_active', true);

    if (error) throw error;

    const birthdayMembers = (members || []).filter((m) => {
      if (!m.birth_date || !m.whatsapp) return false;
      if (m.last_wished_year === currentYear) return false;

      const [, monthStr, dayStr] = m.birth_date.split('-');
      return parseInt(monthStr, 10) === currentMonth && parseInt(dayStr, 10) === currentDay;
    });

    if (birthdayMembers.length === 0) {
      return res.status(200).json({
        status: 'OK',
        date_wib: `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(currentDay).padStart(2, '0')}`,
        sent: 0,
        message: 'Tidak ada jemaat yang berulang tahun hari ini (atau semua sudah dikirim).'
      });
    }

    const results = [];

    for (const member of birthdayMembers) {
      // Normalisasi nomor WA ke format 628xxx
      let targetPhone = String(member.whatsapp).replace(/\D/g, '');
      if (targetPhone.startsWith('0')) targetPhone = '62' + targetPhone.slice(1);
      if (!targetPhone.startsWith('62')) targetPhone = '62' + targetPhone;

      const message = [
        `Shalom *${member.full_name}*! 🎂🎉`,
        ``,
        `Keluarga besar *Gereja Injili Indonesia Holis (GII Holis)* mengucapkan:`,
        `*Selamat Ulang Tahun!*`,
        ``,
        `Kiranya kasih karunia, kesehatan, sukacita, dan penyertaan Tuhan Yesus Kristus senantiasa melimpah dalam kehidupan serta keluarga Anda di tahun yang baru ini. Tuhan memberkati! 🙏✨`,
        ``,
        `_Salam kasih,_`,
        `*LEVIN - Layanan Informasi GII Holis*`
      ].join('\n');

      // Kirim via Fonnte API
      const formData = new URLSearchParams();
      formData.append('target', targetPhone);
      formData.append('message', message);
      formData.append('delay', '3-8'); // Jeda acak 3-8 detik agar aman dari deteksi spam WA

      const fonnteRes = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: {
          Authorization: fonnteToken,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString(),
      });

      const fonnteJson = await fonnteRes.json();

      if (fonnteJson.status) {
        // Tandai sudah dikirim tahun ini agar tidak dobel
        await supabase
          .from('congregation_members')
          .update({ last_wished_year: currentYear })
          .eq('id', member.id);

        results.push({ name: member.full_name, phone: targetPhone, status: 'SENT' });
      } else {
        results.push({ name: member.full_name, phone: targetPhone, status: 'FAILED', detail: fonnteJson });
      }
    }

    return res.status(200).json({
      status: 'COMPLETED',
      total_matched: birthdayMembers.length,
      results,
    });
  } catch (err) {
    console.error('Cron Birthday Error:', err);
    return res.status(500).json({ error: err.message });
  }
}
