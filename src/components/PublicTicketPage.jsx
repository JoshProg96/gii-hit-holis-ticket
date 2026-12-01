import React, { useEffect, useState } from 'react';
import { Calendar, MapPin, Ticket, CheckCircle2, MessageCircle, AlertCircle, ArrowLeft } from 'lucide-react';

// Helper normalisasi nomor HP ke format 628xxx untuk wa.me
export function formatWaPhone(phone) {
  if (!phone) return '';
  let cleaned = String(phone).replace(/\D/g, '');
  if (cleaned.startsWith('0')) cleaned = '62' + cleaned.slice(1);
  if (!cleaned.startsWith('62')) cleaned = '62' + cleaned;
  return cleaned;
}

// Helper pembuat URL E-Tiket Publik
export function getPublicTicketUrl(regId) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://gii-holis-tickets.web.id';
  return `${origin}/#/ticket/${encodeURIComponent(regId)}`;
}

// 1. Helper link wa.me untuk Jemaat -> Simpan ke WA Diri Sendiri (Message Yourself)
export function buildSelfSaveWaLink({ regId, eventName, picName, userPhone, totalTickets }) {
  const ticketUrl = getPublicTicketUrl(regId);
  const text = [
    `*E-Tiket Resmi GII Holis*`,
    ``,
    `• *Acara:* ${eventName}`,
    `• *Nama Pendaftar:* ${picName}`,
    `• *Jumlah Tiket:* ${totalTickets} Orang`,
    ``,
    `Buka E-Tiket & QR Code di sini:`,
    ticketUrl
  ].join('\n');

  const targetPhone = formatWaPhone(userPhone);
  return targetPhone
    ? `https://wa.me/${targetPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// 2. Helper link wa.me untuk Admin (via WA LEVIN) -> Kirim Ulang ke Jemaat
export function buildAdminToUserWaLink({ regId, eventName, picName, userPhone, totalTickets }) {
  const ticketUrl = getPublicTicketUrl(regId);
  const text = [
    `Shalom *${picName}*, berikut adalah E-Tiket resmi pendaftaran Anda dari *GII Holis*:`,
    ``,
    `• *Acara:* ${eventName}`,
    `• *Jumlah Tiket:* ${totalTickets} Orang`,
    ``,
    `Silakan klik link berikut untuk membuka E-Tiket & QR Code saat check-in:`,
    ticketUrl
  ].join('\n');

  return `https://wa.me/${formatWaPhone(userPhone)}?text=${encodeURIComponent(text)}`;
}

export default function PublicTicketPage({ regId, supabase }) {
  const [loading, setLoading] = useState(true);
  const [registration, setRegistration] = useState(null);
  const [eventInfo, setEventInfo] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchTicketData() {
      if (!regId) {
        setError('Kode pendaftaran tidak ditemukan.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const { data: regData, error: regErr } = await supabase
          .from('registrations')
          .select('*, events(*)')
          .or(`reg_code.eq.${regId},id.eq.${regId}`)
          .single();

        if (regErr || !regData) {
          throw new Error('Data E-Tiket tidak ditemukan atau link tidak valid.');
        }

        setRegistration(regData);
        setEventInfo(regData.events || null);
      } catch (err) {
        setError(err.message || 'Gagal memuat data E-Tiket.');
      } finally {
        setLoading(false);
      }
    }

    fetchTicketData();
  }, [regId, supabase]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-slate-600 font-medium">Memuat E-Tiket Resmi...</p>
        </div>
      </div>
    );
  }

  if (error || !registration) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-slate-200 p-6 text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">E-Tiket Tidak Ditemukan</h2>
          <p className="text-sm text-slate-600">{error}</p>
          <a
            href="#/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" /> Kembali ke Beranda
          </a>
        </div>
      </div>
    );
  }

  const tickets = Array.isArray(registration.tickets) && registration.tickets.length > 0
    ? registration.tickets
    : [{
        ticket_code: registration.ticket_code || registration.reg_code || regId,
        name: registration.name || registration.full_name,
        category: registration.category || 'UMUM',
        checked_in: registration.checked_in || false,
      }];

  const eventName = eventInfo?.name || eventInfo?.title || registration.event_name || 'Acara GII Holis';
  const eventDate = eventInfo?.date || eventInfo?.event_date || registration.event_date || '-';
  const eventLocation = eventInfo?.location || registration.event_location || 'Gedung Baru GII Holis';
  const picName = registration.name || registration.full_name || tickets[0]?.name || 'Jemaat';
  const userPhone = registration.phone || registration.whatsapp || '';

  const waSaveLink = buildSelfSaveWaLink({
    regId,
    eventName,
    picName,
    userPhone,
    totalTickets: tickets.length,
  });

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-4">
      <div className="max-w-md mx-auto space-y-4">
        {/* Header Kartu */}
        <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-md">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/10 text-emerald-300">
              E-Tiket Resmi
            </span>
            <span className="text-xs text-slate-300 font-mono">#{regId}</span>
          </div>
          <h1 className="text-xl font-bold leading-snug">{eventName}</h1>
          <div className="mt-4 space-y-2 text-sm text-slate-300">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{eventDate}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{eventLocation}</span>
            </div>
            <div className="flex items-center gap-2">
              <Ticket className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Total: <strong className="text-white">{tickets.length} Tiket</strong></span>
            </div>
          </div>
        </div>

        {/* Daftar QR Code Tiap Peserta */}
        <div className="space-y-3">
          {tickets.map((t, idx) => {
            const code = t.ticket_code || t.code || `${regId}-${idx + 1}`;
            const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(code)}`;
            return (
              <div
                key={code}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-center relative overflow-hidden"
              >
                <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                  <span>TIKET #{idx + 1} ({(t.category || 'UMUM').toUpperCase()})</span>
                  {t.checked_in ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Sudah Check-in
                    </span>
                  ) : (
                    <span className="text-slate-500 font-medium">Siap Scan</span>
                  )}
                </div>

                <h3 className="text-lg font-bold text-slate-900 mb-3">{t.name}</h3>

                <div className="inline-block p-3 bg-white border-2 border-slate-100 rounded-2xl shadow-inner">
                  <img
                    src={qrUrl}
                    alt={`QR ${t.name}`}
                    className="w-48 h-48 mx-auto object-contain"
                  />
                </div>

                <p className="mt-3 font-mono text-sm font-bold tracking-widest text-slate-700 bg-slate-100 py-1.5 px-3 rounded-lg inline-block">
                  {code}
                </p>
              </div>
            );
          })}
        </div>

        {/* Tombol Simpan ke WhatsApp Pribadi Jemaat */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
          <a
            href={waSaveLink}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition shadow-sm"
          >
            <MessageCircle className="w-4 h-4" />
            Simpan Tiket ke WhatsApp Saya
          </a>
          <p className="text-[11px] text-center text-slate-500">
            Tunjukkan QR Code di atas kepada petugas di pintu masuk saat hari-H.
          </p>
        </div>
      </div>
    </div>
  );
}
