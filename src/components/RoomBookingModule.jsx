import React, { useState, useEffect } from 'react';
import {
  Calendar, Plus, Search, Trash2, Edit, Copy, ExternalLink, Repeat,
  RefreshCw, MessageSquare, CheckCircle, XCircle, ShieldCheck, Save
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

const buildRoomWaConfirmLink = (booking, approverName = 'Ko Randy') => {
  const cleanPhone = String(booking.whatsapp || '').replace(/\D/g, '');
  const statusLabel =
    booking.status === 'APPROVED'
      ? '✅ *DISETUJUI*'
      : booking.status === 'REJECTED'
        ? '❌ *DITOLAK / TIDAK TERSEDIA*'
        : `⏳ *MENUNGGU PERSETUJUAN (${approverName.toUpperCase()})*`;

  const msg = [
    `Shalom *${booking.borrower_name}* (${booking.department}),`,
    ``,
    `Berikut informasi status peminjaman ruangan di *GII Hok Im Tong Holis*:`,
    `• *Kode Booking:* ${booking.id}`,
    `• *Ruangan:* ${booking.room_name}`,
    `• *Kegiatan:* ${booking.event_title}`,
    `• *Tanggal:* ${booking.booking_date}`,
    `• *Waktu:* ${booking.start_time} - ${booking.end_time} WIB`,
    `• *Status:* ${statusLabel}`,
    ``,
    booking.status === 'APPROVED'
      ? `Silakan gunakan ruangan sesuai jadwal & mohon menjaga kebersihan serta ketertiban fasilitas gereja. Tuhan Yesus memberkati!`
      : `Mohon hubungi sekretariat apabila ingin menjadwalkan ulang ke waktu atau ruangan lain. Terima kasih.`,
  ].join('\n');

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
};

export default function RoomBookingModule({ supabase, showToast }) {
  const [activeSubTab, setActiveSubTab] = useState('BOOKINGS'); // BOOKINGS | RECURRING | ROOMS
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  const [categories, setCategories] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [recurringBlocks, setRecurringBlocks] = useState([]);

  // Pengaturan Saklar Approval & Kontak Approver (Ko Randy)
  const [roomSettings, setRoomSettings] = useState({
    require_approval: false,
    approver_name: 'Ko Randy',
    approver_whatsapp: '6289685393021',
    approver_email: '',
  });
  const [togglingApproval, setTogglingApproval] = useState(false);
  const [savingContact, setSavingContact] = useState(false);

  // Filter Bookings
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchBooking, setSearchBooking] = useState('');

  // Modal Tambah / Edit Ruangan
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [roomForm, setRoomForm] = useState({
    name: '',
    category_id: 'CAT-1',
    location: '',
    capacity: 25,
    facilitiesText: 'AC, Sound System, Wi-Fi',
    image_url: '',
  });

  // Modal Tambah Jadwal Rutin Mingguan
  const [showRecurringModal, setShowRecurringModal] = useState(false);
  const [recurringForm, setRecurringForm] = useState({
    room_id: '',
    day_of_week: 0,
    start_time: '06:00',
    end_time: '13:00',
    title: '',
    department: 'Jadwal Rutin Gereja',
  });

  // Modal Tambah Booking Manual oleh Admin
  const [showAdminBookModal, setShowAdminBookModal] = useState(false);
  const [adminBookForm, setAdminBookForm] = useState({
    room_id: '',
    borrower_name: '',
    department: '',
    whatsapp: '',
    event_title: '',
    booking_date: getTodayString(0),
    start_time: '09:00',
    end_time: '11:00',
    notes: '',
  });

  const removeOldStorageFile = async (publicUrl) => {
    if (!publicUrl || !publicUrl.includes('/storage/v1/object/public/event-assets/')) return;
    try {
      const storagePath = decodeURIComponent(
        publicUrl.split('/storage/v1/object/public/event-assets/')[1].split('?')[0]
      );
      if (storagePath) {
        await supabase.storage.from('event-assets').remove([storagePath]);
      }
    } catch (err) {
      console.warn('Gagal menghapus file lama di storage:', err);
    }
  };

  const fetchAllRoomData = async () => {
    setLoading(true);

    // Auto-cleanup: Hapus riwayat peminjaman yang sudah lewat > 30 hari (jadwal rutin & master ruangan aman)
    const cutoffDate = getTodayString(-30);
    await supabase.from('room_bookings').delete().lt('booking_date', cutoffDate);

    const [catRes, roomRes, bookRes, recRes, setRes] = await Promise.all([
      supabase.from('room_categories').select('*').order('name', { ascending: true }),
      supabase.from('rooms').select('*').order('name', { ascending: true }),
      supabase.from('room_bookings').select('*').order('booking_date', { ascending: false }),
      supabase.from('room_recurring_blocks').select('*').order('day_of_week', { ascending: true }),
      supabase.from('room_settings').select('*').eq('id', 'GLOBAL').maybeSingle(),
    ]);

    if (catRes.data) setCategories(catRes.data);
    if (roomRes.data) {
      setRooms(roomRes.data);
      if (roomRes.data.length > 0) {
        setRecurringForm((prev) => ({ ...prev, room_id: prev.room_id || roomRes.data[0].id }));
        setAdminBookForm((prev) => ({ ...prev, room_id: prev.room_id || roomRes.data[0].id }));
      }
    }
    if (bookRes.data) setBookings(bookRes.data);
    if (recRes.data) setRecurringBlocks(recRes.data);
    if (setRes.data) {
      setRoomSettings({
        require_approval: Boolean(setRes.data.require_approval),
        approver_name: setRes.data.approver_name || 'Ko Randy',
        approver_whatsapp: setRes.data.approver_whatsapp || '6289685393021',
        approver_email: setRes.data.approver_email || '',
      });
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchAllRoomData();
  }, []);

  const publicRoomUrl = `${window.location.origin}/#/rooms`;

  // ==========================================
  // HANDLER: SAKLAR ON/OFF & KONTAK APPROVER
  // ==========================================
  const handleToggleApprovalMode = async () => {
    if (togglingApproval) return;
    const nextValue = !roomSettings.require_approval;
    setTogglingApproval(true);

    const { error } = await supabase
      .from('room_settings')
      .upsert([
        {
          id: 'GLOBAL',
          require_approval: nextValue,
          approver_name: roomSettings.approver_name || 'Ko Randy',
          approver_whatsapp: roomSettings.approver_whatsapp || '6289685393021',
          approver_email: roomSettings.approver_email || '',
          updated_at: new Date().toISOString(),
        },
      ]);

    setTogglingApproval(false);

    if (error) {
      showToast(`Gagal mengubah mode approval: ${error.message}`, 'error');
    } else {
      setRoomSettings((prev) => ({ ...prev, require_approval: nextValue }));
      showToast(
        nextValue
          ? `Mode Approval ON: Pengajuan baru kini dikirim ke WA & Email ${roomSettings.approver_name}.`
          : 'Mode Auto-Approve ON: Pengajuan yang tidak bentrok langsung disetujui otomatis!'
      );
    }
  };

  const handleSaveApproverContact = async (e) => {
    e.preventDefault();
    setSavingContact(true);
    let cleanWa = String(roomSettings.approver_whatsapp || '').replace(/\D/g, '');
    if (cleanWa.startsWith('0')) cleanWa = `62${cleanWa.slice(1)}`;
    else if (cleanWa && !cleanWa.startsWith('62')) cleanWa = `62${cleanWa}`;

    const { error } = await supabase
      .from('room_settings')
      .upsert([
        {
          id: 'GLOBAL',
          require_approval: roomSettings.require_approval,
          approver_name: roomSettings.approver_name.trim() || 'Ko Randy',
          approver_whatsapp: cleanWa,
          approver_email: roomSettings.approver_email.trim(),
          updated_at: new Date().toISOString(),
        },
      ]);

    setSavingContact(false);

    if (error) {
      showToast(`Gagal menyimpan kontak approver: ${error.message}`, 'error');
    } else {
      setRoomSettings((prev) => ({ ...prev, approver_whatsapp: cleanWa }));
      showToast(`Kontak ${roomSettings.approver_name} berhasil disimpan!`);
    }
  };

  // ==========================================
  // HANDLER: APPROVAL & BOOKING HARIAN
  // ==========================================
  const handleUpdateBookingStatus = async (booking, newStatus) => {
    if (newStatus === 'APPROVED') {
      const dow = getDayOfWeekFromDateStr(booking.booking_date);
      const recConflict = recurringBlocks.find(
        (r) =>
          r.is_active &&
          r.room_id === booking.room_id &&
          Number(r.day_of_week) === dow &&
          booking.start_time < r.end_time &&
          booking.end_time > r.start_time
      );
      if (recConflict) {
        showToast(
          `Gagal menyetujui! Bentrok dengan jadwal rutin "${recConflict.title}" (${recConflict.start_time}-${recConflict.end_time}).`,
          'error'
        );
        return;
      }

      const bookConflict = bookings.find(
        (b) =>
          b.id !== booking.id &&
          b.room_id === booking.room_id &&
          b.booking_date === booking.booking_date &&
          b.status === 'APPROVED' &&
          booking.start_time < b.end_time &&
          booking.end_time > b.start_time
      );
      if (bookConflict) {
        showToast(
          `Gagal menyetujui! Bentrok dengan "${bookConflict.event_title}" yang sudah disetujui.`,
          'error'
        );
        return;
      }
    }

    setSaving(true);
    const { error } = await supabase
      .from('room_bookings')
      .update({ status: newStatus })
      .eq('id', booking.id);
    setSaving(false);

    if (error) {
      showToast(`Gagal memperbarui status: ${error.message}`, 'error');
    } else {
      const updatedBooking = { ...booking, status: newStatus };
      setBookings((prev) =>
        prev.map((b) => (b.id === booking.id ? updatedBooking : b))
      );

      // Kirim WA konfirmasi otomatis ke nomor peminjam via Fonnte LEVIN
      fetch('/api/notify-room-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'DECISION',
          booking: updatedBooking,
          approverName: roomSettings.approver_name || 'Ko Randy',
          publicUrl: publicRoomUrl,
        }),
      }).catch((err) => console.warn('Notif decision error:', err));

      showToast(
        newStatus === 'APPROVED'
          ? `Disetujui! Notifikasi WA otomatis terkirim ke ${booking.borrower_name}.`
          : `Ditolak! Notifikasi WA otomatis terkirim ke ${booking.borrower_name}.`
      );
    }
  };

  const handleDeleteBooking = async (id, title) => {
    if (!window.confirm(`Hapus data peminjaman "${title}"?`)) return;
    const { error } = await supabase.from('room_bookings').delete().eq('id', id);
    if (error) {
      showToast(`Gagal menghapus: ${error.message}`, 'error');
    } else {
      showToast('Data peminjaman berhasil dihapus.');
      setBookings((prev) => prev.filter((b) => b.id !== id));
    }
  };

  const handleAdminCreateBooking = async (e) => {
    e.preventDefault();
    if (adminBookForm.start_time >= adminBookForm.end_time) {
      showToast('Jam selesai harus lebih akhir dari jam mulai.', 'error');
      return;
    }

    const selectedRoom = rooms.find((r) => r.id === adminBookForm.room_id);
    let cleanPhone = adminBookForm.whatsapp.replace(/\D/g, '');
    if (cleanPhone.startsWith('0')) cleanPhone = `62${cleanPhone.slice(1)}`;
    else if (!cleanPhone.startsWith('62')) cleanPhone = `62${cleanPhone}`;

    setSaving(true);
    const payload = {
      id: `BK-${Math.floor(100000 + Math.random() * 900000)}`,
      room_id: adminBookForm.room_id,
      room_name: selectedRoom?.name || 'Ruangan GII Holis',
      borrower_name: adminBookForm.borrower_name.trim(),
      department: adminBookForm.department.trim() || 'Sekretariat',
      whatsapp: `+${cleanPhone}`,
      event_title: adminBookForm.event_title.trim(),
      booking_date: adminBookForm.booking_date,
      start_time: adminBookForm.start_time,
      end_time: adminBookForm.end_time,
      status: 'APPROVED',
      notes: adminBookForm.notes.trim(),
    };

    const { error } = await supabase.from('room_bookings').insert([payload]);
    setSaving(false);

    if (error) {
      showToast(`Gagal menambah peminjaman: ${error.message}`, 'error');
    } else {
      showToast('Jadwal peminjaman berhasil ditambahkan & langsung disetujui!');
      setShowAdminBookModal(false);
      setAdminBookForm({
        room_id: rooms[0]?.id || '',
        borrower_name: '',
        department: '',
        whatsapp: '',
        event_title: '',
        booking_date: getTodayString(0),
        start_time: '09:00',
        end_time: '11:00',
        notes: '',
      });
      fetchAllRoomData();
    }
  };

  // ==========================================
  // HANDLER: JADWAL RUTIN MINGGUAN (RECURRING)
  // ==========================================
  const handleCreateRecurring = async (e) => {
    e.preventDefault();
    if (recurringForm.start_time >= recurringForm.end_time) {
      showToast('Jam selesai harus lebih akhir dari jam mulai.', 'error');
      return;
    }

    const selectedRoom = rooms.find((r) => r.id === recurringForm.room_id);
    setSaving(true);
    const payload = {
      id: `REC-${Date.now()}`,
      room_id: recurringForm.room_id,
      room_name: selectedRoom?.name || 'Ruangan GII Holis',
      day_of_week: Number(recurringForm.day_of_week),
      start_time: recurringForm.start_time,
      end_time: recurringForm.end_time,
      title: recurringForm.title.trim(),
      department: recurringForm.department.trim() || 'Jadwal Rutin Gereja',
      is_active: true,
    };

    const { error } = await supabase.from('room_recurring_blocks').insert([payload]);
    setSaving(false);

    if (error) {
      showToast(`Gagal menyimpan jadwal rutin: ${error.message}`, 'error');
    } else {
      showToast(
        `Jadwal rutin setiap hari ${DAYS_OF_WEEK[payload.day_of_week]} berhasil dikunci!`
      );
      setShowRecurringModal(false);
      setRecurringForm({
        room_id: rooms[0]?.id || '',
        day_of_week: 0,
        start_time: '06:00',
        end_time: '13:00',
        title: '',
        department: 'Jadwal Rutin Gereja',
      });
      fetchAllRoomData();
    }
  };

  const handleDeleteRecurring = async (id, title) => {
    if (!window.confirm(`Hapus jadwal rutin "${title}"? Setelah dihapus, jam ini akan terbuka kembali untuk umum.`)) return;
    const { error } = await supabase.from('room_recurring_blocks').delete().eq('id', id);
    if (error) {
      showToast(`Gagal menghapus jadwal rutin: ${error.message}`, 'error');
    } else {
      showToast('Jadwal rutin berhasil dihapus.');
      setRecurringBlocks((prev) => prev.filter((r) => r.id !== id));
    }
  };

  // ==========================================
  // HANDLER: KELOLA MASTER RUANGAN + AUTO-CLEANUP STORAGE
  // ==========================================
  const handleUploadRoomImage = async (file) => {
    if (!file) return;
    setUploadingImg(true);
    try {
      const ext = file.name.split('.').pop();
      const filePath = `rooms/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error } = await supabase.storage
        .from('event-assets')
        .upload(filePath, file, { upsert: true });

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from('event-assets')
        .getPublicUrl(filePath);

      if (roomForm.image_url && roomForm.image_url !== urlData.publicUrl) {
        await removeOldStorageFile(roomForm.image_url);
      }

      setRoomForm((prev) => ({ ...prev, image_url: urlData.publicUrl }));
      showToast('Foto ruangan berhasil diunggah!');
    } catch (err) {
      showToast(`Gagal upload foto: ${err.message}`, 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const openCreateRoomModal = () => {
    setEditingRoomId(null);
    setRoomForm({
      name: '',
      category_id: categories[0]?.id || 'CAT-1',
      location: '',
      capacity: 30,
      facilitiesText: 'AC, Sound System, Wi-Fi',
      image_url: '',
    });
    setShowRoomModal(true);
  };

  const openEditRoomModal = (room) => {
    setEditingRoomId(room.id);
    setRoomForm({
      name: room.name,
      category_id: room.category_id || categories[0]?.id || 'CAT-1',
      location: room.location || '',
      capacity: room.capacity || 20,
      facilitiesText: (room.facilities || []).join(', '),
      image_url: room.image_url || '',
    });
    setShowRoomModal(true);
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();
    setSaving(true);
    const facilitiesArr = roomForm.facilitiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      name: roomForm.name.trim(),
      category_id: roomForm.category_id,
      location: roomForm.location.trim(),
      capacity: parseInt(roomForm.capacity, 10) || 10,
      facilities: facilitiesArr,
      image_url: roomForm.image_url.trim() || null,
      is_active: true,
    };

    if (editingRoomId) {
      const { error } = await supabase.from('rooms').update(payload).eq('id', editingRoomId);
      setSaving(false);
      if (error) showToast(`Gagal update ruangan: ${error.message}`, 'error');
      else {
        showToast(`Ruangan "${payload.name}" berhasil diperbarui!`);
        setShowRoomModal(false);
        fetchAllRoomData();
      }
    } else {
      const { error } = await supabase
        .from('rooms')
        .insert([{ id: `RM-${Date.now()}`, ...payload }]);
      setSaving(false);
      if (error) showToast(`Gagal menambah ruangan: ${error.message}`, 'error');
      else {
        showToast(`Ruangan "${payload.name}" berhasil ditambahkan!`);
        setShowRoomModal(false);
        fetchAllRoomData();
      }
    }
  };

  const handleDeleteRoom = async (room) => {
    if (!window.confirm(`Hapus ruangan "${room.name}"? Semua jadwal terkait ruangan ini juga akan terhapus.`)) return;
    await removeOldStorageFile(room.image_url);
    const { error } = await supabase.from('rooms').delete().eq('id', room.id);
    if (error) showToast(`Gagal menghapus ruangan: ${error.message}`, 'error');
    else {
      showToast(`Ruangan "${room.name}" berhasil dihapus.`);
      fetchAllRoomData();
    }
  };

  const pendingCount = bookings.filter((b) => b.status === 'PENDING').length;

  const filteredBookings = bookings.filter((b) => {
    const matchStatus = statusFilter === 'ALL' || b.status === statusFilter;
    const q = searchBooking.toLowerCase();
    const matchQuery =
      b.borrower_name.toLowerCase().includes(q) ||
      b.department.toLowerCase().includes(q) ||
      b.event_title.toLowerCase().includes(q) ||
      b.room_name.toLowerCase().includes(q) ||
      b.id.toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });
  return (
    <div className="space-y-6">
      {/* HEADER & TOMBOL LINK PUBLIK */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-base text-slate-900">Manajemen Peminjaman Ruangan</h3>
            {pendingCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                {pendingCount} Menunggu Approval
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola persetujuan peminjaman komisi, jadwal rutin mingguan, dan daftar ruangan GII Holis
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchAllRoomData}
            className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 text-xs font-semibold"
            title="Refresh Data"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(publicRoomUrl);
              showToast(`Link Peminjaman Publik disalin: ${publicRoomUrl}`);
            }}
            className="px-3 py-2 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg text-xs font-bold flex items-center gap-1.5"
          >
            <Copy size={14} /> Salin Link Publik (#/rooms)
          </button>

          <button
            type="button"
            onClick={() => {
              window.location.hash = '#/rooms';
            }}
            className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
          >
            <ExternalLink size={14} /> Buka Halaman Publik
          </button>
        </div>
      </div>

      {/* SAKLAR ON/OFF MODE APPROVAL & KONTAK KO RANDY */}
      <div
        className={`p-4 rounded-xl border space-y-4 transition ${
          roomSettings.require_approval
            ? 'bg-amber-50/80 border-amber-300'
            : 'bg-emerald-50/80 border-emerald-300'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`p-2 rounded-lg shrink-0 ${
                roomSettings.require_approval
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              <ShieldCheck size={20} />
            </div>
            <div className="text-xs">
              <div className="font-bold text-slate-900 flex items-center gap-2">
                <span>Mode Persetujuan ({roomSettings.approver_name})</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    roomSettings.require_approval
                      ? 'bg-amber-200 text-amber-900'
                      : 'bg-emerald-200 text-emerald-900'
                  }`}
                >
                  {roomSettings.require_approval ? 'ON • Wajib Approval' : 'OFF • Auto-Approve'}
                </span>
              </div>
              <p className="text-slate-600 mt-0.5 leading-relaxed">
                {roomSettings.require_approval
                  ? `Pengajuan baru otomatis dikirim ke WA & Email ${roomSettings.approver_name}, lalu menunggu persetujuan di dashboard.`
                  : `Pengajuan yang tidak bentrok langsung disetujui & WA konfirmasi otomatis dikirim ke peminjam (+ info ke ${roomSettings.approver_name}).`}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={togglingApproval}
            onClick={handleToggleApprovalMode}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs shrink-0 transition shadow-sm ${
              roomSettings.require_approval
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            } disabled:opacity-50`}
          >
            {togglingApproval
              ? 'Menyimpan...'
              : roomSettings.require_approval
                ? 'Matikan Approval (Set Auto-Approve)'
                : `Aktifkan Wajib Approval ${roomSettings.approver_name}`}
          </button>
        </div>

        {/* FORM KONTAK PENERIMA NOTIFIKASI APPROVAL (KO RANDY) */}
        <form
          onSubmit={handleSaveApproverContact}
          className="pt-3 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end text-xs"
        >
          <div>
            <label className="block font-bold text-slate-700 mb-1">Nama Approver</label>
            <input
              type="text"
              value={roomSettings.approver_name}
              onChange={(e) => setRoomSettings({ ...roomSettings, approver_name: e.target.value })}
              placeholder="Ko Randy"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">No. WA Approver (Fonnte)</label>
            <input
              type="text"
              value={roomSettings.approver_whatsapp}
              onChange={(e) => setRoomSettings({ ...roomSettings, approver_whatsapp: e.target.value })}
              placeholder="6289685393021"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Email Cadangan (Opsional)</label>
            <input
              type="email"
              value={roomSettings.approver_email}
              onChange={(e) => setRoomSettings({ ...roomSettings, approver_email: e.target.value })}
              placeholder="korandy@giiholis.org"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={savingContact}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Save size={14} /> {savingContact ? 'Menyimpan...' : 'Simpan Kontak'}
          </button>
        </form>
      </div>

      {/* SUB-TABS NAVIGATION */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveSubTab('BOOKINGS')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeSubTab === 'BOOKINGS'
              ? 'bg-teal-600 text-white shadow'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          📋 Permohonan Peminjaman ({bookings.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('RECURRING')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeSubTab === 'RECURRING'
              ? 'bg-indigo-600 text-white shadow'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          🔁 Jadwal Rutin Mingguan ({recurringBlocks.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('ROOMS')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeSubTab === 'ROOMS'
              ? 'bg-slate-900 text-white shadow'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          🚪 Kelola Daftar Ruangan ({rooms.length})
        </button>
      </div>

      {/* ======================================================== */}
      {/* SUB-TAB 1: PERMOHONAN PEMINJAMAN & APPROVAL */}
      {/* ======================================================== */}
      {activeSubTab === 'BOOKINGS' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'ALL', label: 'Semua' },
                { key: 'PENDING', label: `Menunggu (${pendingCount})` },
                { key: 'APPROVED', label: 'Disetujui' },
                { key: 'REJECTED', label: 'Ditolak' },
              ].map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setStatusFilter(st.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    statusFilter === st.key
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={searchBooking}
                  onChange={(e) => setSearchBooking(e.target.value)}
                  placeholder="Cari nama, komisi, ruangan..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowAdminBookModal(true)}
                className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-lg flex items-center gap-1 shrink-0"
              >
                <Plus size={14} /> Input Jadwal
              </button>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-xs text-slate-500 bg-white rounded-xl border border-slate-200">
              Memuat daftar peminjaman ruangan...
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">
              Belum ada data peminjaman pada filter ini. (Riwayat lewat 30 hari otomatis dibersihkan).
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBookings.map((b) => (
                <div
                  key={b.id}
                  className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                        {b.id}
                      </span>
                      <span className="font-bold text-sm text-slate-900">{b.event_title}</span>
                      {b.status === 'APPROVED' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                          ✅ Disetujui
                        </span>
                      )}
                      {b.status === 'REJECTED' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">
                          ❌ Ditolak
                        </span>
                      )}
                      {b.status === 'PENDING' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                          ⏳ Menunggu {roomSettings.approver_name}
                        </span>
                      )}
                    </div>

                    <div className="text-slate-700 font-medium">
                      🚪 <strong>{b.room_name}</strong> • 📅 <strong>{b.booking_date}</strong> ({b.start_time} - {b.end_time} WIB)
                    </div>

                    <div className="text-slate-500">
                      👤 {b.borrower_name} (<strong>{b.department}</strong>) • 📱 {b.whatsapp}
                    </div>

                    {b.notes && (
                      <div className="text-[11px] text-slate-500 italic bg-slate-50 px-2.5 py-1 rounded border border-slate-100">
                        Catatan: {b.notes}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {b.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleUpdateBookingStatus(b, 'APPROVED')}
                          className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg flex items-center gap-1"
                        >
                          <CheckCircle size={14} /> Setujui
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleUpdateBookingStatus(b, 'REJECTED')}
                          className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg flex items-center gap-1"
                        >
                          <XCircle size={14} /> Tolak
                        </button>
                      </>
                    )}

                    <a
                      href={buildRoomWaConfirmLink(b, roomSettings.approver_name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold rounded-lg flex items-center gap-1"
                      title="Kirim Konfirmasi Status Manual ke WhatsApp Peminjam"
                    >
                      <MessageSquare size={14} /> WA Manual
                    </a>

                    <button
                      type="button"
                      onClick={() => handleDeleteBooking(b.id, b.event_title)}
                      className="p-2 bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 rounded-lg"
                      title="Hapus Jadwal"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 2: JADWAL RUTIN MINGGUAN (RECURRING BLOCKS) */}
      {/* ======================================================== */}
      {activeSubTab === 'RECURRING' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Repeat size={16} className="text-indigo-600" /> Jadwal Rutin Mingguan (Kunci Permanen)
              </h4>
              <p className="text-xs text-slate-500">
                Hari &amp; jam yang dikunci di sini otomatis tertutup di kalender setiap minggu/bulan/tahun dan tidak pernah dihapus oleh auto-cleanup.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRecurringModal(true)}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 shrink-0"
            >
              <Plus size={15} /> Tambah Jadwal Rutin
            </button>
          </div>

          {recurringBlocks.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">
              Belum ada jadwal rutin mingguan. Klik &quot;Tambah Jadwal Rutin&quot; untuk mengunci jadwal ibadah/komisi rutin.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recurringBlocks.map((r) => (
                <div
                  key={r.id}
                  className="bg-white p-4 rounded-xl border border-indigo-200 shadow-sm flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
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
                  <button
                    type="button"
                    onClick={() => handleDeleteRecurring(r.id, r.title)}
                    className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg"
                    title="Hapus Jadwal Rutin"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 3: KELOLA DAFTAR RUANGAN */}
      {/* ======================================================== */}
      {activeSubTab === 'ROOMS' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-sm text-slate-900">Daftar Ruangan &amp; Fasilitas Gereja</h4>
              <p className="text-xs text-slate-500">
                Tambah atau ubah informasi ruangan (foto lama otomatis terhapus dari storage saat diganti).
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateRoomModal}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 shrink-0"
            >
              <Plus size={15} /> Tambah Ruangan
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {rooms.map((room) => (
              <div
                key={room.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm flex flex-col justify-between text-xs"
              >
                <div>
                  <div className="h-36 bg-slate-800 relative">
                    <img
                      src={
                        room.image_url ||
                        'https://images.unsplash.com/photo-1497366216548-37526070297c?w=600&auto=format&fit=crop&q=60'
                      }
                      alt={room.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2.5 right-2.5 bg-slate-900/80 text-white px-2.5 py-0.5 rounded-full text-[10px] font-bold">
                      👥 {room.capacity} Org
                    </span>
                  </div>
                  <div className="p-4 space-y-2">
                    <h5 className="font-bold text-sm text-slate-900">{room.name}</h5>
                    <p className="text-slate-500">📍 {room.location || 'Gedung GII Holis'}</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {(room.facilities || []).map((f, i) => (
                        <span key={i} className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px]">
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-4 pt-0 flex gap-2">
                  <button
                    type="button"
                    onClick={() => openEditRoomModal(room)}
                    className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg flex items-center justify-center gap-1"
                  >
                    <Edit size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRoom(room)}
                    className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg"
                    title="Hapus Ruangan"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 1: INPUT JADWAL MANUAL OLEH ADMIN */}
      {/* ======================================================== */}
      {showAdminBookModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">Input Jadwal Peminjaman (Langsung Disetujui)</h3>
              <button onClick={() => setShowAdminBookModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleAdminCreateBooking} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Pilih Ruangan *</label>
                <select
                  required
                  value={adminBookForm.room_id}
                  onChange={(e) => setAdminBookForm({ ...adminBookForm, room_id: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-semibold"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Peminjam *</label>
                  <input required type="text" value={adminBookForm.borrower_name} onChange={(e) => setAdminBookForm({ ...adminBookForm, borrower_name: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Komisi / Pelayanan *</label>
                  <input required type="text" value={adminBookForm.department} onChange={(e) => setAdminBookForm({ ...adminBookForm, department: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">No. WhatsApp *</label>
                  <input required type="text" placeholder="0812..." value={adminBookForm.whatsapp} onChange={(e) => setAdminBookForm({ ...adminBookForm, whatsapp: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Kegiatan *</label>
                  <input required type="text" value={adminBookForm.event_title} onChange={(e) => setAdminBookForm({ ...adminBookForm, event_title: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal *</label>
                  <input required type="date" value={adminBookForm.booking_date} onChange={(e) => setAdminBookForm({ ...adminBookForm, booking_date: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mulai *</label>
                  <input required type="time" value={adminBookForm.start_time} onChange={(e) => setAdminBookForm({ ...adminBookForm, start_time: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Selesai *</label>
                  <input required type="time" value={adminBookForm.end_time} onChange={(e) => setAdminBookForm({ ...adminBookForm, end_time: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setShowAdminBookModal(false)} className="px-4 py-2 border rounded-lg text-slate-600">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 bg-teal-600 text-white font-bold rounded-lg">
                  {saving ? 'Menyimpan...' : 'Simpan & Setujui'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: TAMBAH JADWAL RUTIN MINGGUAN */}
      {/* ======================================================== */}
      {showRecurringModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-indigo-900 text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">Kunci Jadwal Rutin Mingguan</h3>
              <button onClick={() => setShowRecurringModal(false)} className="text-indigo-300 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleCreateRecurring} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Pilih Ruangan *</label>
                <select
                  required
                  value={recurringForm.room_id}
                  onChange={(e) => setRecurringForm({ ...recurringForm, room_id: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-semibold"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Setiap Hari *</label>
                <select
                  required
                  value={recurringForm.day_of_week}
                  onChange={(e) => setRecurringForm({ ...recurringForm, day_of_week: Number(e.target.value) })}
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-semibold"
                >
                  {DAYS_OF_WEEK.map((dayName, idx) => (
                    <option key={idx} value={idx}>Setiap Hari {dayName}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Jam Mulai *</label>
                  <input required type="time" value={recurringForm.start_time} onChange={(e) => setRecurringForm({ ...recurringForm, start_time: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Jam Selesai *</label>
                  <input required type="time" value={recurringForm.end_time} onChange={(e) => setRecurringForm({ ...recurringForm, end_time: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nama Kegiatan Rutin *</label>
                <input required type="text" placeholder="Contoh: Kebaktian Umum Minggu 1 & 2" value={recurringForm.title} onChange={(e) => setRecurringForm({ ...recurringForm, title: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Penanggung Jawab / Komisi</label>
                <input type="text" value={recurringForm.department} onChange={(e) => setRecurringForm({ ...recurringForm, department: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setShowRecurringModal(false)} className="px-4 py-2 border rounded-lg text-slate-600">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-lg">
                  {saving ? 'Mengunci...' : 'Kunci Jadwal Rutin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: TAMBAH / EDIT RUANGAN */}
      {/* ======================================================== */}
      {showRoomModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">{editingRoomId ? 'Edit Data Ruangan' : 'Tambah Ruangan Baru'}</h3>
              <button onClick={() => setShowRoomModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleSaveRoom} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nama Ruangan *</label>
                <input required type="text" value={roomForm.name} onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })} placeholder="Contoh: GSG ( Gedung Serba Guna )" className="w-full p-2.5 border border-slate-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kategori</label>
                  <select value={roomForm.category_id} onChange={(e) => setRoomForm({ ...roomForm, category_id: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg">
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kapasitas (Orang) *</label>
                  <input required type="number" min="1" value={roomForm.capacity} onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Lokasi / Lantai</label>
                <input type="text" value={roomForm.location} onChange={(e) => setRoomForm({ ...roomForm, location: e.target.value })} placeholder="Contoh: Gedung Utama Lantai 2" className="w-full p-2.5 border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Fasilitas (Pisahkan Koma)</label>
                <input type="text" value={roomForm.facilitiesText} onChange={(e) => setRoomForm({ ...roomForm, facilitiesText: e.target.value })} className="w-full p-2.5 border border-slate-300 rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">Foto Ruangan (Opsional)</label>
                <div className="flex gap-2">
                  <input type="text" value={roomForm.image_url} onChange={(e) => setRoomForm({ ...roomForm, image_url: e.target.value })} placeholder="Link foto atau upload..." className="flex-1 p-2 border border-slate-300 rounded-lg" />
                  <label className="px-3 py-2 bg-slate-800 text-white font-bold rounded-lg cursor-pointer shrink-0">
                    {uploadingImg ? 'Uploading...' : '📁 Upload'}
                    <input type="file" accept="image/*" className="hidden" disabled={uploadingImg} onChange={(e) => handleUploadRoomImage(e.target.files?.[0])} />
                  </label>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button type="button" onClick={() => setShowRoomModal(false)} className="px-4 py-2 border rounded-lg text-slate-600">Batal</button>
                <button type="submit" disabled={saving || uploadingImg} className="px-4 py-2 bg-teal-600 text-white font-bold rounded-lg">
                  {saving ? 'Menyimpan...' : 'Simpan Ruangan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
