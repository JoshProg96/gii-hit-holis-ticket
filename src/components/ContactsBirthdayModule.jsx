import React, { useState, useEffect } from 'react';
import {
  Users, Gift, Plus, Search, Upload, Download, Trash2, Edit,
  MessageSquare, Send, CheckCircle2, Calendar, Sparkles, RefreshCw, X, Bell
} from 'lucide-react';
import { formatWaPhone } from './PublicTicketPage';

const PENGINJIL_PHONE = '6282257730347';

export const PENGINJIL_MESSAGE = (nama, umur) =>
  `Hai Ko Yafet, hari ini *${nama}* ulang tahun ke-${umur}. Jangan lupa doakan ya! 🙏 Thank you, God bless you.`;

export const BIRTHDAY_TEMPLATES = [
  {
    id: 'tpl_1',
    label: 'Template 1 — Doa Kesehatan, Sukacita & Hikmat (GII Holis)',
    build: (nama, umur) =>
      `Shalom *${nama}*! 🎂🎉\n\nSelamat ulang tahun yang ke-${umur}! Keluarga besar *GII Holis* bersyukur dan bersukacita bersama kamu di hari yang istimewa ini.\n\nKiranya Tuhan Yesus senantiasa melimpahkan kesehatan yang prima, sukacita yang penuh, hikmat dalam setiap langkah, serta menyertai seluruh rencana dan pergumulanmu di tahun yang baru ini. Tuhan memberkati! 🙏✨`,
  },
  {
    id: 'tpl_2',
    label: 'Template 2 — Happy Blessed Birthday (Pertumbuhan Iman & Berkat)',
    build: (nama, umur) =>
      `*Happy Blessed Birthday ${nama}!* 🥳🎈\n\nSelamat memasuki usia yang ke-${umur}! Doa kami dari *GII Holis*, kiranya kasih setia dan penyertaan Tuhan selalu nyata dalam kehidupanmu, keluarga, studi maupun pekerjaanmu.\n\nSemoga imanmu semakin bertumbuh teguh di dalam Kristus dan hidupmu terus menjadi berkat bagi banyak orang di sekitarmu. Have a wonderful and blessed day! 🎂🙌`,
  },
  {
    id: 'tpl_3',
    label: 'Template 3 — Damai Sejahtera Kristus & Tuntunan Roh Kudus',
    build: (nama, umur) =>
      `Selamat ulang tahun *${nama}*! 🎂✨\n\nPuji Tuhan atas penyertaan-Nya sehingga hari ini kamu genap berusia ${umur} tahun. Kami segenap keluarga besar *GII Holis* mengucapkan selamat bersukacita!\n\nBiarlah di musim yang baru ini, damai sejahtera Kristus memerintah dalam hatimu, pintu-pintu berkat dibukakan, dan setiap langkahmu dituntun oleh Roh Kudus. God bless you abundantly! 🎉🙏`,
  },
  {
    id: 'tpl_4',
    label: 'Template 4 — Hangat & Penuh Ucapan Syukur',
    build: (nama, umur) =>
      `Hei *${nama}*, *Happy Birthday!* 🎂🎊\n\nSelamat ulang tahun yang ke-${umur} ya! Bersyukur kepada Tuhan untuk setiap kebaikan dan pemeliharaan-Nya dalam hidupmu hingga hari ini.\n\nDoa terbaik dari kami di *GII Holis*: semoga kamu selalu diberikan kesehatan, kekuatan, hati yang penuh ucapan syukur, serta sukacita melimpah sepanjang tahun ini. Enjoy your special day, Tuhan Yesus memberkati! 🥳✨`,
  },
];

function formatIndoDate(dateStr) {
  if (!dateStr) return '-';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [y, m, d] = parts;
  return `${parseInt(d, 10)} ${months[parseInt(m, 10) - 1] || m} ${y}`;
}

function getCurrentYearWIB() {
  const nowUtc = new Date();
  const wibDate = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
  return wibDate.getUTCFullYear();
}

function getAgeWIB(birthDateStr) {
  if (!birthDateStr) return 0;
  const [y] = birthDateStr.split('-');
  return getCurrentYearWIB() - parseInt(y, 10);
}

