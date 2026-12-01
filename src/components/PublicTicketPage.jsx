import React, { useEffect, useState } from 'react';
import { Calendar, MapPin, Ticket, CheckCircle2, MessageCircle, AlertCircle, ArrowLeft } from 'lucide-react';

export function formatWaPhone(phone) {
  if (!phone) return '';
  let cleaned = String(phone).replace(/\D/g, '');
  if (cleaned.startsWith('0')) cleaned = '62' + cleaned.slice(1);
  if (!cleaned.startsWith('62')) cleaned = '62' + cleaned;
  return cleaned;
}

export function getPublicTicketUrl(regId) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://gii-holis-tickets.web.id';
  return `${origin}/#/ticket/${encodeURIComponent(regId)}`;
}

// 1. Link wa.me untuk Jemaat -> Simpan ke WA Diri Sendiri (Message Yourself)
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

// 2. Link wa.me untuk Admin (via WA LEVIN) -> Kirim Ulang ke Jemaat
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
          .select('*, events(name, date, venue), registration_members(*)')
          .eq('id', regId)
          .single();

        if (regErr || !regData) {
          throw new Error('Data E-Tiket tidak ditemukan atau link tidak valid.');
        }

        setRegistration(regData);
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
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white space-y-3 p-6">
        <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-slate-400 font-medium">Memuat E-Tiket Resmi GII Holis...</p>
      </div>
    );
  }

  if (error || !registration) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-6 text-center space-y-4 text-white">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h2 className="text-base font-bold">E-Tiket Tidak Ditemukan</h2>
          <p className="text-xs text-slate-400">{error}</p>
          <a
            href="#/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-500"
          >
            <ArrowLeft className="w-4 h-4" /> Kembali ke Beranda
          </a>
        </div>
      </div>
    );
  }

  const tickets = registration.registration_members || [];
  const eventName = registration.events?.name || 'Acara GII Holis';
  const eventDate = registration.events?.date || '-';
  const eventVenue = registration.events?.venue || 'GII Holis Bandung';
  const picName = registration.name || 'Jemaat';
  const userPhone = registration.whatsapp || '';

  const waSaveLink = buildSelfSaveWaLink({
    regId: registration.id,
    eventName,
    picName,
    userPhone,
    totalTickets: tickets.length || 1,
  });

  return (
    <div className="min-h-screen bg-slate-950 py-6 px-4">
      <div className="max-w-md mx-auto space-y-4">
        {/* Header Kartu */}
        <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-xl border border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-teal-500/20 text-teal-400 border border-teal-500/30">
              E-Tiket Resmi GII Holis
            </span>
            <span className="text-[11px] text-slate-400 font-mono">{registration.id}</span>
          </div>
          <h1 className="text-lg font-bold leading-snug">{eventName}</h1>
          <div className="mt-4 space-y-2 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-teal-400 shrink-0" />
              <span>{eventDate}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{eventVenue}</span>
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
            const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(t.ticket_id)}`;
            return (
              <div
                key={t.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-center"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold border-b pb-2 mb-3">
                  <span>TIKET #{idx + 1} ({(t.category || 'Umum').toUpperCase()})</span>
                  {t.checked_in ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Sudah Check-in
                    </span>
                  ) : (
                    <span className="text-teal-700">Siap Scan</span>
                  )}
                </div>

                <h3 className="text-base font-bold text-slate-900 mb-3">{t.name}</h3>

                <div className="inline-block p-2.5 bg-white border-2 border-slate-100 rounded-xl shadow-inner">
                  <img
                    src={qrUrl}
                    alt={`QR ${t.name}`}
                    className="w-44 h-44 mx-auto object-contain"
                  />
                </div>

                <div className="mt-3">
                  <span className="font-mono text-xs font-bold tracking-widest text-teal-800 bg-teal-50 border border-teal-200 py-1.5 px-3 rounded-lg inline-block">
                    {t.ticket_id}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Tombol Simpan ke WhatsApp Pribadi Jemaat */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 shadow-xl space-y-2.5">
          <a
            href={waSaveLink}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition shadow-lg shadow-emerald-600/20"
          >
            <MessageCircle className="w-4 h-4" />
            Simpan Link Tiket ke WhatsApp Saya
          </a>
          <p className="text-[11px] text-center text-slate-400">
            Tunjukkan QR Code di atas kepada petugas di pintu masuk saat hari-H.
          </p>
        </div>
      </div>
    </div>
  );
}
