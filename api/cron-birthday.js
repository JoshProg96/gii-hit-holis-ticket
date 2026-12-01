import { createClient } from '@supabase/supabase-js';

// ─── Konfigurasi Penginjil ───────────────────────────────────────────────────
const PENGINJIL_PHONE = process.env.PENGINJIL_PHONE || '6282257730347';
const PENGINJIL_MESSAGE = (nama, umur) =>
  `Hai Ko Yafet, hari ini *${nama}* ulang tahun ke-${umur}. Jangan lupa doakan ya! 🙏 Thank you, God bless you.`;

function getAgeWIB(birthDateStr, currentYear) {
  const [yearStr] = birthDateStr.split('-');
  return currentYear - parseInt(yearStr, 10);
}

function buildBirthdayMessage(member, currentYear) {
  const umur = getAgeWIB(member.birth_date, currentYear);

  if (member.custom_message && member.custom_message.trim()) {
    return member.custom_message
      .replace(/\{nama\}/gi, member.full_name)
      .replace(/\{umur\}/gi, String(umur));
  }

  const templates = [
    `Shalom *${member.full_name}*! 🎂🎉\n\nSelamat ulang tahun yang ke-${umur}! Keluarga besar *GII Holis* bersyukur dan bersukacita bersama kamu di hari yang istimewa ini.\n\nKiranya Tuhan Yesus senantiasa melimpahkan kesehatan yang prima, sukacita yang penuh, hikmat dalam setiap langkah, serta menyertai seluruh rencana dan pergumulanmu di tahun yang baru ini. Tuhan memberkati! 🙏✨`,

    `*Happy Blessed Birthday ${member.full_name}!* 🥳🎈\n\nSelamat memasuki usia yang ke-${umur}! Doa kami dari *GII Holis*, kiranya kasih setia dan penyertaan Tuhan selalu nyata dalam kehidupanmu, keluarga, studi maupun pekerjaanmu.\n\nSemoga imanmu semakin bertumbuh teguh di dalam Kristus dan hidupmu terus menjadi berkat bagi banyak orang di sekitarmu. Have a wonderful and blessed day! 🎂🙌`,

    `Selamat ulang tahun *${member.full_name}*! 🎂✨\n\nPuji Tuhan atas penyertaan-Nya sehingga hari ini kamu genap berusia ${umur} tahun. Kami segenap keluarga besar *GII Holis* mengucapkan selamat bersukacita!\n\nBiarlah di musim yang baru ini, damai sejahtera Kristus memerintah dalam hatimu, pintu-pintu berkat dibukakan, dan setiap langkahmu dituntun oleh Roh Kudus. God bless you abundantly! 🎉🙏`,

    `Hei *${member.full_name}*, *Happy Birthday!* 🎂🎊\n\nSelamat ulang tahun yang ke-${umur} ya! Bersyukur kepada Tuhan untuk setiap kebaikan dan pemeliharaan-Nya dalam hidupmu hingga hari ini.\n\nDoa terbaik dari kami di *GII Holis*: semoga kamu selalu diberikan kesehatan, kekuatan, hati yang penuh ucapan syukur, serta sukacita melimpah sepanjang tahun ini. Enjoy your special day, Tuhan Yesus memberkati! 🥳✨`
  ];

  return templates[Math.floor(Math.random() * templates.length)];
}

async function sendViaFonnte(token, targetPhone, message) {
  const formData = new URLSearchParams();
  formData.append('target', targetPhone);
  formData.append('message', message);
  formData.append('delay', '3-8');

  const res = await fetch('https://api.fonnte.com/send', {
    method: 'POST',
    headers: {
      Authorization: token,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formData.toString(),
  });
  return res.json();
}

export default async function handler(req, res) {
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
    return res.status(500).json({ error: 'Konfigurasi Supabase belum lengkap.' });
  }

  if (!fonnteToken) {
    return res.status(200).json({
      status: 'SKIPPED',
      message: 'FONNTE_TOKEN belum dipasang di Vercel.'
    });
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  // Hitung tanggal hari ini dalam WIB (UTC+7)
  const nowUtc = new Date();
  const wibDate = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
  const currentYear = wibDate.getUTCFullYear();
  const currentMonth = wibDate.getUTCMonth() + 1;
  const currentDay = wibDate.getUTCDate();

  try {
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
        sent: 0,
        message: 'Tidak ada ulang tahun hari ini (atau semua sudah dikirim).'
      });
    }

    const results = [];
    const birthdayPeople = [];

    // 1. Kirim ucapan ke masing-masing jemaat yang berulang tahun
    for (const member of birthdayMembers) {
      let targetPhone = String(member.whatsapp).replace(/\D/g, '');
      if (targetPhone.startsWith('0')) targetPhone = '62' + targetPhone.slice(1);
      if (!targetPhone.startsWith('62')) targetPhone = '62' + targetPhone;

      const message = buildBirthdayMessage(member, currentYear);
      const fonnteJson = await sendViaFonnte(fonnteToken, targetPhone, message);

      if (fonnteJson.status) {
        await supabase
          .from('congregation_members')
          .update({ last_wished_year: currentYear })
          .eq('id', member.id);

        const umur = getAgeWIB(member.birth_date, currentYear);
        birthdayPeople.push({ name: member.full_name, age: umur });
        results.push({ name: member.full_name, phone: targetPhone, age: umur, status: 'SENT' });
      } else {
        results.push({ name: member.full_name, phone: targetPhone, status: 'FAILED', detail: fonnteJson });
      }
    }

    // 2. Kirim notifikasi ke Penginjil (Ko Yafet) untuk setiap jemaat yang berhasil dikirimi ucapan
    const penginjilResults = [];
    if (birthdayPeople.length > 0 && PENGINJIL_PHONE) {
      for (const person of birthdayPeople) {
        const notifText = PENGINJIL_MESSAGE(person.name, person.age);
        const notifRes = await sendViaFonnte(fonnteToken, PENGINJIL_PHONE, notifText);
        penginjilResults.push({
          for_member: person.name,
          status: notifRes.status ? 'NOTIFIED' : 'FAILED'
        });
      }
    }

    return res.status(200).json({
      status: 'COMPLETED',
      results,
      penginjil_notifications: penginjilResults,
    });
  } catch (err) {
    console.error('Cron Birthday Error:', err);
    return res.status(500).json({ error: err.message });
  }
}
