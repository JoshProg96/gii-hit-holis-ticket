import React, { useState, useEffect } from 'react';
import {
  Calendar, AlertTriangle, Plus, Search, ChevronLeft, ChevronRight,
  MapPin, CheckCircle, RefreshCw, X, Repeat, Sun, Moon
} from 'lucide-react';

const DAYS_OF_WEEK = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const getTodayString = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getDayOfWeekFromDateStr = (dateStr) => {
  if (!dateStr) return 0;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
};

export default function PublicRoomBookingPage({ supabase }) {
  const [categories, setCategories] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [recurringBlocks, setRecurringBlocks] = useState([]);
  const [roomSettings, setRoomSettings] = useState({
    require_approval: false,
    approver_name: 'Pak Randy',
  });
  const [loading, setLoading] = useState(true);

  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('gii_theme') === 'dark');

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('gii_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('gii_theme', 'light');
    }
  }, [darkMode]);

  const [activeView, setActiveView] = useState('EXPLORE'); // EXPLORE | RECURRING | STATUS
  const [searchRoom, setSearchRoom] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  const [calendarDate, setCalendarDate] = useState(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState(getTodayString(0));

  const [showBookingModal, setShowBookingModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState(null);

  const [formData, setFormData] = useState({
    roomId: '',
    borrowerName: '',
    department: '',
    whatsapp: '',
    eventTitle: '',
    bookingDate: getTodayString(0),
    startTime: '09:00',
    endTime: '11:00',
    notes: '',
  });

  const [trackQuery, setTrackQuery] = useState('');

  const fetchAllData = async () => {
    setLoading(true);

    // Auto-cleanup: Hapus riwayat peminjaman yang sudah lewat > 30 hari (jadwal rutin & master ruangan aman)
    const cutoffDate = getTodayString(-30);
    await supabase.from('room_bookings').delete().lt('booking_date', cutoffDate);

    const [catRes, roomRes, bookRes, recRes, setRes] = await Promise.all([
      supabase.from('room_categories').select('*').order('name', { ascending: true }),
      supabase.from('rooms').select('*').eq('is_active', true).order('name', { ascending: true }),
      supabase.from('room_bookings').select('*').order('booking_date', { ascending: true }),
      supabase.from('room_recurring_blocks').select('*').eq('is_active', true).order('day_of_week', { ascending: true }),
      supabase.from('room_settings').select('*').eq('id', 'GLOBAL').maybeSingle(),
    ]);

    if (catRes.data) setCategories(catRes.data);
    if (roomRes.data) setRooms(roomRes.data);
    if (bookRes.data) setBookings(bookRes.data);
    if (recRes.data) setRecurringBlocks(recRes.data);
    if (setRes.data) {
      setRoomSettings({
        require_approval: Boolean(setRes.data.require_approval),
        approver_name: setRes.data.approver_name || 'Pak Randy',
      });
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const handlePhoneChange = (e) => {
    let digits = e.target.value.replace(/\D/g, '');
    if (digits.startsWith('62')) digits = digits.substring(2);
    else if (digits.startsWith('0')) digits = digits.substring(1);

    setFormData((prev) => ({ ...prev, whatsapp: digits }));
    if (digits.length > 0 && digits.length < 8) {
      setPhoneError('Nomor WhatsApp terlalu pendek (min 9-13 digit).');
    } else {
      setPhoneError('');
    }
  };

  const openBookingModal = (roomId = '', dateStr = '') => {
    const defaultRoomId = roomId || rooms[0]?.id || '';
    const targetDate = dateStr || selectedDateStr || getTodayString(0);
    setFormData({
      roomId: defaultRoomId,
      borrowerName: '',
      department: '',
      whatsapp: '',
      eventTitle: '',
      bookingDate: targetDate,
      startTime: '09:00',
      endTime: '11:00',
      notes: '',
    });
    setPhoneError('');
    setBookingSuccess(null);
    setShowBookingModal(true);
  };

  // Deteksi bentrok real-time: Cek JADWAL RUTIN MINGGUAN + BOOKING HARIAN
  const getFormConflict = () => {
    if (!formData.roomId || !formData.bookingDate) return null;

    const dow = getDayOfWeekFromDateStr(formData.bookingDate);
    const sameRoomRecurring = recurringBlocks.filter(
      (r) => r.room_id === formData.roomId && Number(r.day_of_week) === dow
    );
    const sameRoomDay = bookings.filter(
      (b) =>
        b.room_id === formData.roomId &&
        b.booking_date === formData.bookingDate &&
        ['APPROVED', 'PENDING'].includes(b.status)
    );

    if (formData.startTime && formData.endTime && formData.startTime < formData.endTime) {
      const exactRecurring = sameRoomRecurring.find(
        (r) => formData.startTime < r.end_time && formData.endTime > r.start_time
      );
      if (exactRecurring) {
        return {
          isExact: true,
          isRecurring: true,
          item: exactRecurring,
        };
      }

      const exactBooking = sameRoomDay.find(
        (b) => formData.startTime < b.end_time && formData.endTime > b.start_time
      );
      if (exactBooking) {
        return {
          isExact: true,
          isRecurring: false,
          item: exactBooking,
        };
      }
    }

    const combinedNotices = [
      ...sameRoomRecurring.map((r) => `[Rutin ${DAYS_OF_WEEK[dow]}] ${r.start_time}-${r.end_time} WIB (${r.title})`),
      ...sameRoomDay.map((b) => `${b.start_time}-${b.end_time} WIB (${b.event_title})`),
    ];

    if (combinedNotices.length > 0) {
      return {
        isExact: false,
        notices: combinedNotices,
      };
    }

    return null;
  };

  const handleSubmitBooking = async (e) => {
    e.preventDefault();
    if (phoneError || !formData.whatsapp || formData.whatsapp.length < 8) {
      setPhoneError('Mohon masukkan nomor WhatsApp yang valid.');
      return;
    }

    if (formData.startTime >= formData.endTime) {
      alert('Jam selesai harus lebih akhir dari jam mulai.');
      return;
    }

    const conflict = getFormConflict();
    if (conflict?.isExact) {
      if (conflict.isRecurring) {
        alert(
          `⛔ Jadwal Rutin Gereja!\n\nRuangan ini sudah dikunci rutin setiap hari ${DAYS_OF_WEEK[conflict.item.day_of_week]} jam ${conflict.item.start_time} - ${conflict.item.end_time} WIB untuk "${conflict.item.title}".\n\nSilakan pilih jam atau ruangan lain.`
        );
      } else {
        const b = conflict.item;
        alert(
          `⚠️ Jadwal Bentrok!\n\nRuangan ini sudah ${
            b.status === 'APPROVED' ? 'disetujui' : 'dipesan (menunggu approval)'
          } untuk kegiatan "${b.event_title}" (${b.department}) pada jam ${b.start_time} - ${b.end_time} WIB.`
        );
      }
      return;
    }

    setSubmitting(true);

    // Cek ulang setting terbaru dari database sebelum insert agar akurat real-time
    const { data: latestSet } = await supabase
      .from('room_settings')
      .select('require_approval')
      .eq('id', 'GLOBAL')
      .maybeSingle();

    const mustApprove = latestSet ? Boolean(latestSet.require_approval) : roomSettings.require_approval;
    const initialStatus = mustApprove ? 'PENDING' : 'APPROVED';

    const selectedRoom = rooms.find((r) => r.id === formData.roomId);
    const bookingId = `BK-${Math.floor(100000 + Math.random() * 900000)}`;
    const fullPhone = `+62${formData.whatsapp}`;

    const payload = {
      id: bookingId,
      room_id: formData.roomId,
      room_name: selectedRoom?.name || 'Ruangan GII Holis',
      borrower_name: formData.borrowerName.trim(),
      department: formData.department.trim(),
      whatsapp: fullPhone,
      event_title: formData.eventTitle.trim(),
      booking_date: formData.bookingDate,
      start_time: formData.startTime,
      end_time: formData.endTime,
      status: initialStatus,
      notes: formData.notes.trim(),
    };

    const { error } = await supabase.from('room_bookings').insert([payload]);
    setSubmitting(false);

    if (error) {
      alert(`Gagal mengirim pengajuan: ${error.message}`);
      return;
    }

    setBookings((prev) => [...prev, payload]);
    setBookingSuccess(payload);
  };

  // Kalender Helpers
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = getTodayString(0);

  const selectedDow = getDayOfWeekFromDateStr(selectedDateStr);
  const selectedDayRecurring = recurringBlocks.filter((r) => Number(r.day_of_week) === selectedDow);
  const selectedDayBookings = bookings.filter(
    (b) => b.booking_date === selectedDateStr && ['APPROVED', 'PENDING'].includes(b.status)
  );

  const filteredRooms = rooms.filter((r) => {
    const matchSearch =
      r.name.toLowerCase().includes(searchRoom.toLowerCase()) ||
      (r.location || '').toLowerCase().includes(searchRoom.toLowerCase());
    const matchCat = selectedCategory === 'ALL' || r.category_id === selectedCategory;
    return matchSearch && matchCat;
  });

  const trackedBookings = bookings
    .filter((b) => {
      if (!trackQuery.trim()) return true;
      const q = trackQuery.toLowerCase().trim();
      return (
        b.id.toLowerCase().includes(q) ||
        b.borrower_name.toLowerCase().includes(q) ||
        b.department.toLowerCase().includes(q) ||
        b.whatsapp.includes(q) ||
        b.event_title.toLowerCase().includes(q)
      );
    })
    .slice()
    .reverse();

  const conflictInfo = getFormConflict();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white space-y-3">
        <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-slate-400">Memuat Jadwal &amp; Katalog Ruangan GII Holis...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-12">
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-20 shadow-md">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center font-bold text-lg text-white shadow">
              GII
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-400">
                GII Holis Connect • Fasilitas Gereja
              </span>
              <h1 className="font-bold text-base sm:text-lg leading-tight">
                Peminjaman &amp; Jadwal Ruangan
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs"
              title={darkMode ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
            >
              {darkMode ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} className="text-teal-400" />}
            </button>
            <button
              type="button"
              onClick={fetchAllData}
              className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs"
              title="Refresh Jadwal Terbaru"
            >
              <RefreshCw size={15} />
            </button>
            <button
              type="button"
              onClick={() => openBookingModal()}
              className="px-4 py-2.5 bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-teal-600/25 flex items-center gap-1.5 transition"
            >
              <Plus size={16} /> Ajukan Pinjam Ruangan
            </button>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 flex gap-4 text-xs font-bold border-t border-slate-800/80 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveView('EXPLORE')}
            className={`py-3 border-b-2 shrink-0 transition ${
              activeView === 'EXPLORE'
                ? 'border-teal-400 text-teal-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            📅 Kalender &amp; Daftar Ruangan
          </button>
          <button
            type="button"
            onClick={() => setActiveView('RECURRING')}
            className={`py-3 border-b-2 shrink-0 transition ${
              activeView === 'RECURRING'
                ? 'border-teal-400 text-teal-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            🔁 Jadwal Rutin Mingguan ({recurringBlocks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveView('STATUS')}
            className={`py-3 border-b-2 shrink-0 transition ${
              activeView === 'STATUS'
                ? 'border-teal-400 text-teal-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            🔍 Lacak Status Pengajuan ({bookings.length})
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-6 space-y-6">
        {activeView === 'EXPLORE' && (
          <>
            {/* KALENDER KETERSEDIAAN BULANAN */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                    <Calendar size={18} className="text-teal-600" />
                    Kalender Ketersediaan Ruangan
                  </h2>
                  <p className="text-xs text-slate-500">
                    Jadwal rutin mingguan (ungu) &amp; peminjaman acara (hijau/kuning) otomatis tampil di setiap tanggal.
                  </p>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setCalendarDate(new Date(year, month - 1, 1))}
                    className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="text-xs sm:text-sm font-bold text-slate-800 min-w-[130px] text-center">
                    {monthNames[month]} {year}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCalendarDate(new Date(year, month + 1, 1))}
                    className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 text-center text-[11px] font-bold text-slate-400 uppercase py-2 border-b border-slate-100">
                <span>Min</span><span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span>
              </div>

              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                {Array.from({ length: firstDay }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="h-16 sm:h-20 rounded-xl bg-slate-50/60" />
                ))}

                {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                  const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  const dow = new Date(year, month, day).getDay();
                  const dayRec = recurringBlocks.filter((r) => Number(r.day_of_week) === dow);
                  const dayItems = bookings.filter(
                    (b) => b.booking_date === dateStr && ['APPROVED', 'PENDING'].includes(b.status)
                  );
                  const approvedCount = dayItems.filter((b) => b.status === 'APPROVED').length;
                  const pendingCount = dayItems.filter((b) => b.status === 'PENDING').length;
                  const isToday = dateStr === todayStr;
                  const isSelected = dateStr === selectedDateStr;

                  return (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => setSelectedDateStr(dateStr)}
                      className={`h-16 sm:h-20 p-1.5 rounded-xl border text-left flex flex-col justify-between transition ${
                        isSelected
                          ? 'border-teal-600 ring-2 ring-teal-500/30 bg-teal-50/60'
                          : dayItems.length > 0 || dayRec.length > 0
                            ? 'bg-slate-50 border-slate-200 hover:border-teal-500'
                            : 'bg-white border-slate-200 hover:border-teal-400'
                      }`}
                    >
                      <div className="flex justify-between items-center w-full">
                        <span
                          className={`text-xs font-bold ${
                            isToday ? 'text-teal-700 underline' : 'text-slate-700'
                          }`}
                        >
                          {day}
                        </span>
                        {isToday && <span className="w-1.5 h-1.5 rounded-full bg-teal-600" />}
                      </div>

                      <div className="space-y-0.5 w-full overflow-hidden">
                        {dayRec.length > 0 && (
                          <div className="text-[9px] leading-tight px-1 py-0.5 rounded bg-indigo-600 text-white font-bold truncate">
                            {dayRec.length} Rutin
                          </div>
                        )}
                        {approvedCount > 0 && (
                          <div className="text-[9px] leading-tight px-1 py-0.5 rounded bg-emerald-600 text-white font-bold truncate">
                            {approvedCount} Terjadwal
                          </div>
                        )}
                        {pendingCount > 0 && (
                          <div className="text-[9px] leading-tight px-1 py-0.5 rounded bg-amber-500 text-white font-bold truncate">
                            {pendingCount} Proses
                          </div>
                        )}
                        {dayRec.length === 0 && dayItems.length === 0 && (
                          <span className="text-[10px] text-slate-300 hidden sm:inline">Kosong</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Detail Jadwal pada Tanggal Terpilih */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-700">
                    📌 Agenda Tanggal: <span className="text-teal-700">{DAYS_OF_WEEK[selectedDow]}, {selectedDateStr}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openBookingModal('', selectedDateStr)}
                    className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1 self-start sm:self-auto"
                  >
                    <Plus size={13} /> Pinjam Tanggal Ini
                  </button>
                </div>

                {selectedDayRecurring.length === 0 && selectedDayBookings.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Semua ruangan masih kosong seharian pada tanggal ini. Silakan ajukan peminjaman.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedDayRecurring.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 bg-indigo-50/80 rounded-xl border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-bold text-indigo-950 flex items-center gap-1.5">
                            <Repeat size={13} className="text-indigo-600" /> {r.title}
                          </div>
                          <div className="text-indigo-800 mt-0.5">
                            🚪 <strong>{r.room_name}</strong> • {r.department}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold px-2.5 py-1 rounded-lg bg-white text-indigo-900 border border-indigo-200">
                            {r.start_time} - {r.end_time} WIB
                          </span>
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-600 text-white">
                            Rutin Tiap {DAYS_OF_WEEK[r.day_of_week]}
                          </span>
                        </div>
                      </div>
                    ))}

                    {selectedDayBookings.map((b) => (
                      <div
                        key={b.id}
                        className="p-3 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{b.event_title}</div>
                          <div className="text-slate-500 mt-0.5">
                            🚪 <strong>{b.room_name}</strong> • 👤 {b.borrower_name} ({b.department})
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800">
                            {b.start_time} - {b.end_time} WIB
                          </span>
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                              b.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {b.status === 'APPROVED' ? 'Disetujui' : `Menunggu ${roomSettings.approver_name}`}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* KATALOG DAFTAR RUANGAN */}
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3 justify-between items-center">
                <div className="relative w-full sm:w-72">
                  <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    value={searchRoom}
                    onChange={(e) => setSearchRoom(e.target.value)}
                    placeholder="Cari nama ruangan atau lokasi..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('ALL')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition ${
                      selectedCategory === 'ALL'
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    Semua ({rooms.length})
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition ${
                        selectedCategory === cat.id
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredRooms.map((room) => {
                  const catObj = categories.find((c) => c.id === room.category_id);
                  const hasScheduleToday =
                    bookings.some(
                      (b) =>
                        b.room_id === room.id &&
                        b.booking_date === selectedDateStr &&
                        ['APPROVED', 'PENDING'].includes(b.status)
                    ) ||
                    recurringBlocks.some(
                      (r) => r.room_id === room.id && Number(r.day_of_week) === selectedDow
                    );

                  return (
                    <div
                      key={room.id}
                      className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="h-40 bg-slate-800 relative">
                          <img
                            src={
                              room.image_url ||
                              'https://images.unsplash.com/photo-1497366216548-37526070297c?w=600&auto=format&fit=crop&q=60'
                            }
                            alt={room.name}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-3 left-3 bg-slate-900/80 text-white text-[10px] font-bold px-2.5 py-1 rounded-full backdrop-blur-xs">
                            {catObj?.name || 'Ruangan Gereja'}
                          </span>
                          <span className="absolute top-3 right-3 bg-teal-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                            👥 {room.capacity} Org
                          </span>
                        </div>

                        <div className="p-4 space-y-3">
                          <div>
                            <h3 className="font-bold text-base text-slate-900">{room.name}</h3>
                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                              <MapPin size={12} className="text-rose-500" /> {room.location || 'Gedung GII Holis'}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {(room.facilities || []).map((fac, idx) => (
                              <span
                                key={idx}
                                className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium"
                              >
                                {fac}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="p-4 pt-0 space-y-2">
                        <div className="text-[11px] flex items-center justify-between border-t border-slate-100 pt-2.5">
                          <span className="text-slate-500">Status ({selectedDateStr}):</span>
                          <span
                            className={`font-bold ${
                              hasScheduleToday ? 'text-amber-600' : 'text-emerald-600'
                            }`}
                          >
                            {hasScheduleToday ? 'Ada Jadwal Terisi' : 'Kosong Seharian'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openBookingModal(room.id, selectedDateStr)}
                          className="w-full py-2.5 bg-teal-50 hover:bg-teal-600 text-teal-700 hover:text-white font-bold text-xs rounded-xl border border-teal-200 transition"
                        >
                          Ajukan Pinjam Ruangan Ini
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {activeView === 'RECURRING' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div>
              <h2 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <Repeat size={18} className="text-indigo-600" /> Jadwal Rutin Mingguan Gereja
              </h2>
              <p className="text-xs text-slate-500">
                Daftar jadwal pemakaian rutin setiap minggu/bulan/tahun yang otomatis dikunci agar tidak bertabrakan dengan kegiatan pelayanan rutin.
              </p>
            </div>

            {recurringBlocks.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Belum ada jadwal rutin mingguan yang dikunci oleh Admin.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {recurringBlocks.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/50 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-600 text-white font-bold text-[10px]">
                        Setiap Hari {DAYS_OF_WEEK[r.day_of_week]}
                      </span>
                      <span className="font-mono font-bold text-indigo-900">
                        {r.start_time} - {r.end_time} WIB
                      </span>
                    </div>
                    <div className="font-bold text-sm text-slate-900 pt-1">{r.title}</div>
                    <div className="text-slate-600">
                      🚪 <strong>{r.room_name}</strong> • {r.department}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeView === 'STATUS' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div>
              <h2 className="font-bold text-base text-slate-900">Lacak Status Pengajuan Peminjaman</h2>
              <p className="text-xs text-slate-500">
                Cari berdasarkan nama peminjam, komisi/divisi, nomor WhatsApp, atau kode booking.
              </p>
            </div>

            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="Ketik nama Anda, komisi (misal: Pemuda), atau kode BK-..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-teal-500"
              />
            </div>

            {trackedBookings.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Tidak ada data pengajuan yang cocok dengan pencarian Anda.
              </div>
            ) : (
              <div className="space-y-3">
                {trackedBookings.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-[11px] bg-slate-200 text-slate-800 px-2 py-0.5 rounded">
                          {b.id}
                        </span>
                        <span className="font-bold text-sm text-slate-900">{b.event_title}</span>
                      </div>
                      <div className="text-slate-600">
                        🚪 <strong>{b.room_name}</strong> • 📅 {b.booking_date} ({b.start_time} - {b.end_time} WIB)
                      </div>
                      <div className="text-slate-500">
                        👤 {b.borrower_name} — <span className="font-semibold">{b.department}</span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {b.status === 'APPROVED' && (
                        <span className="px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs border border-emerald-300">
                          ✅ Terjadwal / Disetujui
                        </span>
                      )}
                      {b.status === 'REJECTED' && (
                        <span className="px-3 py-1.5 rounded-full bg-rose-100 text-rose-800 font-bold text-xs border border-rose-300">
                          ❌ Ditolak
                        </span>
                      )}
                      {b.status === 'PENDING' && (
                        <span className="px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 font-bold text-xs border border-amber-300">
                          ⏳ Menunggu {roomSettings.approver_name}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* MODAL FORM PENGAJUAN PEMINJAMAN RUANGAN */}
      {showBookingModal && (
        <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-6">
            <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-400">
                  Formulir Peminjaman Fasilitas
                </span>
                <h3 className="font-bold text-sm sm:text-base">Ajukan Peminjaman Ruangan</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBookingModal(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X size={18} />
              </button>
            </div>

            {bookingSuccess ? (
              <div className="p-6 text-center space-y-4 text-xs">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle size={32} />
                </div>
                <div className="space-y-1">
                  <h4 className="font-bold text-base text-slate-900">
                    {bookingSuccess.status === 'APPROVED'
                      ? 'Peminjaman Ruangan Berhasil & Langsung Disetujui!'
                      : 'Permohonan Berhasil Dikirim!'}
                  </h4>
                  <p className="text-slate-500">
                    {bookingSuccess.status === 'APPROVED'
                      ? 'Slot ruangan Anda sudah otomatis dikunci pada tanggal & jam tersebut.'
                      : `Pengajuan peminjaman ruangan Anda sedang menunggu persetujuan ${roomSettings.approver_name}.`}
                  </p>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-left space-y-1.5">
                  <div>🔖 <strong>Kode Booking:</strong> <span className="font-mono font-bold text-teal-700">{bookingSuccess.id}</span></div>
                  <div>🚪 <strong>Ruangan:</strong> {bookingSuccess.room_name}</div>
                  <div>📋 <strong>Kegiatan:</strong> {bookingSuccess.event_title}</div>
                  <div>📅 <strong>Jadwal:</strong> {bookingSuccess.booking_date} ({bookingSuccess.start_time} - {bookingSuccess.end_time} WIB)</div>
                  <div>👤 <strong>Peminjam:</strong> {bookingSuccess.borrower_name} ({bookingSuccess.department})</div>
                  <div>
                    📌 <strong>Status:</strong>{' '}
                    <span className={`font-bold ${bookingSuccess.status === 'APPROVED' ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {bookingSuccess.status === 'APPROVED'
                        ? '✅ Langsung Disetujui (Auto-Approve)'
                        : `⏳ Menunggu Approval ${roomSettings.approver_name}`}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowBookingModal(false)}
                  className="w-full py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl"
                >
                  Selesai &amp; Kembali ke Jadwal
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitBooking} className="p-5 sm:p-6 space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Pilih Ruangan *</label>
                  <select
                    required
                    value={formData.roomId}
                    onChange={(e) => setFormData({ ...formData, roomId: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-semibold text-slate-800"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} (Kapasitas {r.capacity} Org)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nama Peminjam *</label>
                    <input
                      required
                      type="text"
                      value={formData.borrowerName}
                      onChange={(e) => setFormData({ ...formData, borrowerName: e.target.value })}
                      placeholder="Contoh: Joshua Merian"
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Komisi / Pelayanan *</label>
                    <input
                      required
                      type="text"
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      placeholder="Contoh: Komisi Pemuda / Majelis"
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">No. WhatsApp Aktif *</label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 font-bold text-teal-700 select-none">+62</span>
                    <input
                      required
                      type="text"
                      inputMode="numeric"
                      value={formData.whatsapp}
                      onChange={handlePhoneChange}
                      placeholder="8123456789"
                      className="w-full pl-12 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono"
                    />
                  </div>
                  {phoneError && <p className="text-rose-600 text-[10px] mt-1 font-medium">{phoneError}</p>}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Kegiatan / Agenda *</label>
                  <input
                    required
                    type="text"
                    value={formData.eventTitle}
                    onChange={(e) => setFormData({ ...formData, eventTitle: e.target.value })}
                    placeholder="Contoh: Latihan Musik Ibadah Minggu / Rapat Panitia"
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tanggal *</label>
                    <input
                      required
                      type="date"
                      value={formData.bookingDate}
                      onChange={(e) => setFormData({ ...formData, bookingDate: e.target.value })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Jam Mulai *</label>
                    <input
                      required
                      type="time"
                      value={formData.startTime}
                      onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Jam Selesai *</label>
                    <input
                      required
                      type="time"
                      value={formData.endTime}
                      onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>

                {/* NOTIFIKASI CEK BENTROK REAL-TIME */}
                {conflictInfo && (
                  <div
                    className={`p-3 rounded-xl border flex items-start gap-2.5 text-[11px] ${
                      conflictInfo.isExact
                        ? 'bg-rose-50 border-rose-300 text-rose-800'
                        : 'bg-amber-50 border-amber-300 text-amber-800'
                    }`}
                  >
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <div>
                      {conflictInfo.isExact ? (
                        conflictInfo.isRecurring ? (
                          <>
                            <strong className="block">⛔ Jadwal Rutin Mingguan Gereja!</strong>
                            <span>
                              Ruangan ini sudah dikunci rutin setiap hari{' '}
                              <strong>{DAYS_OF_WEEK[conflictInfo.item.day_of_week]}</strong> jam{' '}
                              <strong>
                                {conflictInfo.item.start_time} - {conflictInfo.item.end_time} WIB
                              </strong>{' '}
                              untuk <em>{conflictInfo.item.title}</em>.
                            </span>
                          </>
                        ) : (
                          <>
                            <strong className="block">⛔ Jadwal Bentrok!</strong>
                            <span>
                              Ruangan ini sudah terpakai pada jam{' '}
                              <strong>
                                {conflictInfo.item.start_time} - {conflictInfo.item.end_time} WIB
                              </strong>{' '}
                              untuk kegiatan <em>{conflictInfo.item.event_title}</em> ({conflictInfo.item.department}).
                            </span>
                          </>
                        )
                      ) : (
                        <>
                          <strong className="block">ℹ️ Info Jadwal Lain di Hari Ini:</strong>
                          <span>
                            Terjadwal: {conflictInfo.notices.join(' | ')}. Pastikan jam Anda tidak bertabrakan.
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kebutuhan Perlengkapan / Catatan (Opsional)</label>
                  <textarea
                    rows={2}
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Contoh: Butuh 2 mic wireless, AC dinyalakan 30 menit sebelumnya..."
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowBookingModal(false)}
                    className="px-4 py-2.5 border border-slate-300 rounded-xl font-semibold text-slate-600"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || Boolean(conflictInfo?.isExact) || Boolean(phoneError)}
                    className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl shadow disabled:opacity-50"
                  >
                    {submitting
                      ? 'Memproses...'
                      : roomSettings.require_approval
                        ? 'Kirim Permohonan'
                        : 'Booking Sekarang'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