function isBirthdayTodayWIB(birthDateStr) {
  if (!birthDateStr) return false;
  const nowUtc = new Date();
  const wibDate = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
  const currentMonth = wibDate.getUTCMonth() + 1;
  const currentDay = wibDate.getUTCDate();

  const [, m, d] = birthDateStr.split('-');
  return parseInt(m, 10) === currentMonth && parseInt(d, 10) === currentDay;
}

export default function ContactsBirthdayModule({ supabase, showToast, onCountChange }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [triggeringCron, setTriggeringCron] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [onlyBirthdayToday, setOnlyBirthdayToday] = useState(false);

  // Modal Tambah / Edit Jemaat
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [memberForm, setMemberForm] = useState({
    full_name: '',
    whatsapp: '',
    birth_date: '',
    category: 'Umum',
    custom_message: '',
  });

  // Modal Import CSV
  const [showImportModal, setShowImportModal] = useState(false);
  const [csvText, setCsvText] = useState('');

  // Modal Kirim Ucapan Manual Admin (wa.me + Pilih Template)
  const [wishModalMember, setWishModalMember] = useState(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState('tpl_1');
  const [customWishMessage, setCustomWishMessage] = useState('');

  const currentYear = getCurrentYearWIB();

  const fetchMembers = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('congregation_members')
      .select('*')
      .order('full_name', { ascending: true });

    if (error) {
      console.error('Error fetching congregation_members:', error);
      if (showToast) showToast(`Gagal memuat data jemaat: ${error.message}`, 'error');
    } else {
      setMembers(data || []);
      if (onCountChange) onCountChange(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchMembers();
  }, []);

  const openAddModal = () => {
    setEditingMember(null);
    setMemberForm({ full_name: '', whatsapp: '', birth_date: '', category: 'Umum', custom_message: '' });
    setShowFormModal(true);
  };

  const openEditModal = (m) => {
    setEditingMember(m);
    let cleanWa = String(m.whatsapp || '').replace(/\D/g, '');
    if (cleanWa.startsWith('62')) cleanWa = cleanWa.slice(2);
    else if (cleanWa.startsWith('0')) cleanWa = cleanWa.slice(1);

    setMemberForm({
      full_name: m.full_name,
      whatsapp: cleanWa,
      birth_date: m.birth_date,
      category: m.category || 'Umum',
      custom_message: m.custom_message || '',
    });
    setShowFormModal(true);
  };

  const handleSaveMember = async (e) => {
    e.preventDefault();
    let digits = memberForm.whatsapp.replace(/\D/g, '');
    if (digits.startsWith('62')) digits = digits.slice(2);
    else if (digits.startsWith('0')) digits = digits.slice(1);

    if (digits.length < 8) {
      showToast('Nomor WhatsApp minimal 9-13 digit.', 'error');
      return;
    }

    const formattedPhone = `+62${digits}`;
    setSaving(true);

    const payload = {
      full_name: memberForm.full_name.trim(),
      whatsapp: formattedPhone,
      birth_date: memberForm.birth_date,
      category: memberForm.category,
      custom_message: memberForm.custom_message.trim(),
    };

    if (editingMember) {
      const { error } = await supabase
        .from('congregation_members')
        .update(payload)
        .eq('id', editingMember.id);

      setSaving(false);
      if (error) {
        showToast(`Gagal memperbarui data: ${error.message}`, 'error');
      } else {
        showToast(`Data ${memberForm.full_name} berhasil diperbarui!`);
        setShowFormModal(false);
        fetchMembers();
      }
    } else {
      const { error } = await supabase
        .from('congregation_members')
        .insert([{ ...payload, is_active: true }]);

      setSaving(false);
      if (error) {
        showToast(`Gagal menyimpan jemaat: ${error.message}`, 'error');
      } else {
        showToast(`Jemaat ${memberForm.full_name} berhasil ditambahkan!`);
        setShowFormModal(false);
        fetchMembers();
      }
    }
  };

  const handleDeleteMember = async (m) => {
    if (!window.confirm(`Hapus data jemaat "${m.full_name}" dari database?`)) return;
    const { error } = await supabase.from('congregation_members').delete().eq('id', m.id);
    if (error) {
      showToast(`Gagal menghapus: ${error.message}`, 'error');
    } else {
      showToast(`Data ${m.full_name} dihapus.`);
      fetchMembers();
    }
  };

  const handleImportCsv = async () => {
    if (!csvText.trim()) return;
    const lines = csvText.trim().split(/\r?\n/);
    const payloads = [];

    for (const line of lines) {
      const cols = line.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ''));
      if (cols.length < 3) continue;

      const [rawName, rawPhone, rawDate, rawCat, rawCustomMsg] = cols;
      if (!rawName || /nama/i.test(rawName)) continue;

      let digits = String(rawPhone).replace(/\D/g, '');
      if (digits.startsWith('62')) digits = digits.slice(2);
      else if (digits.startsWith('0')) digits = digits.slice(1);
      if (digits.length < 8) continue;

      let isoDate = rawDate;
      if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}$/.test(rawDate)) {
        const [d, m, y] = rawDate.split(/[\/\-]/);
        isoDate = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) continue;

      payloads.push({
        full_name: rawName,
        whatsapp: `+62${digits}`,
        birth_date: isoDate,
        category: rawCat || 'Umum',
        custom_message: rawCustomMsg || '',
        is_active: true,
      });
    }

    if (payloads.length === 0) {
      showToast('Format tidak terbaca. Urutan kolom: Nama, No WA, Tanggal Lahir (YYYY-MM-DD), Kategori', 'error');
      return;
    }

    setSaving(true);
    const { error } = await supabase.from('congregation_members').insert(payloads);
    setSaving(false);

    if (error) {
      showToast(`Gagal import data: ${error.message}`, 'error');
    } else {
      showToast(`Berhasil mengimpor ${payloads.length} data jemaat!`);
      setCsvText('');
      setShowImportModal(false);
      fetchMembers();
    }
  };

  const handleDownloadCsvTemplate = () => {
    const sample = [
      'Nama Lengkap,No WhatsApp,Tanggal Lahir (YYYY-MM-DD),Kategori,Pesan Kustom (Opsional)',
      'Andi Rizky,081234567890,1990-06-17,Umum,',
      'Clarissa Wijaya,081987654321,2003-12-01,Youth,Hei {nama}! Selamat ulang tahun ke-{umur} ya!',
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Template_Data_Ulang_Tahun_GII_Holis.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const openWishModal = (member) => {
    setWishModalMember(member);
    const age = getAgeWIB(member.birth_date);

    if (member.custom_message && member.custom_message.trim()) {
      setSelectedTemplateId('custom');
      setCustomWishMessage(
        member.custom_message
          .replace(/\{nama\}/gi, member.full_name)
          .replace(/\{umur\}/gi, String(age))
      );
    } else {
      setSelectedTemplateId('tpl_1');
      setCustomWishMessage(BIRTHDAY_TEMPLATES[0].build(member.full_name, age));
    }
  };

  const handleTemplateChange = (newTplId) => {
    setSelectedTemplateId(newTplId);
    if (!wishModalMember) return;
    const age = getAgeWIB(wishModalMember.birth_date);

    if (newTplId === 'custom' && wishModalMember.custom_message) {
      setCustomWishMessage(
        wishModalMember.custom_message
          .replace(/\{nama\}/gi, wishModalMember.full_name)
          .replace(/\{umur\}/gi, String(age))
      );
      return;
    }

    const tpl = BIRTHDAY_TEMPLATES.find((t) => t.id === newTplId) || BIRTHDAY_TEMPLATES[0];
    setCustomWishMessage(tpl.build(wishModalMember.full_name, age));
  };

  const handleMarkAsWishedManual = async (member) => {
    await supabase
      .from('congregation_members')
      .update({ last_wished_year: currentYear })
      .eq('id', member.id);
    fetchMembers();
  };

  const handleRunAutoBirthdayNow = async () => {
    setTriggeringCron(true);
    try {
      const res = await fetch('/api/cron-birthday?manual=true');
      const data = await res.json();
      if (data.status === 'SKIPPED') {
        showToast('FONNTE_TOKEN belum dipasang di Vercel. Gunakan tombol "Kirim WA" manual untuk sementara.', 'error');
      } else if (data.status === 'COMPLETED') {
        const sentCount = data.results?.filter((r) => r.status === 'SENT').length || 0;
        showToast(`Selesai! Terkirim ke ${sentCount} jemaat + notifikasi Ko Yafet.`);
        fetchMembers();
      } else {
        showToast(data.message || 'Pengecekan ulang tahun hari ini selesai.');
      }
    } catch (err) {
      showToast('Gagal menjalankan pengecekan otomatis.', 'error');
    } finally {
      setTriggeringCron(false);
    }
  };

  const birthdayTodayList = members.filter((m) => isBirthdayTodayWIB(m.birth_date));

  const filteredMembers = members.filter((m) => {
    const matchSearch =
      m.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(m.whatsapp).includes(searchQuery);
    const matchCat = filterCategory === 'ALL' || m.category === filterCategory;
    const matchBday = !onlyBirthdayToday || isBirthdayTodayWIB(m.birth_date);
    return matchSearch && matchCat && matchBday;
  });

  return (
    <div className="space-y-6">
      {/* BANNER ULANG TAHUN HARI INI */}
      <div className="bg-gradient-to-r from-teal-900 via-slate-900 to-indigo-950 text-white rounded-2xl p-5 md:p-6 shadow-lg border border-teal-800/50 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
              <Gift size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-base">Auto Happy Birthday + Notif Penginjil (Ko Yafet)</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Otomatis 08.00 WIB
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Hari ini terdapat <strong className="text-amber-300">{birthdayTodayList.length} jemaat</strong> yang berulang tahun. Setiap ucapan otomatis mengirim 2 pesan: ke jemaat &amp; notif doa ke <strong>Ko Yafet</strong>.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={triggeringCron}
            onClick={handleRunAutoBirthdayNow}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold flex items-center justify-center gap-1.5 transition shrink-0 disabled:opacity-50"
          >
            <Sparkles size={14} className="text-amber-300" />
            {triggeringCron ? 'Mengirim...' : 'Jalankan Auto-Kirim Sekarang'}
          </button>
        </div>

        {birthdayTodayList.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-white/10">
            {birthdayTodayList.map((bday) => {
              const alreadyWished = bday.last_wished_year === currentYear;
              const age = getAgeWIB(bday.birth_date);
              return (
                <div
                  key={bday.id}
                  className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl p-3.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-white truncate">
                      🎂 {bday.full_name} <span className="text-amber-300 text-xs">(ke-{age})</span>
                    </div>
                    <div className="text-[11px] text-slate-300 font-mono">{bday.whatsapp}</div>
                    <div className="mt-1">
                      {alreadyWished ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                          <CheckCircle2 size={11} /> Terkirim ({currentYear})
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-300 font-semibold">Belum dikirim hari ini</span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openWishModal(bday)}
                    className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1 shrink-0 transition shadow"
                  >
                    <MessageSquare size={13} /> Kirim WA
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* HEADER & TOMBOL AKSI DATABASE JEMAAT */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h3 className="font-bold text-base text-slate-900">Database Kontak &amp; Ulang Tahun Jemaat</h3>
          <p className="text-xs text-slate-500">Total tersimpan: <strong>{members.length}</strong> jemaat aktif</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchMembers}
            className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 text-xs font-semibold"
            title="Refresh Data"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold flex items-center gap-1.5"
          >
            <Upload size={14} /> Import CSV / Excel
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow"
          >
            <Plus size={15} /> Tambah Jemaat
          </button>
        </div>
      </div>

      {/* FILTER & PENCARIAN */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="flex-1 flex items-center gap-2">
          <Search size={16} className="text-slate-400 ml-1" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama jemaat atau nomor WhatsApp..."
            className="w-full text-xs bg-transparent focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
          >
            <option value="ALL">Semua Kategori</option>
            <option value="Umum">Umum</option>
            <option value="Youth">Youth</option>
            <option value="Keluarga">Keluarga</option>
            <option value="Senior">Senior</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyBirthdayToday(!onlyBirthdayToday)}
            className={`px-3 py-2 rounded-lg text-xs font-bold border transition ${
              onlyBirthdayToday
                ? 'bg-amber-100 text-amber-800 border-amber-300'
                : 'bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100'
            }`}
          >
            🎂 Ultah Hari Ini ({birthdayTodayList.length})
          </button>
        </div>
      </div>

      {/* TABEL DATA JEMAAT */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500">
            <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            Memuat data jemaat...
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 space-y-2">
            <Users size={36} className="mx-auto text-slate-300" />
            <p className="font-bold text-slate-700">Belum Ada Data Jemaat</p>
            <p className="text-slate-400">Klik &quot;Tambah Jemaat&quot; atau &quot;Import CSV / Excel&quot; untuk mulai mengisi database ulang tahun.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <th className="p-3.5 font-semibold">Nama Jemaat</th>
                  <th className="p-3.5 font-semibold">No. WhatsApp</th>
                  <th className="p-3.5 font-semibold">Tanggal Lahir (Usia)</th>
                  <th className="p-3.5 font-semibold">Kategori</th>
                  <th className="p-3.5 font-semibold">Status Ucapan ({currentYear})</th>
                  <th className="p-3.5 font-semibold text-right">Aksi Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMembers.map((m) => {
                  const isToday = isBirthdayTodayWIB(m.birth_date);
                  const isWished = m.last_wished_year === currentYear;
                  const age = getAgeWIB(m.birth_date);

                  return (
                    <tr key={m.id} className={isToday ? 'bg-amber-50/60' : 'hover:bg-slate-50/70'}>
                      <td className="p-3.5">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{m.full_name}</span>
                          {isToday && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 text-amber-900">
                              🎂 Hari Ini!
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5 font-mono text-slate-700">{m.whatsapp}</td>
                      <td className="p-3.5 text-slate-700">
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={13} className="text-teal-600" />
                          {formatIndoDate(m.birth_date)} <strong className="text-teal-700">({age} thn)</strong>
                        </span>
                      </td>
                      <td className="p-3.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                          {m.category || 'Umum'}
                        </span>
                      </td>
                      <td className="p-3.5">
                        {isWished ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            <CheckCircle2 size={11} /> Sudah Dikirim
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Menunggu Jadwal</span>
                        )}
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openWishModal(m)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[11px] inline-flex items-center gap-1"
                            title="Kirim Ucapan Ultah via WA (1-Klik Admin)"
                          >
                            <MessageSquare size={12} /> Kirim WA
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(m)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                            title="Edit Data"
                          >
                            <Edit size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMember(m)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                            title="Hapus Data"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL TAMBAH / EDIT JEMAAT */}
      {showFormModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">
                {editingMember ? `Edit Data: ${editingMember.full_name}` : 'Tambah Data Jemaat Baru'}
              </h3>
              <button onClick={() => setShowFormModal(false)} className="text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveMember} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Nama Lengkap Jemaat *</label>
                <input
                  required
                  type="text"
                  value={memberForm.full_name}
                  onChange={(e) => setMemberForm({ ...memberForm, full_name: e.target.value })}
                  placeholder="Contoh: Andi Rizky"
                  className="w-full p-2.5 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700">Nomor WhatsApp *</label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 font-bold text-teal-700">+62</span>
                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    value={memberForm.whatsapp}
                    onChange={(e) =>
                      setMemberForm({ ...memberForm, whatsapp: e.target.value.replace(/\D/g, '') })
                    }
                    placeholder="81234567890"
                    className="w-full pl-12 pr-3 py-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">Tanggal Lahir *</label>
                  <input
                    required
                    type="date"
                    value={memberForm.birth_date}
                    onChange={(e) => setMemberForm({ ...memberForm, birth_date: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-700">Kategori</label>
                  <select
                    value={memberForm.category}
                    onChange={(e) => setMemberForm({ ...memberForm, category: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-medium"
                  >
                    <option value="Umum">Umum</option>
                    <option value="Youth">Youth</option>
                    <option value="Keluarga">Keluarga</option>
                    <option value="Senior">Senior</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700">
                  Pesan Khusus (Opsional — Kosongkan untuk pakai 3 template acak)
                </label>
                <textarea
                  rows={3}
                  value={memberForm.custom_message}
                  onChange={(e) => setMemberForm({ ...memberForm, custom_message: e.target.value })}
                  placeholder="Contoh: Hei {nama}, selamat ulang tahun ke-{umur} ya!"
                  className="w-full p-2.5 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-lg disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL IMPORT CSV / EXCEL */}
      {showImportModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-indigo-900 text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">Import Massal Data Jemaat (CSV / Copy dari Excel)</h3>
              <button onClick={() => setShowImportModal(false)} className="text-indigo-200 hover:text-white">
                <X size={18} />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-900 space-y-1.5">
                <div className="font-bold">📌 Format Urutan Kolom:</div>
                <p className="font-mono text-[11px]">Nama Lengkap, No WhatsApp, Tanggal Lahir (YYYY-MM-DD), Kategori</p>
                <p className="text-[11px] text-indigo-700">
                  Kamu bisa langsung <strong>Copy kolom dari Excel</strong> lalu <strong>Paste</strong> ke kotak di bawah ini.
                </p>
                <button
                  type="button"
                  onClick={handleDownloadCsvTemplate}
                  className="inline-flex items-center gap-1 text-indigo-700 font-bold underline pt-1"
                >
                  <Download size={12} /> Download Contoh File CSV
                </button>
              </div>

              <textarea
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={`Andi Rizky, 081234567890, 1990-06-17, Umum\nClarissa Wijaya, 081987654321, 2003-12-01, Youth`}
                className="w-full p-3 border border-slate-300 rounded-xl font-mono text-[11px]"
              />

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 border rounded-lg text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={saving || !csvText.trim()}
                  onClick={handleImportCsv}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg disabled:opacity-50"
                >
                  {saving ? 'Mengimpor...' : 'Import Sekarang'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KIRIM UCAPAN MANUAL ADMIN (PILIH TEMPLATE + NOTIF KO YAFET) */}
      {wishModalMember && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-emerald-800 text-white flex justify-between items-center">
              <div>
                <h3 className="font-bold text-sm">Kirim Ucapan Ulang Tahun via WhatsApp</h3>
                <p className="text-[11px] text-emerald-200">
                  Tujuan: <strong>{wishModalMember.full_name}</strong> (ke-{getAgeWIB(wishModalMember.birth_date)}) • {wishModalMember.whatsapp}
                </p>
              </div>
              <button onClick={() => setWishModalMember(null)} className="text-emerald-200 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Pilih Template Ucapan:</label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-semibold bg-slate-50"
                >
                  {wishModalMember.custom_message && (
                    <option value="custom">⭐ Pesan Kustom Jemaat Ini</option>
                  )}
                  {BIRTHDAY_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Isi Pesan (Bisa Diedit Sesuai Kebutuhan Sebelum Dikirim):
                </label>
                <textarea
                  rows={6}
                  value={customWishMessage}
                  onChange={(e) => setCustomWishMessage(e.target.value)}
                  className="w-full p-3 border border-slate-300 rounded-xl font-sans text-xs leading-relaxed"
                />
              </div>

              <div className="flex flex-col sm:flex-row justify-between gap-2 pt-3 border-t">
                <a
                  href={`https://wa.me/${PENGINJIL_PHONE}?text=${encodeURIComponent(
                    PENGINJIL_MESSAGE(wishModalMember.full_name, getAgeWIB(wishModalMember.birth_date))
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold rounded-lg flex items-center justify-center gap-1.5 transition"
                  title="Kirim Notif Doa ke Ko Yafet"
                >
                  <Bell size={14} /> Notif Ko Yafet
                </a>

                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setWishModalMember(null)}
                    className="px-4 py-2.5 border rounded-lg text-slate-600 font-semibold"
                  >
                    Tutup
                  </button>

                  <a
                    href={`https://wa.me/${formatWaPhone(wishModalMember.whatsapp)}?text=${encodeURIComponent(customWishMessage)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleMarkAsWishedManual(wishModalMember)}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow flex items-center justify-center gap-1.5 transition"
                  >
                    <Send size={14} /> Kirim ke Jemaat
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
