import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle, AlertTriangle, Plus, Download, Volume2, VolumeX,
  Upload, Star, Calendar, MapPin, Clock, UserPlus, Lock
} from 'lucide-react';
import { downloadSingleTicketImage } from '../utils/ticketDownloader';

const PARTICIPANT_CATEGORIES = ['Umum', 'Remaja', 'Sweety Kids'];

function formatDateDDMMYYYY(dateStr) {
  if (!dateStr) return '';
  const match = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : dateStr;
}

function formatDeadlineWIB(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '';
  return (
    d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    }) + ' WIB'
  );
}

export default function PublicRegisterPage({
  eventId,
  supabase,
  sendConfirmationEmail,
  onBackToAdmin,
}) {
  const [eventData, setEventData] = useState(null);
  const [customFields, setCustomFields] = useState([]);
  const [customAnswers, setCustomAnswers] = useState({});
  const [otherInputs, setOtherInputs] = useState({});
  const [optionCounts, setOptionCounts] = useState({});
  const [loadingEvent, setLoadingEvent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingFieldId, setUploadingFieldId] = useState(null);
  const [successRegistration, setSuccessRegistration] = useState(null);
  const [downloadingTicketId, setDownloadingTicketId] = useState(null);

  const [regType, setRegType] = useState('INDIVIDUAL');
  const [phoneError, setPhoneError] = useState('');
  const [emailError, setEmailError] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    category: 'Umum',
    whatsapp: '',
    email: '',
    notes: '',
  });
  const [members, setMembers] = useState([]);

  // Audio BGM State & Kunci Anti Double-Submit
  const audioRef = useRef(null);
  const isSubmittingRef = useRef(false);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    const fetchEventAndData = async () => {
      setLoadingEvent(true);

      const { data: event } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .single();

      if (event) {
        setEventData(event);
        if (!event.allow_family) setRegType('INDIVIDUAL');
      }

      const { data: fields } = await supabase
        .from('event_form_fields')
        .select('*')
        .eq('event_id', eventId)
        .order('order_index', { ascending: true });

      if (fields) {
        const normalizedFields = fields.map((f) => {
          let opts = f.options || [];
          if (typeof opts === 'string') {
            try {
              opts = JSON.parse(opts);
            } catch {
              opts = [];
            }
          }
          let rules = f.validation_rules || {};
          if (typeof rules === 'string') {
            try {
              rules = JSON.parse(rules);
            } catch {
              rules = {};
            }
          }
          return { ...f, options: opts, validation_rules: rules };
        });
        setCustomFields(normalizedFields);
      }

      const { data: answersData } = await supabase
        .from('registration_answers')
        .select('answer_value, registration_id, registrations!inner(event_id, registration_members(id))')
        .eq('registrations.event_id', eventId)
        .limit(5000);

      const counts = {};
      if (answersData) {
        answersData.forEach((ans) => {
          const ticketCount = ans.registrations?.registration_members?.length || 1;
          const val = ans.answer_value;
          if (val) {
            val.split(', ').forEach((item) => {
              counts[item] = (counts[item] || 0) + ticketCount;
            });
          }
        });
      }
      setOptionCounts(counts);
      setLoadingEvent(false);
    };

    if (eventId) fetchEventAndData();
  }, [eventId, supabase]);

  // Auto-start BGM saat user pertama kali berinteraksi dengan halaman
  useEffect(() => {
    if (!eventData?.bg_music_url) return;

    const tryPlayAudio = () => {
      if (audioRef.current && !isMusicPlaying) {
        audioRef.current.loop = true;
        audioRef.current
          .play()
          .then(() => {
            setIsMusicPlaying(true);
            window.removeEventListener('pointerdown', tryPlayAudio);
            window.removeEventListener('keydown', tryPlayAudio);
          })
          .catch(() => {});
      }
    };

    tryPlayAudio();
    window.addEventListener('pointerdown', tryPlayAudio);
    window.addEventListener('keydown', tryPlayAudio);

    return () => {
      window.removeEventListener('pointerdown', tryPlayAudio);
      window.removeEventListener('keydown', tryPlayAudio);
    };
  }, [eventData?.bg_music_url, isMusicPlaying]);

  const toggleMusic = () => {
    if (!audioRef.current) return;
    if (audioRef.current.paused) {
      audioRef.current.loop = true;
      audioRef.current.play().then(() => {
        setIsMusicPlaying(true);
        setIsMuted(false);
      });
    } else {
      audioRef.current.muted = !audioRef.current.muted;
      setIsMuted(audioRef.current.muted);
    }
  };

  const handlePhoneChange = (e) => {
    let digitsOnly = e.target.value.replace(/\D/g, '');
    if (digitsOnly.startsWith('62')) digitsOnly = digitsOnly.substring(2);
    else if (digitsOnly.startsWith('0')) digitsOnly = digitsOnly.substring(1);

    setFormData((prev) => ({ ...prev, whatsapp: digitsOnly }));
    if (digitsOnly.length > 0 && digitsOnly.length < 8) {
      setPhoneError('Nomor WhatsApp terlalu pendek (min 9-13 digit).');
    } else {
      setPhoneError('');
    }
  };

  const handleEmailChange = (e) => {
    const val = e.target.value;
    setFormData((prev) => ({ ...prev, email: val }));
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (val && !emailRegex.test(val)) {
      setEmailError('Format email tidak valid (contoh: nama@domain.com).');
    } else {
      setEmailError('');
    }
  };

  const handleCustomAnswerChange = (fieldId, value) => {
    setCustomAnswers((prev) => ({ ...prev, [fieldId]: value }));
  };

  const handleCheckboxToggle = (fieldId, optionLabel) => {
    const currentList = Array.isArray(customAnswers[fieldId]) ? customAnswers[fieldId] : [];
    const exists = currentList.includes(optionLabel);
    const nextList = exists
      ? currentList.filter((item) => item !== optionLabel)
      : [...currentList, optionLabel];
    setCustomAnswers((prev) => ({ ...prev, [fieldId]: nextList }));
  };

  const handleFileUpload = async (fieldId, file) => {
    if (!file) return;
    setUploadingFieldId(fieldId);
    try {
      const ext = file.name.split('.').pop();
      const filePath = `submissions/${eventId}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('event-assets')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('event-assets')
        .getPublicUrl(filePath);

      handleCustomAnswerChange(fieldId, urlData.publicUrl);
    } catch (err) {
      alert(`Gagal mengunggah file: ${err.message}`);
    } finally {
      setUploadingFieldId(null);
    }
  };

  const handleAddMember = () => setMembers([...members, { name: '', category: 'Umum' }]);
  const handleRemoveMember = (index) => setMembers(members.filter((_, i) => i !== index));

  const validateAndFormatAnswers = (totalRequestedTickets) => {
    const formattedList = [];

    for (const field of customFields) {
      const rules = field.validation_rules || {};
      const rawVal = customAnswers[field.id];
      const otherText = (otherInputs[field.id] || '').trim();

      if (field.field_type === 'checkbox') {
        const selectedArr = Array.isArray(rawVal) ? [...rawVal] : [];
        const hasOther = selectedArr.includes('__OTHER__');

        if (hasOther && !otherText) {
          alert(`Mohon ketik keterangan pada pilihan "Other" untuk pertanyaan: "${field.label}"`);
          return null;
        }

        const finalItems = selectedArr.map((item) =>
          item === '__OTHER__' ? `Other: ${otherText}` : item
        );

        if (field.is_required && finalItems.length === 0) {
          alert(`Mohon pilih minimal satu jawaban untuk: "${field.label}"`);
          return null;
        }

        if (rules.cb_rule && rules.cb_count && finalItems.length > 0) {
          const targetCount = parseInt(rules.cb_count, 10);
          if (rules.cb_rule === 'min_select' && finalItems.length < targetCount) {
            alert(rules.custom_error || `Pertanyaan "${field.label}" wajib memilih minimal ${targetCount} opsi.`);
            return null;
          }
          if (rules.cb_rule === 'max_select' && finalItems.length > targetCount) {
            alert(rules.custom_error || `Pertanyaan "${field.label}" maksimal memilih ${targetCount} opsi.`);
            return null;
          }
          if (rules.cb_rule === 'exact_select' && finalItems.length !== targetCount) {
            alert(rules.custom_error || `Pertanyaan "${field.label}" harus memilih tepat ${targetCount} opsi.`);
            return null;
          }
        }

        for (const chosen of selectedArr) {
          if (chosen === '__OTHER__') continue;
          const optObj = (field.options || []).find((o) => (typeof o === 'object' ? o.label === chosen : o === chosen));
          if (optObj && typeof optObj === 'object' && optObj.quota) {
            const currentCount = optionCounts[chosen] || 0;
            const maxQuota = parseInt(optObj.quota, 10);
            if (maxQuota > 0 && currentCount + totalRequestedTickets > maxQuota) {
              alert(`⚠️ Kuota Penuh:\n\nPilihan "${chosen}" tersisa ${maxQuota - currentCount} porsi, tidak mencukupi untuk ${totalRequestedTickets} orang.`);
              return null;
            }
          }
        }

        if (finalItems.length > 0) {
          formattedList.push({ field_id: field.id, answer_value: finalItems.join(', ') });
        }
      } else if (['mc_grid', 'checkbox_grid'].includes(field.field_type)) {
        const rows = rules.rows || [];
        const gridObj = rawVal && typeof rawVal === 'object' ? rawVal : {};
        const rowSummaries = [];

        for (const rowLabel of rows) {
          const rowAns = gridObj[rowLabel];
          const isEmpty = Array.isArray(rowAns) ? rowAns.length === 0 : !rowAns;
          if (field.is_required && isEmpty) {
            alert(`Mohon lengkapi pilihan baris "${rowLabel}" pada pertanyaan: "${field.label}"`);
            return null;
          }
          if (!isEmpty) {
            rowSummaries.push(`${rowLabel}: ${Array.isArray(rowAns) ? rowAns.join('/') : rowAns}`);
          }
        }

        if (rowSummaries.length > 0) {
          formattedList.push({ field_id: field.id, answer_value: rowSummaries.join(' | ') });
        }
      } else {
        let finalStr = rawVal !== undefined && rawVal !== null ? String(rawVal).trim() : '';

        if (finalStr === '__OTHER__') {
          if (!otherText) {
            alert(`Mohon ketik jawaban Anda pada kolom "Other" untuk pertanyaan: "${field.label}"`);
            return null;
          }
          finalStr = `Other: ${otherText}`;
        }

        if (field.is_required && !finalStr) {
          alert(`Mohon isi pertanyaan wajib: "${field.label}"`);
          return null;
        }

        if (finalStr && ['text', 'textarea'].includes(field.field_type) && rules.text_rule) {
          if (rules.text_rule === 'number' && isNaN(Number(finalStr))) {
            alert(rules.custom_error || `Jawaban untuk "${field.label}" harus berupa angka.`);
            return null;
          }
          if (rules.text_rule === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(finalStr)) {
            alert(rules.custom_error || `Jawaban untuk "${field.label}" harus berupa format email yang valid.`);
            return null;
          }
          if (rules.text_rule === 'min_len' && rules.rule_value && finalStr.length < parseInt(rules.rule_value, 10)) {
            alert(rules.custom_error || `Jawaban untuk "${field.label}" minimal ${rules.rule_value} karakter.`);
            return null;
          }
          if (rules.text_rule === 'max_len' && rules.rule_value && finalStr.length > parseInt(rules.rule_value, 10)) {
            alert(rules.custom_error || `Jawaban untuk "${field.label}" maksimal ${rules.rule_value} karakter.`);
            return null;
          }
        }

        if (['radio', 'dropdown'].includes(field.field_type) && rawVal && rawVal !== '__OTHER__') {
          const optObj = (field.options || []).find((o) => (typeof o === 'object' ? o.label === rawVal : o === rawVal));
          if (optObj && typeof optObj === 'object' && optObj.quota) {
            const currentCount = optionCounts[rawVal] || 0;
            const maxQuota = parseInt(optObj.quota, 10);
            if (maxQuota > 0 && currentCount + totalRequestedTickets > maxQuota) {
              alert(`⚠️ Kuota Penuh:\n\nPilihan "${rawVal}" tersisa ${maxQuota - currentCount} porsi, tidak mencukupi untuk ${totalRequestedTickets} orang.\n\nSilakan pilih opsi yang lain.`);
              return null;
            }
          }
        }

        if (finalStr) {
          formattedList.push({ field_id: field.id, answer_value: finalStr });
        }
      }
    }

    return formattedList;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // 0. KUNCI INSTAN ANTI DOUBLE-CLICK (bekerja seketika, tidak tunggu re-render React)
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSubmitting(true);

    const releaseLock = () => {
      isSubmittingRef.current = false;
      setSubmitting(false);
    };

    try {
      const isEmailEnabled = eventData?.require_email ?? true;
      const isQrEnabled = eventData?.enable_qr ?? true;

      // Cek ulang status buka/tutup pendaftaran langsung ke database
      const { data: latestEvent } = await supabase
        .from('events')
        .select('is_registration_open, registration_deadline, registered, capacity')
        .eq('id', eventId)
        .single();

      if (latestEvent) {
        const closedManual = latestEvent.is_registration_open === false;
        const deadlinePassedNow =
          latestEvent.registration_deadline &&
          new Date(latestEvent.registration_deadline).getTime() <= Date.now();

        if (closedManual || deadlinePassedNow) {
          setEventData((prev) => ({
            ...prev,
            is_registration_open: latestEvent.is_registration_open,
            registration_deadline: latestEvent.registration_deadline,
          }));
          alert(
            closedManual
              ? '🔒 Pendaftaran untuk acara ini telah DITUTUP oleh panitia.'
              : `🔒 Pendaftaran telah ditutup otomatis karena sudah melewati batas waktu (${formatDeadlineWIB(latestEvent.registration_deadline)}).`
          );
          releaseLock();
          return;
        }
      }

      if (phoneError || (isEmailEnabled && emailError)) {
        alert('Mohon perbaiki data kontak yang belum sesuai.');
        releaseLock();
        return;
      }

      if (!formData.whatsapp || formData.whatsapp.length < 8) {
        setPhoneError('Mohon masukkan nomor WhatsApp yang valid.');
        releaseLock();
        return;
      }

      const validExtraMembers = regType === 'GROUP' ? members.filter((m) => m.name.trim() !== '') : [];
      const totalRequestedTickets = 1 + validExtraMembers.length;

      const currentRegistered = latestEvent?.registered ?? eventData.registered ?? 0;
      const currentCapacity = latestEvent?.capacity ?? eventData.capacity;
      if (currentCapacity && currentCapacity > 0) {
        if (currentRegistered + totalRequestedTickets > currentCapacity) {
          alert(`⚠️ Pendaftaran Ditolak:\n\nKuota total acara tersisa ${currentCapacity - currentRegistered} porsi, tidak mencukupi untuk ${totalRequestedTickets} orang.`);
          releaseLock();
          return;
        }
      }

      const validatedAnswers = validateAndFormatAnswers(totalRequestedTickets);
      if (!validatedAnswers) {
        releaseLock();
        return;
      }

      const fullFormattedPhone = `+62${formData.whatsapp}`;
      const cleanInputName = formData.name.trim();
      const allGroupNames = [
        cleanInputName,
        ...validExtraMembers.map((m) => m.name.trim()),
      ];

      // 1. Validasi kualitas nama
      const suspiciousGroupPattern = /[,/&+]|(\bu\/|\buntuk\b|\bsekeluarga\b|\borang\b|\borg\b|\bpax\b|\bkeluarga\b|\d)/i;
      for (const personName of allGroupNames) {
        const letterCount = (personName.match(/[a-zA-Z]/g) || []).length;
        if (letterCount < 2) {
          alert(
            `⚠️ Nama Tidak Valid:\n\n"${personName}" bukan nama lengkap.\n\nJika tidak ada anggota tambahan, silakan hapus baris anggota atau pilih mode "Pendaftaran Individu".`
          );
          releaseLock();
          return;
        }
        if (suspiciousGroupPattern.test(personName)) {
          alert(
            `⚠️ Satu Kolom Hanya Untuk 1 Nama Orang:\n\nTerdeteksi tulisan "${personName}".\n\nJangan menggabungkan beberapa nama atau menulis jumlah orang di kolom Nama.\n• Isi 1 nama lengkap saja pada Pendaftar Utama.\n• Untuk anggota lainnya, gunakan tombol "+ Tambah Anggota Keluarga / Rombongan".`
          );
          releaseLock();
          return;
        }
      }

      // 2. Cek nama kembar/duplikat di dalam 1 rombongan
      const normalizeName = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const seenNames = new Set();
      for (const personName of allGroupNames) {
        const normalized = normalizeName(personName);
        if (seenNames.has(normalized)) {
          alert(
            `⚠️ Nama Peserta Tidak Boleh Kembar:\n\nNama "${personName}" tertulis lebih dari satu kali dalam pendaftaran ini.\n\nMohon isi nama lengkap masing-masing anggota keluarga yang berbeda.`
          );
          releaseLock();
          return;
        }
        seenNames.add(normalized);
      }

      // 3. CEK DUPLIKAT 2 LAPIS:
      // Cari semua registrasi di event ini dengan No. WhatsApp yang sama
      const { data: existingRegsWithPhone, error: checkRegErr } = await supabase
        .from('registrations')
        .select('id, name, registration_members(name)')
        .eq('event_id', eventId)
        .eq('whatsapp', fullFormattedPhone);

      if (checkRegErr) throw checkRegErr;

      if (existingRegsWithPhone && existingRegsWithPhone.length > 0) {
        const existingNamesSet = new Set();
        existingRegsWithPhone.forEach((r) => {
          existingNamesSet.add(normalizeName(r.name));
          (r.registration_members || []).forEach((m) => {
            existingNamesSet.add(normalizeName(m.name));
          });
        });

        const duplicateName = allGroupNames.find((n) => existingNamesSet.has(normalizeName(n)));
        if (duplicateName) {
          alert(
            `⚠️ Pendaftaran Ditolak (Data Sudah Terdaftar):\n\nPeserta atas nama "${duplicateName}" dengan Nomor WhatsApp (${fullFormattedPhone}) sudah terdaftar pada acara ini.\n\nJika ingin menambah anggota keluarga atau mengubah data, silakan hubungi panitia.`
          );
          releaseLock();
          return;
        }
      }

      const regId = `REG-${Date.now()}`;

      const { error: regError } = await supabase.from('registrations').insert([
        {
          id: regId,
          event_id: eventId,
          name: cleanInputName,
          whatsapp: fullFormattedPhone,
          email: isEmailEnabled ? formData.email : '',
          notes: formData.notes || '',
        },
      ]);

      if (regError) {
        alert(`Gagal mendaftar: ${regError.message}`);
        releaseLock();
        return;
      }

      if (validatedAnswers.length > 0) {
        await supabase.from('registration_answers').insert(
          validatedAnswers.map((a) => ({
            registration_id: regId,
            field_id: a.field_id,
            answer_value: a.answer_value,
          }))
        );
      }

      let memberPayloads = [
        {
          id: `MEM-${Date.now()}-0`,
          registration_id: regId,
          ticket_id: `TKT-${Math.floor(100000 + Math.random() * 900000)}`,
          name: cleanInputName,
          category: formData.category || 'Umum',
        },
      ];

      if (regType === 'GROUP' && validExtraMembers.length > 0) {
        const extraMembers = validExtraMembers.map((m, idx) => ({
          id: `MEM-${Date.now()}-${idx + 1}`,
          registration_id: regId,
          ticket_id: `TKT-${Math.floor(100000 + Math.random() * 900000)}`,
          name: m.name.trim(),
          category: m.category || 'Umum',
        }));
        memberPayloads = [...memberPayloads, ...extraMembers];
      }

      const { error: memError } = await supabase.from('registration_members').insert(memberPayloads);

      if (memError) {
        alert(`Gagal menyimpan data pendaftaran: ${memError.message}`);
        releaseLock();
        return;
      }

      const newRegisteredCount = currentRegistered + memberPayloads.length;
      await supabase.from('events').update({ registered: newRegisteredCount }).eq('id', eventId);

      setEventData((prev) => ({ ...prev, registered: newRegisteredCount }));
      setOptionCounts((prev) => {
        const updated = { ...prev };
        validatedAnswers.forEach((ans) => {
          ans.answer_value.split(', ').forEach((item) => {
            updated[item] = (updated[item] || 0) + memberPayloads.length;
          });
        });
        return updated;
      });

      if (isEmailEnabled && formData.email && sendConfirmationEmail) {
        sendConfirmationEmail({
          toEmail: formData.email,
          name: cleanInputName,
          tickets: memberPayloads,
          eventName: eventData.name,
          eventDate: eventData.date,
          eventVenue: eventData.venue,
          enableQr: isQrEnabled,
        });
      }

      const summaryAnswers = validatedAnswers.map((ans) => {
        const matchedField = customFields.find((f) => f.id === ans.field_id);
        return {
          label: matchedField?.label || 'Pilihan',
          value: ans.answer_value,
        };
      });

      releaseLock();
      setSuccessRegistration({
        regId,
        event: eventData,
        mainContact: { ...formData, name: cleanInputName, whatsapp: fullFormattedPhone },
        tickets: memberPayloads,
        answers: summaryAnswers,
      });
    } catch (err) {
      console.error('Error saat submit pendaftaran:', err);
      alert(`Terjadi kesalahan saat memproses pendaftaran: ${err.message}`);
      releaseLock();
    }
  };
  const themeColor = eventData?.theme_color || '#0d9488';
  const pageBgColor = eventData?.bg_color || '#f1f5f9';
  const isDarkPage = ['#0f172a', '#1e1b4b', '#18181b'].includes(pageBgColor.toLowerCase());

  if (loadingEvent) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white space-y-3">
        <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-slate-400">Memuat Formulir Pendaftaran Event...</p>
      </div>
    );
  }

  if (!eventData) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white p-4 text-center">
        <AlertTriangle size={48} className="text-amber-500 mb-2" />
        <h3 className="font-bold text-lg">Acara Tidak Ditemukan</h3>
        <p className="text-xs text-slate-400 mt-1 max-w-sm">Link pendaftaran mungkin sudah kadaluarsa atau tidak valid.</p>
        <button onClick={onBackToAdmin} className="mt-4 px-4 py-2 bg-teal-600 text-xs font-bold rounded-lg text-white">
          Kembali ke Dashboard
        </button>
      </div>
    );
  }

  const isManualClosed = eventData.is_registration_open === false;
  const isDeadlinePassed =
    eventData.registration_deadline &&
    new Date(eventData.registration_deadline).getTime() <= Date.now();
  const isRegistrationClosed = isManualClosed || isDeadlinePassed;

  const isMainEventFull = eventData.capacity && eventData.capacity > 0 && eventData.registered >= eventData.capacity;
  const isQrEnabled = eventData.enable_qr ?? true;
  const isEmailEnabled = eventData.require_email ?? true;

  // Pecah jadwal sesi ibadah jika dipisah dengan • atau |
  const timeSessions = (eventData.time || '')
    .split(/\s*(?:\||•|\n)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Floating Audio Player (jika event memiliki lagu background)
  const AudioController = eventData.bg_music_url ? (
    <>
      <audio ref={audioRef} src={eventData.bg_music_url} preload="auto" loop />
      <button
        type="button"
        onClick={toggleMusic}
        style={{ backgroundColor: themeColor }}
        className="fixed bottom-4 right-4 z-50 px-3.5 py-2.5 rounded-full text-white shadow-xl flex items-center gap-2 text-xs font-bold hover:opacity-90 transition border border-white/25"
        title={isMuted || !isMusicPlaying ? 'Nyalakan Musik Latar' : 'Bisukan Musik Latar'}
      >
        {isMuted || !isMusicPlaying ? <VolumeX size={16} /> : <Volume2 size={16} className="animate-pulse" />}
        <span>{isMuted || !isMusicPlaying ? 'Putar Musik' : 'Musik Nyala'}</span>
      </button>
    </>
  ) : null;

  // LAYAR SUKSES PENDAFTARAN
  if (successRegistration) {
    return (
      <div
        className="min-h-screen p-4 md:p-8 flex flex-col items-center justify-center transition-colors"
        style={{ backgroundColor: pageBgColor }}
      >
        {AudioController}
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl text-slate-900">
          <div className="h-2.5 w-full" style={{ backgroundColor: themeColor }} />
          <div className="p-6 space-y-5">
            <div className="text-center space-y-2">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2 text-white shadow"
                style={{ backgroundColor: themeColor }}
              >
                <CheckCircle size={26} />
              </div>
              <h2 className="font-bold text-lg text-slate-900">Pendaftaran Berhasil!</h2>
              <p className="text-xs text-slate-500">Terima kasih, pendaftaran Anda untuk kegiatan ini telah tercatat:</p>
              <h3 className="font-bold text-sm text-slate-900 bg-slate-100 p-2.5 rounded-xl border border-slate-200">
                {successRegistration.event.name}
              </h3>

              {isEmailEnabled && formData.email && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-800 font-medium">
                  📧 Konfirmasi pendaftaran telah dikirimkan ke <strong>{formData.email}</strong>
                </div>
              )}
            </div>

            {(() => {
              const chosenTimeItem = (successRegistration.answers || []).find((item) =>
                /jam|sesi|waktu|jadwal/i.test(item.label)
              );
              return (
                <div className="text-xs text-slate-600 space-y-1.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div>👤 <strong>Nama Utama:</strong> {successRegistration.mainContact.name} ({successRegistration.mainContact.whatsapp})</div>
                  <div>📅 <strong>Tanggal:</strong> {formatDateDDMMYYYY(successRegistration.event.date)}</div>
                  {chosenTimeItem && (
                    <div>
                      ⏰ <strong>Jam Ibadah:</strong>{' '}
                      <span className="font-bold" style={{ color: themeColor }}>
                        {chosenTimeItem.value}
                      </span>
                    </div>
                  )}
                  <div>📍 <strong>Lokasi:</strong> {successRegistration.event.venue}</div>
                </div>
              );
            })()}

            {isQrEnabled ? (
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-center" style={{ color: themeColor }}>
                  Daftar E-Tiket &amp; Kode QR
                </h4>
                {successRegistration.tickets.map((tkt, idx) => (
                  <div
                    key={tkt.id}
                    className="bg-slate-50 text-slate-900 p-4 rounded-xl border border-slate-200 flex flex-col items-center text-center space-y-2.5"
                  >
                    <div className="w-full flex justify-between items-center text-[10px] text-slate-500 font-bold border-b pb-1">
                      <span>TIKET #{idx + 1}</span>
                      <span style={{ color: themeColor }}>{tkt.category || 'Umum'}</span>
                    </div>
                    <div className="font-bold text-sm text-slate-900">{tkt.name}</div>

                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${tkt.ticket_id}`}
                      alt="QR Code Tiket"
                      className="w-36 h-36 border p-1 rounded bg-white shadow-sm"
                    />

                    <div className="font-mono text-xs font-bold tracking-wider bg-white border border-slate-200 px-3 py-1 rounded" style={{ color: themeColor }}>
                      {tkt.ticket_id}
                    </div>

                    <button
                      type="button"
                      disabled={downloadingTicketId === tkt.id}
                      onClick={async () => {
                        setDownloadingTicketId(tkt.id);
                        try {
                          await downloadSingleTicketImage({
                            ticket: tkt,
                            index: idx,
                            eventName: successRegistration.event.name,
                            eventDate: formatDateDDMMYYYY(successRegistration.event.date),
                            eventVenue: successRegistration.event.venue,
                          });
                        } catch (err) {
                          alert('Gagal menyimpan QR Code: ' + (err?.message || 'Silakan screenshot layar ini.'));
                        } finally {
                          setDownloadingTicketId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition disabled:opacity-50"
                    >
                      <Download size={14} />
                      {downloadingTicketId === tkt.id ? 'Menyimpan...' : 'Simpan QR Code ini'}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-center space-y-1">
                  <div className="text-emerald-700 text-xs font-bold">✓ Data Pendaftaran Berhasil Disimpan</div>
                  <p className="text-[11px] text-slate-600">
                    Acara ini tidak memerlukan E-Tiket QR Code. Berikut daftar peserta yang terdaftar:
                  </p>
                </div>

                <div className="space-y-2">
                  {successRegistration.tickets.map((tkt, idx) => (
                    <div key={tkt.id} className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex justify-between items-center text-xs">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400 font-mono">#{idx + 1}</span>
                        <strong className="text-slate-900">{tkt.name}</strong>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-semibold">
                          {tkt.category || 'Umum'}
                        </span>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded border font-mono font-bold" style={{ color: themeColor, borderColor: themeColor }}>
                        {tkt.ticket_id}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={() => {
                setSuccessRegistration(null);
                setFormData({ name: '', category: 'Umum', whatsapp: '', email: '', notes: '' });
                setCustomAnswers({});
                setOtherInputs({});
                setMembers([]);
              }}
              style={{ backgroundColor: themeColor }}
              className="w-full py-3 text-white font-bold text-xs rounded-xl shadow-md hover:opacity-90 transition"
            >
              ➕ Daftarkan Peserta / Keluarga Lainnya
            </button>
          </div>
        </div>
      </div>
    );
  }

  // FORM PENDAFTARAN PUBLIK (TAMPILAN GOOGLE FORM + BANNER + TEMA WARNA)
  return (
    <div
      className="min-h-screen py-5 px-3 md:py-8 md:px-6 flex flex-col items-center transition-colors"
      style={{ backgroundColor: pageBgColor }}
    >
      {AudioController}

      <div className="max-w-xl w-full space-y-4">
        {/* KARTU 1: BANNER HEADER & JUDUL ACARA */}
        <div className="bg-white rounded-2xl shadow-md border border-slate-200/80 overflow-hidden">
          {eventData.banner && (
            <div className="w-full bg-slate-900 overflow-hidden">
              <img
                src={eventData.banner}
                alt={eventData.name}
                className="w-full max-h-64 sm:max-h-72 object-cover block"
              />
            </div>
          )}

          <div className="h-2.5 w-full" style={{ backgroundColor: themeColor }} />

          <div className="p-5 md:p-7 space-y-3.5">
            <span
              className="inline-block text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider"
              style={{
                backgroundColor: `${themeColor}18`,
                color: themeColor,
              }}
            >
              Form Pendaftaran Jemaat
            </span>

            <h1 className="font-extrabold text-xl md:text-2xl text-slate-900 leading-snug">
              {eventData.name}
            </h1>

            {eventData.description && (
              <div
                className="text-xs text-slate-700 p-4 rounded-xl leading-relaxed whitespace-pre-line"
                style={{ backgroundColor: `${themeColor}10` }}
              >
                {eventData.description}
              </div>
            )}

            {/* INFO TANGGAL, LOKASI & PEMBAGIAN SESI JAM IBADAH */}
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-700 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={15} style={{ color: themeColor }} />
                  {formatDateDDMMYYYY(eventData.date)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={15} className="text-rose-500" />
                  {eventData.venue}
                </span>
              </div>

              {timeSessions.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {timeSessions.map((sessionStr, sIdx) => (
                    <span
                      key={sIdx}
                      style={{
                        backgroundColor: `${themeColor}12`,
                        borderColor: `${themeColor}40`,
                        color: themeColor,
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold"
                    >
                      <Clock size={13} />
                      {timeSessions.length > 1 ? `KU ${sIdx + 1}: ${sessionStr}` : sessionStr}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* KARTU 2: FORMULIR ISIAN / STATUS PENUTUPAN */}
        {isRegistrationClosed ? (
          <div className="bg-white border border-rose-200 p-8 rounded-2xl text-center space-y-3 shadow-md">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-200">
              <Lock size={24} />
            </div>
            <h3 className="font-extrabold text-base text-rose-700">
              Pendaftaran Ditutup
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed max-w-sm mx-auto">
              {isManualClosed ? (
                <>
                  Formulir pendaftaran untuk acara ini saat ini sudah tidak menerima respons baru.
                </>
              ) : (
                <>
                  Batas waktu pendaftaran telah berakhir pada{' '}
                  <strong className="text-slate-900">
                    {formatDeadlineWIB(eventData.registration_deadline)}
                  </strong>
                  .
                </>
              )}
            </p>
            <p className="text-[11px] text-slate-500 pt-1">
              Silakan hubungi panitia atau sekretariat GII Holis jika Anda membutuhkan informasi lebih lanjut.
            </p>
          </div>
        ) : isMainEventFull ? (
          <div className="bg-white border border-rose-200 p-8 rounded-2xl text-center space-y-2 shadow-md">
            <AlertTriangle size={40} className="text-rose-500 mx-auto" />
            <h3 className="font-bold text-base text-rose-600">Pendaftaran Ditutup (Sold Out)</h3>
            <p className="text-xs text-slate-600">
              Kuota pendaftaran untuk acara ini sudah memenuhi batas maksimum ({eventData.capacity} porsi).
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* Switch Individu vs Keluarga/Rombongan */}
            {eventData.allow_family && (
              <div className="bg-white p-2 rounded-2xl shadow-sm border border-slate-200/80 grid grid-cols-2 gap-1.5 font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setRegType('INDIVIDUAL');
                    setMembers([]);
                  }}
                  style={regType === 'INDIVIDUAL' ? { backgroundColor: themeColor, color: '#ffffff' } : {}}
                  className={`py-2.5 px-3 rounded-xl transition-all ${
                    regType === 'INDIVIDUAL' ? 'shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  👤 Pendaftaran Individu (1 Orang)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRegType('GROUP');
                    if (members.length === 0) setMembers([{ name: '', category: 'Umum' }]);
                  }}
                  style={regType === 'GROUP' ? { backgroundColor: themeColor, color: '#ffffff' } : {}}
                  className={`py-2.5 px-3 rounded-xl transition-all ${
                    regType === 'GROUP' ? 'shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  👨‍👩‍👧‍👦 Pendaftaran Keluarga / Rombongan
                </button>
              </div>
            )}

            {/* Informasi Kontak Utama */}
            <div className="bg-white p-5 md:p-6 rounded-2xl shadow-sm border border-slate-200/80 space-y-4">
              <h4 className="font-bold text-sm" style={{ color: themeColor }}>
                {regType === 'INDIVIDUAL' ? 'Informasi Data Peserta' : '1. Informasi Kontak Utama'}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-slate-800 mb-1.5 font-bold">
                    Nama Lengkap <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Contoh: Joshua Merian Limas"
                    className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:border-slate-500"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Isi <strong>1 nama saja</strong>. Jika mendaftar sekeluarga, klik tab <strong>&quot;Pendaftaran Keluarga / Rombongan&quot;</strong> di atas.
                  </p>
                </div>

                <div>
                  <label className="block text-slate-800 mb-1.5 font-bold">
                    Kategori <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-semibold focus:bg-white focus:outline-none focus:border-slate-500"
                  >
                    {PARTICIPANT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className={`grid grid-cols-1 ${isEmailEnabled ? 'sm:grid-cols-2' : ''} gap-3.5`}>
                <div>
                  <label className="block text-slate-800 mb-1.5 font-bold">
                    No. WhatsApp <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 font-bold text-xs select-none" style={{ color: themeColor }}>
                      +62
                    </span>
                    <input
                      required
                      type="text"
                      inputMode="numeric"
                      value={formData.whatsapp}
                      onChange={handlePhoneChange}
                      placeholder="8123456789"
                      className="w-full pl-12 pr-3 py-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-mono focus:bg-white focus:outline-none focus:border-slate-500"
                    />
                  </div>
                  {phoneError && <p className="text-rose-600 text-[10px] mt-1 font-medium">{phoneError}</p>}
                </div>

                {isEmailEnabled && (
                  <div>
                    <label className="block text-slate-800 mb-1.5 font-bold">
                      {isQrEnabled ? 'Email (Untuk Terima Tiket Otomatis)' : 'Email'} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      required
                      type="email"
                      value={formData.email}
                      onChange={handleEmailChange}
                      placeholder="nama@email.com"
                      className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:border-slate-500"
                    />
                    {emailError && <p className="text-rose-600 text-[10px] mt-1 font-medium">{emailError}</p>}
                  </div>
                )}
              </div>
            </div>

            {/* PERTANYAAN DINAMIS ALA GOOGLE FORM */}
            {customFields.map((field) => {
              const rules = field.validation_rules || {};
              const hasOtherOption = Boolean(rules.allow_other);

              return (
                <div
                  key={field.id}
                  className="bg-white p-5 md:p-6 rounded-2xl shadow-sm border border-slate-200/80 space-y-3"
                >
                  <div>
                    <label className="block text-slate-900 font-bold text-sm">
                      {field.label} {field.is_required && <span className="text-rose-500">*</span>}
                    </label>
                    {field.placeholder && (
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{field.placeholder}</p>
                    )}
                  </div>

                  {/* 1. SHORT ANSWER */}
                  {field.field_type === 'text' && (
                    <input
                      type="text"
                      required={field.is_required}
                      value={customAnswers[field.id] || ''}
                      onChange={(e) => handleCustomAnswerChange(field.id, e.target.value)}
                      placeholder="Jawaban Anda..."
                      className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:bg-white focus:outline-none"
                    />
                  )}

                  {/* 2. PARAGRAPH */}
                  {field.field_type === 'textarea' && (
                    <textarea
                      rows={3}
                      required={field.is_required}
                      value={customAnswers[field.id] || ''}
                      onChange={(e) => handleCustomAnswerChange(field.id, e.target.value)}
                      placeholder="Ketik jawaban lengkap Anda..."
                      className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:bg-white focus:outline-none"
                    />
                  )}

                  {/* 3. MULTIPLE CHOICE */}
                  {field.field_type === 'radio' && (
                    <div className="space-y-2.5 pt-1">
                      {(field.options || []).map((optItem, oIdx) => {
                        const labelStr = typeof optItem === 'object' ? optItem.label : optItem;
                        const maxQ = typeof optItem === 'object' ? parseInt(optItem.quota || 0, 10) : 0;
                        const countNow = optionCounts[labelStr] || 0;
                        const isOptFull = maxQ > 0 && countNow >= maxQ;
                        const isChecked = customAnswers[field.id] === labelStr;

                        return (
                          <label
                            key={oIdx}
                            style={isChecked ? { borderColor: themeColor, backgroundColor: `${themeColor}0D` } : {}}
                            className={`flex items-center justify-between p-3.5 rounded-xl border transition cursor-pointer ${
                              isOptFull
                                ? 'bg-slate-100 border-slate-200 opacity-50 cursor-not-allowed'
                                : isChecked
                                  ? 'shadow-xs'
                                  : 'bg-slate-50 border-slate-200 hover:border-slate-400'
                            }`}
                          >
                            <div className="flex items-center gap-3 pr-2 flex-1">
                              <input
                                type="radio"
                                disabled={isOptFull}
                                required={field.is_required && !hasOtherOption}
                                name={`field_${field.id}`}
                                value={labelStr}
                                checked={isChecked}
                                onChange={(e) => handleCustomAnswerChange(field.id, e.target.value)}
                                style={{ accentColor: themeColor }}
                                className="w-4 h-4 shrink-0"
                              />
                              <span className={`text-xs font-semibold ${isOptFull ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                                {labelStr}
                              </span>
                            </div>

                            {maxQ > 0 && (
                              <span
                                className={`px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold shrink-0 ${
                                  isOptFull
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-white text-slate-700 border border-slate-200'
                                }`}
                              >
                                {isOptFull ? 'Penuh' : `Kuota: ${maxQ - countNow}`}
                              </span>
                            )}
                          </label>
                        );
                      })}

                      {hasOtherOption && (
                        <div
                          onClick={() => handleCustomAnswerChange(field.id, '__OTHER__')}
                          style={
                            customAnswers[field.id] === '__OTHER__'
                              ? { borderColor: themeColor, backgroundColor: `${themeColor}0D` }
                              : {}
                          }
                          className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer"
                        >
                          <input
                            type="radio"
                            name={`field_${field.id}`}
                            value="__OTHER__"
                            checked={customAnswers[field.id] === '__OTHER__'}
                            onChange={() => handleCustomAnswerChange(field.id, '__OTHER__')}
                            style={{ accentColor: themeColor }}
                            className="w-4 h-4 shrink-0"
                          />
                          <span className="text-xs font-semibold text-slate-800 shrink-0">Other:</span>
                          <input
                            type="text"
                            value={otherInputs[field.id] || ''}
                            onFocus={() => handleCustomAnswerChange(field.id, '__OTHER__')}
                            onChange={(e) => {
                              handleCustomAnswerChange(field.id, '__OTHER__');
                              setOtherInputs((prev) => ({ ...prev, [field.id]: e.target.value }));
                            }}
                            placeholder="Ketik jawaban lainnya di sini..."
                            className="flex-1 bg-transparent border-b border-slate-400 focus:border-slate-900 text-xs text-slate-900 py-1 focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* 4. CHECKBOXES */}
                  {field.field_type === 'checkbox' && (
                    <div className="space-y-2.5 pt-1">
                      {(field.options || []).map((optItem, oIdx) => {
                        const labelStr = typeof optItem === 'object' ? optItem.label : optItem;
                        const maxQ = typeof optItem === 'object' ? parseInt(optItem.quota || 0, 10) : 0;
                        const countNow = optionCounts[labelStr] || 0;
                        const isOptFull = maxQ > 0 && countNow >= maxQ;
                        const selectedList = Array.isArray(customAnswers[field.id]) ? customAnswers[field.id] : [];
                        const isChecked = selectedList.includes(labelStr);

                        return (
                          <label
                            key={oIdx}
                            style={isChecked ? { borderColor: themeColor, backgroundColor: `${themeColor}0D` } : {}}
                            className={`flex items-center justify-between p-3.5 rounded-xl border transition cursor-pointer ${
                              isOptFull
                                ? 'bg-slate-100 border-slate-200 opacity-50 cursor-not-allowed'
                                : isChecked
                                  ? 'shadow-xs'
                                  : 'bg-slate-50 border-slate-200 hover:border-slate-400'
                            }`}
                          >
                            <div className="flex items-center gap-3 pr-2 flex-1">
                              <input
                                type="checkbox"
                                disabled={isOptFull}
                                checked={isChecked}
                                onChange={() => handleCheckboxToggle(field.id, labelStr)}
                                style={{ accentColor: themeColor }}
                                className="w-4 h-4 rounded shrink-0"
                              />
                              <span className={`text-xs font-semibold ${isOptFull ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                                {labelStr}
                              </span>
                            </div>

                            {maxQ > 0 && (
                              <span
                                className={`px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold shrink-0 ${
                                  isOptFull
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-white text-slate-700 border border-slate-200'
                                }`}
                              >
                                {isOptFull ? 'Penuh' : `Kuota: ${maxQ - countNow}`}
                              </span>
                            )}
                          </label>
                        );
                      })}

                      {hasOtherOption && (() => {
                        const selectedList = Array.isArray(customAnswers[field.id]) ? customAnswers[field.id] : [];
                        const isOtherChecked = selectedList.includes('__OTHER__');
                        return (
                          <div
                            style={isOtherChecked ? { borderColor: themeColor, backgroundColor: `${themeColor}0D` } : {}}
                            className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50"
                          >
                            <input
                              type="checkbox"
                              checked={isOtherChecked}
                              onChange={() => handleCheckboxToggle(field.id, '__OTHER__')}
                              style={{ accentColor: themeColor }}
                              className="w-4 h-4 rounded shrink-0"
                            />
                            <span className="text-xs font-semibold text-slate-800 shrink-0">Other:</span>
                            <input
                              type="text"
                              value={otherInputs[field.id] || ''}
                              onFocus={() => {
                                if (!isOtherChecked) handleCheckboxToggle(field.id, '__OTHER__');
                              }}
                              onChange={(e) => {
                                if (!isOtherChecked) handleCheckboxToggle(field.id, '__OTHER__');
                                setOtherInputs((prev) => ({ ...prev, [field.id]: e.target.value }));
                              }}
                              placeholder="Ketik jawaban lainnya di sini..."
                              className="flex-1 bg-transparent border-b border-slate-400 focus:border-slate-900 text-xs text-slate-900 py-1 focus:outline-none"
                            />
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* 5. DROPDOWN */}
                  {field.field_type === 'dropdown' && (
                    <select
                      required={field.is_required}
                      value={customAnswers[field.id] || ''}
                      onChange={(e) => handleCustomAnswerChange(field.id, e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-medium focus:bg-white focus:outline-none"
                    >
                      <option value="">-- Pilih Salah Satu --</option>
                      {(field.options || []).map((optItem, oIdx) => {
                        const labelStr = typeof optItem === 'object' ? optItem.label : optItem;
                        const maxQ = typeof optItem === 'object' ? parseInt(optItem.quota || 0, 10) : 0;
                        const countNow = optionCounts[labelStr] || 0;
                        const isOptFull = maxQ > 0 && countNow >= maxQ;

                        return (
                          <option key={oIdx} value={labelStr} disabled={isOptFull}>
                            {labelStr} {maxQ > 0 ? (isOptFull ? '❌ (Penuh)' : `(Kuota: ${maxQ - countNow})`) : ''}
                          </option>
                        );
                      })}
                    </select>
                  )}

                  {/* 6. FILE UPLOAD */}
                  {field.field_type === 'file' && (
                    <div className="space-y-2">
                      <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 hover:bg-slate-100 cursor-pointer transition">
                        <Upload size={20} style={{ color: themeColor }} className="mb-1" />
                        <span className="font-bold text-slate-700">
                          {uploadingFieldId === field.id ? 'Mengunggah file...' : 'Klik untuk pilih file / foto'}
                        </span>
                        <span className="text-[10px] text-slate-400">JPG, PNG, atau PDF (Maks 10MB)</span>
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => handleFileUpload(field.id, e.target.files?.[0])}
                        />
                      </label>
                      {customAnswers[field.id] && (
                        <div className="text-[11px] text-emerald-700 font-semibold flex items-center justify-between bg-emerald-50 p-2 rounded-lg border border-emerald-200">
                          <span>✓ File berhasil diunggah</span>
                          <a href={customAnswers[field.id]} target="_blank" rel="noopener noreferrer" className="underline">
                            Lihat File
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 7. LINEAR SCALE */}
                  {field.field_type === 'linear_scale' && (() => {
                    const min = rules.min ?? 1;
                    const max = rules.max ?? 5;
                    const nums = Array.from({ length: max - min + 1 }, (_, i) => min + i);
                    return (
                      <div className="pt-2 space-y-2">
                        <div className="flex items-center justify-between gap-1 overflow-x-auto py-1">
                          {nums.map((n) => {
                            const active = String(customAnswers[field.id]) === String(n);
                            return (
                              <button
                                key={n}
                                type="button"
                                onClick={() => handleCustomAnswerChange(field.id, String(n))}
                                style={active ? { backgroundColor: themeColor, borderColor: themeColor, color: '#fff' } : {}}
                                className={`w-10 h-10 rounded-xl border font-bold text-xs shrink-0 transition ${
                                  active ? 'shadow' : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                {n}
                              </button>
                            );
                          })}
                        </div>
                        {(rules.min_label || rules.max_label) && (
                          <div className="flex justify-between text-[11px] text-slate-500 font-medium">
                            <span>{rules.min_label}</span>
                            <span>{rules.max_label}</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* 8. RATING */}
                  {field.field_type === 'rating' && (() => {
                    const maxStars = rules.max_stars || 5;
                    const currentStar = Number(customAnswers[field.id] || 0);
                    return (
                      <div className="flex items-center gap-2 pt-1">
                        {Array.from({ length: maxStars }, (_, i) => i + 1).map((starVal) => (
                          <button
                            key={starVal}
                            type="button"
                            onClick={() => handleCustomAnswerChange(field.id, String(starVal))}
                            className="p-1 transition transform hover:scale-110"
                          >
                            <Star
                              size={28}
                              className={starVal <= currentStar ? 'text-amber-400 fill-amber-400' : 'text-slate-300'}
                            />
                          </button>
                        ))}
                      </div>
                    );
                  })()}

                  {/* 9 & 10. GRID */}
                  {['mc_grid', 'checkbox_grid'].includes(field.field_type) && (() => {
                    const rows = rules.rows || [];
                    const cols = rules.cols || [];
                    const gridVal = customAnswers[field.id] && typeof customAnswers[field.id] === 'object' ? customAnswers[field.id] : {};

                    const toggleGridCell = (rowLabel, colLabel) => {
                      if (field.field_type === 'mc_grid') {
                        handleCustomAnswerChange(field.id, { ...gridVal, [rowLabel]: colLabel });
                      } else {
                        const prevArr = Array.isArray(gridVal[rowLabel]) ? gridVal[rowLabel] : [];
                        const nextArr = prevArr.includes(colLabel)
                          ? prevArr.filter((c) => c !== colLabel)
                          : [...prevArr, colLabel];
                        handleCustomAnswerChange(field.id, { ...gridVal, [rowLabel]: nextArr });
                      }
                    };

                    return (
                      <div className="overflow-x-auto pt-1">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr>
                              <th className="p-2 text-left text-slate-500 font-semibold"></th>
                              {cols.map((c, cIdx) => (
                                <th key={cIdx} className="p-2 text-center text-slate-700 font-bold">
                                  {c}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {rows.map((r, rIdx) => (
                              <tr key={rIdx} className="bg-slate-50/70">
                                <td className="p-2.5 font-semibold text-slate-800">{r}</td>
                                {cols.map((c, cIdx) => {
                                  const checked =
                                    field.field_type === 'mc_grid'
                                      ? gridVal[r] === c
                                      : Array.isArray(gridVal[r]) && gridVal[r].includes(c);
                                  return (
                                    <td key={cIdx} className="p-2.5 text-center">
                                      <input
                                        type={field.field_type === 'mc_grid' ? 'radio' : 'checkbox'}
                                        name={`grid_${field.id}_${rIdx}`}
                                        checked={checked}
                                        onChange={() => toggleGridCell(r, c)}
                                        style={{ accentColor: themeColor }}
                                        className="w-4 h-4 cursor-pointer"
                                      />
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}

                  {/* 11. DATE */}
                  {field.field_type === 'date' && (
                    <input
                      type="date"
                      required={field.is_required}
                      value={customAnswers[field.id] || ''}
                      onChange={(e) => handleCustomAnswerChange(field.id, e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:bg-white focus:outline-none"
                    />
                  )}

                  {/* 12. TIME */}
                  {field.field_type === 'time' && (
                    <input
                      type="time"
                      required={field.is_required}
                      value={customAnswers[field.id] || ''}
                      onChange={(e) => handleCustomAnswerChange(field.id, e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:bg-white focus:outline-none"
                    />
                  )}
                </div>
              );
            })}

            {/* ANGGOTA TAMBAHAN (KELUARGA / ROMBONGAN) */}
            {regType === 'GROUP' && (
              <div className="bg-white p-5 md:p-6 rounded-2xl shadow-sm border border-slate-200/80 space-y-4">
                <div>
                  <h4 className="font-bold text-sm" style={{ color: themeColor }}>
                    2. Anggota Tambahan yang Diikutkan
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Pendaftar Utama sudah otomatis terhitung. <strong>Jangan tulis ulang nama Pendaftar Utama</strong> — hanya isi nama anggota keluarga/rombongan lainnya.
                  </p>
                </div>

                {members.length === 0 ? (
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-slate-500 text-[11px] text-center">
                    Belum ada anggota tambahan. Tekan tombol di bawah untuk menambahkan anggota keluarga / rombongan.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {members.map((member, idx) => (
                      <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <div className="flex items-center gap-2.5 flex-1">
                          <div
                            className="w-7 h-7 rounded-full flex items-center justify-center font-bold text-white text-[11px] shrink-0"
                            style={{ backgroundColor: themeColor }}
                          >
                            +{idx + 1}
                          </div>
                          <input
                            required
                            type="text"
                            value={member.name}
                            onChange={(e) => {
                              const updated = [...members];
                              updated[idx].name = e.target.value;
                              setMembers(updated);
                            }}
                            placeholder={`Nama Anggota Tambahan ${idx + 1}`}
                            className="flex-1 p-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs"
                          />
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            value={member.category || 'Umum'}
                            onChange={(e) => {
                              const updated = [...members];
                              updated[idx].category = e.target.value;
                              setMembers(updated);
                            }}
                            className="flex-1 sm:w-32 p-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-semibold text-xs"
                          >
                            {PARTICIPANT_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => handleRemoveMember(idx)}
                            className="px-2.5 py-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs transition shrink-0"
                            title="Hapus Anggota Ini"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleAddMember}
                  style={{
                    backgroundColor: `${themeColor}14`,
                    borderColor: themeColor,
                    color: themeColor,
                  }}
                  className="w-full py-3 px-4 rounded-xl border-2 border-dashed font-bold text-xs flex items-center justify-center gap-2 hover:opacity-85 active:scale-[0.99] transition shadow-xs"
                >
                  <UserPlus size={16} />
                  <span>+ Tambah Anggota Keluarga / Rombongan</span>
                </button>
              </div>
            )}

            {/* TOMBOL SUBMIT */}
            <button
              type="submit"
              disabled={submitting || !!phoneError || (isEmailEnabled && !!emailError) || !!uploadingFieldId}
              style={{ backgroundColor: themeColor }}
              className="w-full py-3.5 font-bold rounded-2xl text-white text-sm shadow-lg hover:opacity-95 transition disabled:opacity-50"
            >
              {submitting ? 'Memproses Pendaftaran...' : 'Konfirmasi & Kirim Pendaftaran'}
            </button>
          </form>
        )}

        <p className={`text-center text-[11px] pt-2 ${isDarkPage ? 'text-slate-400' : 'text-slate-500'}`}>
          Sistem Pendaftaran Resmi • Gereja Injili Indonesia Holis (GII Holis)
        </p>
      </div>
    </div>
  );
}
