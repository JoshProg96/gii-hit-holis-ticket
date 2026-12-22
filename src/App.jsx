import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, Calendar, Users, QrCode, Mail, MessageSquare, 
  Gift, Heart, Send, BarChart3, Shield, Settings, Plus, Search, 
  Download, Upload, CheckCircle, Copy, UserPlus, 
  FileText, Sparkles, Camera, ArrowRight, Lock, Check,
  DoorOpen, AlertTriangle, LogOut, Menu, X, RefreshCw, Ticket, ChevronRight,
  Edit, Trash2, RotateCcw, Sliders, ToggleLeft, ToggleRight, ListPlus,
  Image as ImageIcon, Music, Palette, Sun, Moon
} from 'lucide-react';
import { supabase } from './supabaseClient';
import PublicTicketPage, {
  buildAdminToUserWaLink,
} from './components/PublicTicketPage';
import PublicRegisterPage from './components/PublicRegisterPage';
import PublicRoomBookingPage from './components/PublicRoomBookingPage';
import RoomBookingModule from './components/RoomBookingModule';
import DynamicFormBuilderModal from './components/DynamicFormBuilderModal';
import ContactsBirthdayModule from './components/ContactsBirthdayModule';

// ==========================================
// PRESET WARNA TEMA ALA GOOGLE FORM
// ==========================================
const THEME_COLORS = [
  { label: 'Teal GII', hex: '#0d9488' },
  { label: 'Biru Natal', hex: '#1d4ed8' },
  { label: 'Merah Maroon', hex: '#be123c' },
  { label: 'Ungu Royal', hex: '#6d28d9' },
  { label: 'Emas Hangat', hex: '#b45309' },
  { label: 'Hijau Zamrud', hex: '#047857' },
  { label: 'Hitam Elegan', hex: '#1e293b' },
];

const PAGE_BG_COLORS = [
  { label: 'Abu Lembut', hex: '#f1f5f9' },
  { label: 'Biru Es', hex: '#dbeafe' },
  { label: 'Teal Muda', hex: '#ccfbf1' },
  { label: 'Krem Hangat', hex: '#fef3c7' },
  { label: 'Pink Lembut', hex: '#ffe4e6' },
  { label: 'Lavender', hex: '#ede9fe' },
  { label: 'Gelap (Dark)', hex: '#0f172a' },
];

// ==========================================
// HELPER: KONVERSI DATETIME & DEADLINE PENDAFTARAN
// ==========================================
function toLocalDatetimeInputValue(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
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

// ==========================================
// HELPER: MULTI-SESI TIME RANGE PICKER (BISA 1, 2, 3+ JAM IBADAH)
// ==========================================
const HOURS_LIST = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_LIST = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function formatDateDDMMYYYY(dateStr) {
  if (!dateStr) return '';
  const match = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : dateStr;
}

function parseSingleSlot(str) {
  const defaultVal = { startHour: '07', startMin: '30', endHour: '09', endMin: '30' };
  if (!str) return defaultVal;
  const cleaned = str.replace(/\s*WIB\s*$/i, '').trim();
  const parts = cleaned.split(/\s*-\s*/);

  const [sh, sm] = (parts[0] || '').split(/[:.]/);
  const startHour = HOURS_LIST.includes(sh) ? sh : '07';
  const startMin = MINUTES_LIST.includes(sm) ? sm : '30';

  if (!parts[1] || /selesai/i.test(parts[1])) {
    return { startHour, startMin, endHour: 'SELESAI', endMin: '00' };
  }

  const [eh, em] = parts[1].split(/[:.]/);
  const endHour = HOURS_LIST.includes(eh) ? eh : '09';
  const endMin = MINUTES_LIST.includes(em) ? em : '30';
  return { startHour, startMin, endHour, endMin };
}

function formatSingleSlot({ startHour, startMin, endHour, endMin }) {
  const startStr = `${startHour}.${startMin}`;
  const endStr = endHour === 'SELESAI' ? 'Selesai' : `${endHour}.${endMin}`;
  return `${startStr} - ${endStr} WIB`;
}

function TimeRangePicker({ value, onChange }) {
  const rawSlots = (value || '07.30 - 09.30 WIB')
    .split(/\s*(?:\||•|\n)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  const slots = (rawSlots.length > 0 ? rawSlots : ['07.30 - 09.30 WIB']).map(parseSingleSlot);

  const emitSlots = (nextSlots) => {
    const formatted = nextSlots.map(formatSingleSlot).join(' • ');
    onChange(formatted);
  };

  const handleUpdateSlot = (idx, patch) => {
    const next = slots.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    emitSlots(next);
  };

  const handleAddSlot = () => {
    const last = slots[slots.length - 1];
    const nextHourNum = (parseInt(last.startHour, 10) + 3) % 24;
    const nextStartHour = String(nextHourNum).padStart(2, '0');
    const nextEndHour = String((nextHourNum + 2) % 24).padStart(2, '0');
    emitSlots([
      ...slots,
      { startHour: nextStartHour, startMin: last.startMin, endHour: nextEndHour, endMin: last.startMin },
    ]);
  };

  const handleRemoveSlot = (idx) => {
    if (slots.length <= 1) return;
    emitSlots(slots.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      {slots.map((slot, idx) => (
        <div key={idx} className="space-y-1">
          {slots.length > 1 && (
            <div className="flex items-center justify-between text-[10px] font-bold text-teal-700">
              <span>Sesi Ibadah {idx + 1}</span>
              <button
                type="button"
                onClick={() => handleRemoveSlot(idx)}
                className="text-rose-600 hover:underline"
              >
                Hapus Sesi
              </button>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <div className="flex-1 flex items-center justify-center border border-slate-300 rounded-lg bg-slate-50/70 hover:border-teal-500 transition py-2 px-1.5">
              <select
                value={slot.startHour}
                onChange={(e) => handleUpdateSlot(idx, { startHour: e.target.value })}
                className="w-9 appearance-none bg-transparent font-mono font-bold text-slate-800 text-center cursor-pointer focus:outline-none"
                title="Jam Mulai"
              >
                {HOURS_LIST.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
              <span className="font-bold text-slate-400 select-none">:</span>
              <select
                value={slot.startMin}
                onChange={(e) => handleUpdateSlot(idx, { startMin: e.target.value })}
                className="w-9 appearance-none bg-transparent font-mono font-bold text-slate-800 text-center cursor-pointer focus:outline-none"
                title="Menit Mulai"
              >
                {MINUTES_LIST.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <span className="text-slate-400 font-bold text-xs shrink-0">s/d</span>

            <div className="flex-1 flex items-center justify-center border border-slate-300 rounded-lg bg-slate-50/70 hover:border-teal-500 transition py-2 px-1.5">
              <select
                value={slot.endHour}
                onChange={(e) => handleUpdateSlot(idx, { endHour: e.target.value })}
                className={`${slot.endHour === 'SELESAI' ? 'w-20' : 'w-9'} appearance-none bg-transparent font-mono font-bold text-slate-800 text-center cursor-pointer focus:outline-none`}
                title="Jam Selesai"
              >
                {HOURS_LIST.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
                <option value="SELESAI">Selesai</option>
              </select>
              {slot.endHour !== 'SELESAI' && (
                <>
                  <span className="font-bold text-slate-400 select-none">:</span>
                  <select
                    value={slot.endMin}
                    onChange={(e) => handleUpdateSlot(idx, { endMin: e.target.value })}
                    className="w-9 appearance-none bg-transparent font-mono font-bold text-slate-800 text-center cursor-pointer focus:outline-none"
                    title="Menit Selesai"
                  >
                    {MINUTES_LIST.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </>
              )}
            </div>
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={handleAddSlot}
        className="w-full py-1.5 px-3 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition"
      >
        + Tambah Jam / Sesi Ibadah
      </button>

      <div className="text-[10px] text-slate-500 font-mono leading-relaxed">
        Preview: <strong className="text-teal-700">{slots.map(formatSingleSlot).join(' • ')}</strong>
      </div>
    </div>
  );
}

// ==========================================
// HELPER: KIRIM EMAIL VIA VERCEL SERVERLESS FUNCTION
// ==========================================
const sendConfirmationEmail = async ({ toEmail, name, tickets, eventName, eventDate, eventVenue, enableQr }) => {
  if (!toEmail) return;

  try {
    const res = await fetch('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toEmail, name, tickets, eventName, eventDate, eventVenue, enableQr })
    });
    const data = await res.json();
    console.log('Response Email API:', data);
  } catch (err) {
    console.error('Gagal kirim email:', err);
  }
};

// ==========================================
// COMPONENT: LOGIN PAGE (SUPABASE AUTH)
// ==========================================
function Login({ onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setErrorMsg('Email atau password salah. Silakan coba lagi.');
      setLoading(false);
    } else {
      setLoading(false);
      if (onLoginSuccess) onLoginSuccess(data.session);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-slate-800 rounded-xl shadow-2xl border border-slate-700 p-6 md:p-8">
        <div className="text-center mb-6 md:mb-8">
          <div className="w-16 h-16 bg-teal-600 rounded-2xl flex items-center justify-center mx-auto mb-4 font-bold text-2xl text-white shadow-lg shadow-teal-600/30">
            GII
          </div>
          <h2 className="text-xl md:text-2xl font-bold text-white">GII Holis Connect</h2>
          <p className="text-slate-400 text-xs md:text-sm mt-1">Portal Operasional, Acara &amp; Fasilitas Gereja</p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/50 rounded-lg text-rose-400 text-xs text-center font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4 md:space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">Email Admin</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs focus:outline-none focus:border-teal-500 transition-colors"
              placeholder="admin@giiholis.org"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs focus:outline-none focus:border-teal-500 transition-colors"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold rounded-lg shadow-lg shadow-teal-600/30 transition-all disabled:opacity-50"
          >
            {loading ? 'Memverifikasi Kredensial...' : 'Masuk ke Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// MAIN APP COMPONENT
// ==========================================
export default function App() {
  const [session, setSession] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  const [events, setEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [contacts, setContacts] = useState([]);
  const [registrations, setRegistrations] = useState([]);

  const [publicEventId, setPublicEventId] = useState(null);
  const [publicTicketRegId, setPublicTicketRegId] = useState(null);
  const [isPublicRoomPage, setIsPublicRoomPage] = useState(false);
  
  const [branding] = useState({
    orgName: 'Gereja Injili Indonesia Holis (GII Holis)',
    appName: 'GII Holis Connect',
  });

  const [currentRole, setCurrentRole] = useState('CHECKIN_STAFF');
  const [toastMessage, setToastMessage] = useState(null);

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

  const fetchRealEvents = async () => {
    setLoadingEvents(true);
    const [{ data, error }, { data: regCountsData }] = await Promise.all([
      supabase.from('events').select('*').order('created_at', { ascending: false }),
      supabase.from('registrations').select('event_id, registration_members(id, checked_in)').limit(5000),
    ]);

    const realRegisteredByEvent = {};
    const realCheckedInByEvent = {};

    (regCountsData || []).forEach((reg) => {
      const mems = reg.registration_members || [];
      realRegisteredByEvent[reg.event_id] = (realRegisteredByEvent[reg.event_id] || 0) + mems.length;
      realCheckedInByEvent[reg.event_id] =
        (realCheckedInByEvent[reg.event_id] || 0) + mems.filter((m) => m.checked_in).length;
    });

    if (error) {
      console.error('Error fetching events:', error);
    } else {
      const mappedEvents = (data || []).map(e => ({
        id: e.id,
        name: e.name,
        category: e.category,
        date: e.date,
        time: e.time,
        venue: e.venue,
        capacity: e.capacity,
        registered: realRegisteredByEvent[e.id] ?? (e.registered || 0),
        checkedIn: realCheckedInByEvent[e.id] ?? (e.checked_in || 0),
        status: e.status,
        allow_family: e.allow_family ?? true,
        enable_qr: e.enable_qr ?? true,
        require_email: e.require_email ?? true,
        is_registration_open: e.is_registration_open ?? true,
        registration_deadline: e.registration_deadline || null,
        banner: e.banner || 'https://images.unsplash.com/photo-1543589077-47d81606c1bf?auto=format&fit=crop&q=80&w=1000',
        bg_music_url: e.bg_music_url || '',
        theme_color: e.theme_color || '#0d9488',
        bg_color: e.bg_color || '#f1f5f9',
        description: e.description
      }));
      setEvents(mappedEvents);
    }
    setLoadingEvents(false);
  };

  const fetchDashboardData = async () => {
    const { data: regData } = await supabase
      .from('registrations')
      .select('*, registration_members(*)')
      .limit(5000);
    if (regData) setRegistrations(regData);
  };

  const fetchContactsCount = async () => {
    const { data } = await supabase
      .from('congregation_members')
      .select('id')
      .eq('is_active', true);
    if (data) setContacts(data);
  };

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#/register/')) {
        const id = hash.replace('#/register/', '');
        setPublicEventId(id);
        setPublicTicketRegId(null);
        setIsPublicRoomPage(false);
      } else if (hash.startsWith('#/ticket/')) {
        const regId = decodeURIComponent(hash.replace('#/ticket/', '').split('?')[0]);
        setPublicTicketRegId(regId);
        setPublicEventId(null);
        setIsPublicRoomPage(false);
      } else if (hash === '#/rooms' || hash.startsWith('#/rooms?')) {
        setIsPublicRoomPage(true);
        setPublicEventId(null);
        setPublicTicketRegId(null);
      } else {
        setPublicEventId(null);
        setPublicTicketRegId(null);
        setIsPublicRoomPage(false);
      }
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);

    const determineUserRole = async (user) => {
      if (!user) return 'CHECKIN_STAFF';
      if (user.email === 'joshuamerian8@gmail.com') return 'SUPER_ADMIN';
      
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

      if (profile?.role) return profile.role;
      return user.user_metadata?.role || 'CHECKIN_STAFF';
    };

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        const role = await determineUserRole(session.user);
        setCurrentRole(role);
        if (role === 'CHECKIN_STAFF') setActiveTab('checkin');
      }
      setCheckingAuth(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        setSession(session);
        if (session?.user) {
          const role = await determineUserRole(session.user);
          setCurrentRole(role);
          if (role === 'CHECKIN_STAFF') setActiveTab('checkin');
        }
      }
      setCheckingAuth(false);
    });

    fetchRealEvents();
    fetchDashboardData();
    fetchContactsCount();

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
  };

  const showToast = (msg, type = 'success') => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  if (isPublicRoomPage) {
    return <PublicRoomBookingPage supabase={supabase} />;
  }

  if (publicTicketRegId) {
    return <PublicTicketPage regId={publicTicketRegId} supabase={supabase} />;
  }

  if (publicEventId) {
    return (
      <PublicRegisterPage
        eventId={publicEventId}
        supabase={supabase}
        sendConfirmationEmail={sendConfirmationEmail}
        onBackToAdmin={() => { window.location.hash = ''; }}
      />
    );
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white space-y-3">
        <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs text-slate-400 font-medium">Memuat Otentikasi GII Holis Connect...</p>
      </div>
    );
  }

  if (!session) {
    return <Login onLoginSuccess={(userSession) => setSession(userSession)} />;
  }

  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-800 overflow-hidden relative">
      {mobileMenuOpen && (
        <div 
          onClick={() => setMobileMenuOpen(false)} 
          className="fixed inset-0 bg-slate-900/60 z-30 md:hidden backdrop-blur-sm"
        />
      )}

      {/* SIDEBAR NAVIGATION */}
      <aside className={`
        fixed md:static inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 shadow-xl transition-transform duration-300
        ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div 
          onClick={() => { 
            setActiveTab(currentRole === 'CHECKIN_STAFF' ? 'checkin' : 'dashboard'); 
            if (mobileMenuOpen) setMobileMenuOpen(false); 
          }}
          className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950 cursor-pointer hover:bg-slate-900 transition"
          title="Kembali ke Dashboard Overview"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-teal-600 flex items-center justify-center text-white font-bold text-xl shadow-md">
              GII
            </div>
            <div className="overflow-hidden">
              <h1 className="font-bold text-white text-sm truncate leading-tight">{branding.appName}</h1>
              <p className="text-xs text-teal-400 font-medium truncate">GII Holis Bandung</p>
            </div>
          </div>
          <button 
            onClick={(e) => { e.stopPropagation(); setMobileMenuOpen(false); }} 
            className="md:hidden text-slate-400 hover:text-white p-1"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1 scrollbar-thin scrollbar-thumb-slate-700">
          <div className="px-3 py-1 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Utama</div>
          
          {['SUPER_ADMIN', 'ADMIN', 'EVENT_ADMIN'].includes(currentRole) && (
            <>
              <SidebarItem id="dashboard" icon={<LayoutDashboard size={18} />} label="Dashboard Analytics" active={activeTab} setActive={setActiveTab} closeMobile={() => setMobileMenuOpen(false)} />
              <SidebarItem id="events" icon={<Calendar size={18} />} label="Manajemen Acara" active={activeTab} setActive={setActiveTab} badge={events.length} closeMobile={() => setMobileMenuOpen(false)} />
              <SidebarItem id="registrations" icon={<FileText size={18} />} label="Data Pendaftaran" active={activeTab} setActive={setActiveTab} closeMobile={() => setMobileMenuOpen(false)} />
            </>
          )}

          {['SUPER_ADMIN', 'ADMIN', 'CHECKIN_STAFF'].includes(currentRole) && (
            <SidebarItem id="checkin" icon={<QrCode size={18} />} label="Check-In Scanner QR" active={activeTab} setActive={setActiveTab} highlight closeMobile={() => setMobileMenuOpen(false)} />
          )}

          {['SUPER_ADMIN', 'ADMIN'].includes(currentRole) && (
            <>
              <div className="px-3 py-1 mt-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Jemaat &amp; Fasilitas</div>
              <SidebarItem id="contacts" icon={<Users size={18} />} label="Kontak & CRM Jemaat" active={activeTab} setActive={setActiveTab} statusTag="READY" closeMobile={() => setMobileMenuOpen(false)} />
              <SidebarItem id="rooms" icon={<DoorOpen size={18} />} label="Peminjaman Ruangan" active={activeTab} setActive={setActiveTab} statusTag="READY" closeMobile={() => setMobileMenuOpen(false)} />
              <SidebarItem id="giftcards" icon={<Gift size={18} />} label="Digital Gift Cards" active={activeTab} setActive={setActiveTab} statusTag="ONGOING" closeMobile={() => setMobileMenuOpen(false)} />
              <SidebarItem id="engagement" icon={<Heart size={18} />} label="Engagement Center" active={activeTab} setActive={setActiveTab} statusTag="ONGOING" closeMobile={() => setMobileMenuOpen(false)} />
            </>
          )}

          {currentRole === 'SUPER_ADMIN' && (
            <>
              <div className="px-3 py-1 mt-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Otomasi &amp; Pesan</div>
              <SidebarItem id="email" icon={<Mail size={18} />} label="Kampanye Email" active={activeTab} setActive={setActiveTab} statusTag="READY" closeMobile={() => setMobileMenuOpen(false)} />
              <SidebarItem id="whatsapp" icon={<MessageSquare size={18} />} label="Integrasi WhatsApp" active={activeTab} setActive={setActiveTab} statusTag="READY" closeMobile={() => setMobileMenuOpen(false)} />

              <div className="px-3 py-1 mt-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Sistem &amp; Pengaturan</div>
              <SidebarItem id="reports" icon={<BarChart3 size={18} />} label="Laporan & Export" active={activeTab} setActive={setActiveTab} statusTag="READY" closeMobile={() => setMobileMenuOpen(false)} />
              <SidebarItem id="roles" icon={<Shield size={18} />} label="Pengguna & Akses" active={activeTab} setActive={setActiveTab} closeMobile={() => setMobileMenuOpen(false)} />
            </>
          )}
        </nav>

        <div className="p-3 bg-slate-950 border-t border-slate-800 text-xs space-y-2">
          <div>
            <label className="block text-slate-400 mb-1 text-[11px]">Role &amp; Hak Akses Anda:</label>
            <div className="w-full bg-slate-800 text-teal-400 font-bold rounded p-2 border border-slate-700 flex items-center justify-between text-xs">
              <span>
                {currentRole === 'SUPER_ADMIN' && '🛡️ Super Admin'}
                {currentRole === 'ADMIN' && '👤 Admin'}
                {currentRole === 'EVENT_ADMIN' && '📅 Event Admin'}
                {currentRole === 'CHECKIN_STAFF' && '🎟️ Staff Check-In'}
              </span>
              <span className="text-[10px] text-slate-400 font-normal">Terverifikasi</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            className="w-full flex items-center justify-between py-2 px-3 bg-slate-800/80 hover:bg-slate-800 text-slate-200 rounded-lg text-xs font-semibold transition border border-slate-700"
          >
            <span className="flex items-center gap-2">
              {darkMode ? <Sun size={14} className="text-amber-400" /> : <Moon size={14} className="text-teal-400" />}
              {darkMode ? 'Mode Terang (Light)' : 'Mode Gelap (Dark)'}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-slate-400">
              {darkMode ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-lg text-xs font-semibold transition-all border border-rose-500/30"
          >
            <LogOut size={14} /> Keluar (Logout)
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col overflow-hidden w-full">
        <header className="h-16 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between shadow-sm z-10 shrink-0">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              <Menu size={22} />
            </button>
            <h2 className="text-sm md:text-xl font-bold text-slate-800 capitalize truncate">
              {activeTab === 'dashboard' && 'Dashboard Overview'}
              {activeTab === 'events' && 'Manajemen Acara'}
              {activeTab === 'registrations' && 'Data Pendaftaran Jemaat'}
              {activeTab === 'checkin' && 'Scanner Tiket QR'}
              {activeTab === 'contacts' && 'Kontak & CRM Jemaat'}
              {activeTab === 'rooms' && 'Peminjaman Ruangan'}
              {activeTab === 'giftcards' && 'Digital Gift Cards'}
              {activeTab === 'engagement' && 'Engagement Center'}
              {activeTab === 'email' && 'Kampanye Email'}
              {activeTab === 'whatsapp' && 'Integrasi WhatsApp'}
              {activeTab === 'reports' && 'Laporan & Export'}
              {activeTab === 'roles' && 'Pengguna & Akses'}
            </h2>
          </div>

          <div className="flex items-center gap-2 md:gap-3">
            {['SUPER_ADMIN', 'ADMIN', 'CHECKIN_STAFF'].includes(currentRole) && (
              <button 
                onClick={() => setActiveTab('checkin')}
                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 shadow-sm transition"
              >
                <QrCode size={16} /> <span className="hidden sm:inline">Buka Scanner</span> Quick
              </button>
            )}
          </div>
        </header>

        {toastMessage && (
          <div className={`px-4 md:px-6 py-2.5 text-xs font-medium text-white flex items-center justify-between transition-all shrink-0 ${toastMessage.type === 'error' ? 'bg-rose-600' : 'bg-teal-600'}`}>
            <span>{toastMessage.msg}</span>
            <button onClick={() => setToastMessage(null)} className="opacity-80 hover:opacity-100 ml-2">✕</button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50">
          {activeTab === 'dashboard' && (
            <DashboardModule
              events={events}
              contacts={contacts}
              registrations={registrations}
              setActiveTab={setActiveTab}
              currentRole={currentRole}
              isRefreshing={loadingEvents}
              onRefreshAll={() => {
                fetchRealEvents();
                fetchDashboardData();
                fetchContactsCount();
              }}
            />
          )}
          {activeTab === 'events' && <EventsModule events={events} fetchRealEvents={fetchRealEvents} loadingEvents={loadingEvents} showToast={showToast} setPublicEventId={setPublicEventId} />}
          {activeTab === 'registrations' && <RegistrationsModule events={events} showToast={showToast} onRefreshAll={() => { fetchRealEvents(); fetchDashboardData(); }} />}
          
          {activeTab === 'checkin' && (
            ['SUPER_ADMIN', 'ADMIN', 'CHECKIN_STAFF'].includes(currentRole) ? (
              <CheckInModule showToast={showToast} onCheckInSuccess={() => { fetchRealEvents(); fetchDashboardData(); }} />
            ) : (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-center text-rose-700 space-y-2">
                <h3 className="font-bold text-sm">⛔ Akses Ditolak</h3>
                <p className="text-xs">Halaman Scanner QR hanya diperuntukkan untuk Admin &amp; Super Admin.</p>
              </div>
            )
          )}

          {activeTab === 'contacts' && (
            <ContactsBirthdayModule
              supabase={supabase}
              showToast={showToast}
              onCountChange={(list) => setContacts(list)}
            />
          )}
          {activeTab === 'rooms' && (
            <RoomBookingModule supabase={supabase} showToast={showToast} />
          )}
          {activeTab === 'giftcards' && <GiftCardsModule />}
          {activeTab === 'engagement' && <EngagementModule />}
          {activeTab === 'email' && <EmailModule />}
          {activeTab === 'whatsapp' && <WhatsAppModule showToast={showToast} setActiveTab={setActiveTab} />}
          {activeTab === 'reports' && <ReportsModule events={events} showToast={showToast} />}
          
          {activeTab === 'roles' && (
            currentRole === 'SUPER_ADMIN' ? (
              <RolesModule currentRole={currentRole} setCurrentRole={setCurrentRole} showToast={showToast} />
            ) : (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-center text-rose-700 space-y-2">
                <h3 className="font-bold text-sm">⛔ Akses Ditolak</h3>
                <p className="text-xs">Halaman Pengaturan Peran &amp; Hak Akses hanya dapat diakses oleh Super Admin.</p>
              </div>
            )
          )}
        </div>
      </main>
    </div>
  );
}

function SidebarItem({ id, icon, label, active, setActive, badge, highlight, statusTag, closeMobile }) {
  const isSelected = active === id;
  return (
    <button
      onClick={() => {
        setActive(id);
        if (closeMobile) closeMobile();
      }}
      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition ${
        isSelected 
          ? 'bg-teal-600 text-white font-semibold shadow-sm' 
          : highlight 
            ? 'bg-slate-800 text-teal-400 hover:bg-slate-750' 
            : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
      }`}
    >
      <div className="flex items-center gap-2.5 truncate">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      {badge !== undefined && (
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isSelected ? 'bg-white text-teal-800' : 'bg-slate-800 text-slate-300'}`}>
          {badge}
        </span>
      )}
      {statusTag && (
        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${statusTag === 'READY' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border-amber-500/30'}`}>
          {statusTag}
        </span>
      )}
    </button>
  );
}

// ==========================================
// HELPER: KOMPONEN DONUT CHART RINGAN (SVG MURNI, TANPA LIBRARY EKSTERNAL)
// ==========================================
const CHART_COLORS = [
  '#0d9488', // Teal
  '#2563eb', // Blue
  '#e11d48', // Rose
  '#d97706', // Amber
  '#7c3aed', // Violet
  '#059669', // Emerald
  '#ea580c', // Orange
  '#64748b', // Slate (Lainnya)
];

function DonutChartCard({ title, subtitle, items, centerLabel, centerValue }) {
  const total = items.reduce((acc, item) => acc + item.value, 0);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  // Gabungkan jika opsi lebih dari 7 agar grafik tetap rapi
  const sorted = [...items].sort((a, b) => b.value - a.value);
  let displayItems = sorted;
  if (sorted.length > 7) {
    const top = sorted.slice(0, 6);
    const restVal = sorted.slice(6).reduce((sum, i) => sum + i.value, 0);
    if (restVal > 0) {
      displayItems = [...top, { label: 'Lainnya', value: restVal }];
    }
  }

  let cumulativeOffset = 0;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 md:p-5 shadow-sm flex flex-col justify-between space-y-4">
      <div>
        <h4 className="font-bold text-slate-900 text-xs md:text-sm leading-snug">{title}</h4>
        {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
      </div>

      {total === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-dashed border-slate-200">
          Belum ada data untuk grafik ini.
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
              <circle
                cx="75"
                cy="75"
                r={radius}
                fill="none"
                stroke="#f1f5f9"
                strokeWidth="22"
              />
              {displayItems.map((item, idx) => {
                const pct = item.value / total;
                const dashLength = pct * circumference;
                const dashOffset = -cumulativeOffset;
                cumulativeOffset += dashLength;
                const color =
                  item.label === 'Lainnya'
                    ? '#64748b'
                    : CHART_COLORS[idx % (CHART_COLORS.length - 1)];

                return (
                  <circle
                    key={idx}
                    cx="75"
                    cy="75"
                    r={radius}
                    fill="none"
                    stroke={color}
                    strokeWidth="22"
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-300"
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-lg font-black text-slate-900 leading-none">
                {centerValue ?? total}
              </span>
              <span className="text-[10px] font-semibold text-slate-500 mt-1">
                {centerLabel || 'Total'}
              </span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {displayItems.map((item, idx) => {
              const pct = ((item.value / total) * 100).toFixed(1);
              const color =
                item.label === 'Lainnya'
                  ? '#64748b'
                  : CHART_COLORS[idx % (CHART_COLORS.length - 1)];

              return (
                <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-slate-700 truncate" title={item.label}>
                      {item.label}
                    </span>
                  </div>
                  <div className="font-mono font-bold text-slate-900 shrink-0 text-[11px]">
                    {item.value}{' '}
                    <span className="text-slate-400 font-normal">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// MODULE 1: DASHBOARD (DENGAN DRILL-DOWN DONUT CHART ON-DEMAND)
// ==========================================
function DashboardModule({
  events,
  contacts,
  registrations,
  setActiveTab,
  currentRole,
  onRefreshAll,
  isRefreshing,
}) {
  const totalRegisteredMembers = registrations.reduce(
    (acc, r) => acc + (r.registration_members ? r.registration_members.length : 0),
    0
  );
  const totalCheckedIn = registrations.reduce(
    (acc, r) =>
      acc + (r.registration_members ? r.registration_members.filter((m) => m.checked_in).length : 0),
    0
  );

  const [selectedEventId, setSelectedEventId] = useState(null);
  const [analyticsCache, setAnalyticsCache] = useState({});
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  const loadEventAnalytics = async (evtId, forceRefresh = false) => {
    setSelectedEventId(evtId);
    if (!forceRefresh && analyticsCache[evtId]) {
      return;
    }

    setLoadingAnalytics(true);
    try {
      const { data: regList, error } = await supabase
        .from('registrations')
        .select('id, registration_members(id, category, checked_in), registration_answers(answer_value, event_form_fields(id, label, field_type))')
        .eq('event_id', evtId)
        .limit(5000);

      if (error) throw error;

      const catCount = { Umum: 0, Remaja: 0, 'Sweety Kids': 0 };
      let checkedCount = 0;
      let notCheckedCount = 0;
      const customFieldStats = {};

      (regList || []).forEach((reg) => {
        const mems = reg.registration_members || [];
        const memberCount = mems.length || 1;

        mems.forEach((m) => {
          const cat = (m.category || 'Umum').trim();
          catCount[cat] = (catCount[cat] || 0) + 1;
          if (m.checked_in) checkedCount += 1;
          else notCheckedCount += 1;
        });

        (reg.registration_answers || []).forEach((ans) => {
          const field = ans.event_form_fields;
          if (!field) return;
          if (!['radio', 'dropdown', 'checkbox'].includes(field.field_type)) return;

          if (!customFieldStats[field.id]) {
            customFieldStats[field.id] = {
              label: field.label,
              counts: {},
            };
          }

          const rawVal = String(ans.answer_value || '').trim();
          if (!rawVal) return;

          rawVal.split(', ').forEach((val) => {
            const cleanVal = val.trim() || '(Kosong)';
            customFieldStats[field.id].counts[cleanVal] =
              (customFieldStats[field.id].counts[cleanVal] || 0) + memberCount;
          });
        });
      });

      const categoryItems = Object.entries(catCount)
        .filter(([, val]) => val > 0)
        .map(([label, value]) => ({ label, value }));

      const attendanceItems = [
        { label: 'Sudah Hadir', value: checkedCount },
        { label: 'Belum Hadir', value: notCheckedCount },
      ].filter((i) => i.value > 0);

      const customCharts = Object.values(customFieldStats).map((f) => ({
        title: f.label,
        items: Object.entries(f.counts).map(([label, value]) => ({ label, value })),
      }));

      setAnalyticsCache((prev) => ({
        ...prev,
        [evtId]: {
          totalForms: (regList || []).length,
          totalMembers: checkedCount + notCheckedCount,
          mealPortions: (catCount['Umum'] || 0) + (catCount['Remaja'] || 0),
          categoryItems,
          attendanceItems,
          customCharts,
        },
      }));
    } catch (err) {
      console.error('Gagal memuat analitik acara:', err);
    } finally {
      setLoadingAnalytics(false);
    }
  };

  const selectedEvent = events.find((e) => e.id === selectedEventId);
  const activeStats = selectedEventId ? analyticsCache[selectedEventId] : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Ringkasan data jemaat, kuota acara &amp; analitik secara cepat
        </p>
        <button
          type="button"
          disabled={isRefreshing || loadingAnalytics}
          onClick={() => {
            if (onRefreshAll) onRefreshAll();
            if (selectedEventId) loadEventAnalytics(selectedEventId, true);
          }}
          className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition disabled:opacity-50"
          title="Muat ulang semua data dashboard"
        >
          <RefreshCw size={14} className={isRefreshing || loadingAnalytics ? 'animate-spin' : ''} />
          {isRefreshing ? 'Memuat...' : 'Refresh Data'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard title="Total Jemaat (CRM)" value={contacts.length} icon={<Users className="text-blue-600" size={22} />} subtext="Terdaftar di database pusat" bg="bg-blue-50" />
        <MetricCard title="Peserta Terdaftar" value={totalRegisteredMembers} icon={<FileText className="text-teal-600" size={22} />} subtext="Dari seluruh event aktif" bg="bg-teal-50" />
        <MetricCard title="Kehadiran (Checked-In)" value={totalCheckedIn} icon={<CheckCircle className="text-emerald-600" size={22} />} subtext={`${totalRegisteredMembers ? Math.round((totalCheckedIn / totalRegisteredMembers) * 100) : 0}% Tingkat kehadiran`} bg="bg-emerald-50" />
        <MetricCard title="Acara Aktif" value={events.filter((e) => e.status === 'Aktif').length} icon={<Calendar className="text-indigo-600" size={22} />} subtext="Tersimpan di database" bg="bg-indigo-50" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-4 md:p-5 shadow-sm flex flex-col">
          <div className="flex justify-between items-center pb-3 border-b border-slate-100 shrink-0">
            <h3 className="font-bold text-slate-800 text-xs md:text-sm flex items-center gap-2">
              <Calendar size={18} className="text-teal-600" /> Acara Mendatang &amp; Kuota
              <span className="text-[10px] font-medium text-slate-400 hidden sm:inline">(Klik acara untuk lihat grafik)</span>
            </h3>
            {currentRole !== 'CHECKIN_STAFF' && (
              <button onClick={() => setActiveTab('events')} className="text-xs text-teal-600 hover:underline font-semibold shrink-0">
                Kelola Semua Acara →
              </button>
            )}
          </div>

          <div className="mt-3 space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
            {events.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-dashed border-slate-200">
                Belum ada acara tersimpan.
              </div>
            ) : (
              events.map((evt) => {
                const isUnlimited = evt.capacity === null || evt.capacity === 0;
                const pct = isUnlimited ? 0 : Math.round((evt.registered / evt.capacity) * 100);
                const isSelected = selectedEventId === evt.id;

                return (
                  <div
                    key={evt.id}
                    onClick={() => loadEventAnalytics(evt.id)}
                    className={`p-3.5 border rounded-lg cursor-pointer transition flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/60 ring-2 ring-teal-500/20'
                        : 'border-slate-100 hover:border-teal-300 bg-slate-50/50'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-slate-900">{evt.name}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-teal-100 text-teal-800">{evt.category}</span>
                        {isSelected && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-teal-600 text-white">
                            📊 Sedang Dilihat
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 flex items-center gap-3 flex-wrap">
                        <span>📅 {formatDateDDMMYYYY(evt.date)}</span>
                        <span>📍 {evt.venue}</span>
                      </p>
                    </div>

                    <div className="w-full md:w-48 space-y-1 shrink-0">
                      <div className="flex justify-between text-xs font-semibold text-slate-700">
                        <span>Terisi: {evt.registered} / {isUnlimited ? '∞ Unlimited' : evt.capacity}</span>
                        {!isUnlimited && <span>{pct}%</span>}
                      </div>
                      {!isUnlimited && (
                        <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                          <div className="bg-teal-600 h-2 rounded-full" style={{ width: `${Math.min(pct, 100)}%` }}></div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 md:p-5 shadow-sm space-y-4 flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-slate-800 text-xs md:text-sm pb-3 border-b border-slate-100 flex items-center gap-2">
              <Sparkles size={18} className="text-amber-500" /> Aksi Cepat Operasional
            </h3>
            
            <div className="mt-4 space-y-2.5">
              {['SUPER_ADMIN', 'ADMIN', 'CHECKIN_STAFF'].includes(currentRole) && (
                <button onClick={() => setActiveTab('checkin')} className="w-full text-left p-3 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-900 flex items-center justify-between transition">
                  <div className="flex items-center gap-3">
                    <QrCode size={20} className="text-teal-700 shrink-0" />
                    <div>
                      <div className="font-bold text-xs">Buka Scanner Kamera QR</div>
                      <div className="text-[11px] text-teal-700">Check-in peserta di pintu masuk</div>
                    </div>
                  </div>
                  <ArrowRight size={16} className="text-teal-700 shrink-0" />
                </button>
              )}

              {currentRole !== 'CHECKIN_STAFF' && (
                <>
                  <button onClick={() => setActiveTab('events')} className="w-full text-left p-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 flex items-center justify-between transition">
                    <div className="flex items-center gap-3">
                      <Plus size={20} className="text-slate-600 shrink-0" />
                      <div>
                        <div className="font-bold text-xs">Buat Acara Baru</div>
                        <div className="text-[11px] text-slate-500">Tambah kegiatan ibadah atau seminar</div>
                      </div>
                    </div>
                    <ArrowRight size={16} className="text-slate-400 shrink-0" />
                  </button>

                  <button onClick={() => setActiveTab('rooms')} className="w-full text-left p-3 rounded-lg border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-950 flex items-center justify-between transition">
                    <div className="flex items-center gap-3">
                      <DoorOpen size={20} className="text-indigo-700 shrink-0" />
                      <div>
                        <div className="font-bold text-xs">Kelola Peminjaman Ruangan</div>
                        <div className="text-[11px] text-indigo-700">Atur jadwal GSG, Aula &amp; Ruang Rapat</div>
                      </div>
                    </div>
                    <ArrowRight size={16} className="text-indigo-700 shrink-0" />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="p-3 bg-slate-100 rounded-lg text-xs text-slate-600 border border-slate-200 flex items-center gap-2">
            <Lock size={16} className="text-slate-400 shrink-0" />
            <span>Sistem penyimpanan terenkripsi &amp; aman.</span>
          </div>
        </div>
      </div>

      {/* PANEL GRAFIK ANALITIK PER ACARA (ON-DEMAND) */}
      {!selectedEventId ? (
        <div className="bg-white/70 rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 flex flex-col items-center justify-center gap-1.5">
          <BarChart3 size={28} className="text-slate-300" />
          <p className="font-semibold text-slate-700">Grafik Analitik Per Acara</p>
          <p className="text-slate-400">
            Klik salah satu acara di bagian <strong>Acara Mendatang &amp; Kuota</strong> di atas untuk memuat Donut Chart peserta, konsumsi, kehadiran &amp; jawaban form.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div>
              <h3 className="font-bold text-sm md:text-base text-slate-900 flex items-center gap-2">
                <BarChart3 size={18} className="text-teal-600" />
                Analitik Acara: {selectedEvent?.name}
              </h3>
              {activeStats && (
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeStats.totalForms} formulir masuk • <strong>{activeStats.totalMembers} peserta</strong> •{' '}
                  <span className="text-emerald-700 font-semibold">🍱 {activeStats.mealPortions} porsi konsumsi</span>
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loadingAnalytics}
                onClick={() => loadEventAnalytics(selectedEventId, true)}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <RefreshCw size={14} className={loadingAnalytics ? 'animate-spin' : ''} />
                Refresh Grafik
              </button>
              <button
                type="button"
                onClick={() => setSelectedEventId(null)}
                className="px-3 py-2 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 rounded-lg text-xs font-semibold transition"
              >
                Tutup Grafik
              </button>
            </div>
          </div>

          {loadingAnalytics ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-500">
              <div className="w-7 h-7 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              Menghitung &amp; menyiapkan grafik analitik...
            </div>
          ) : activeStats ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <DonutChartCard
                title="Kategori Peserta"
                subtitle={`Umum + Remaja = ${activeStats.mealPortions} porsi konsumsi`}
                items={activeStats.categoryItems}
                centerLabel="Peserta"
                centerValue={activeStats.totalMembers}
              />

              <DonutChartCard
                title="Status Kehadiran (Check-In)"
                subtitle="Perbandingan peserta sudah scan QR vs belum hadir"
                items={activeStats.attendanceItems}
                centerLabel="Total Tiket"
                centerValue={activeStats.totalMembers}
              />

              {activeStats.customCharts.map((chart, cIdx) => (
                <DonutChartCard
                  key={cIdx}
                  title={chart.title}
                  subtitle="Dihitung berdasarkan jumlah peserta"
                  items={chart.items}
                  centerLabel="Peserta"
                />
              ))}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

function MetricCard({ title, value, icon, subtext, bg }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2">
      <div className="flex justify-between items-start">
        <span className="text-xs font-semibold text-slate-500">{title}</span>
        <div className={`p-2 rounded-lg ${bg}`}>{icon}</div>
      </div>
      <div className="text-2xl font-black text-slate-900">{value}</div>
      <p className="text-[11px] text-slate-500">{subtext}</p>
    </div>
  );
}

// ==========================================
// MODULE 2: EVENT MANAGEMENT (BANNER, LAGU BGM, TEMA, TUTUP LINK & DEADLINE)
// ==========================================
function EventsModule({ events, fetchRealEvents, loadingEvents, showToast }) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedEventForBuilder, setSelectedEventForBuilder] = useState(null);

  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [isUnlimited, setIsUnlimited] = useState(false);
  const [isEditUnlimited, setIsEditUnlimited] = useState(false);
  
  const [newEvent, setNewEvent] = useState({
    name: '',
    category: 'Ibadah Minggu',
    date: '',
    time: '07.30 - 10.00 WIB',
    venue: 'Main Sanctuary GII Holis',
    capacity: 200,
    allow_family: true,
    enable_qr: true,
    require_email: true,
    is_registration_open: true,
    registration_deadline: '',
    description: '',
    banner: '',
    bg_music_url: '',
    theme_color: '#0d9488',
    bg_color: '#f1f5f9',
  });

  const [editEventData, setEditEventData] = useState({
    id: '',
    name: '',
    category: 'Ibadah Minggu',
    date: '',
    time: '07.30 - 10.00 WIB',
    venue: 'Main Sanctuary GII Holis',
    capacity: 200,
    allow_family: true,
    enable_qr: true,
    require_email: true,
    is_registration_open: true,
    registration_deadline: '',
    description: '',
    banner: '',
    bg_music_url: '',
    theme_color: '#0d9488',
    bg_color: '#f1f5f9',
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

  const handleUploadEventAsset = async (file, folder, oldUrl, onSuccessUrl) => {
    if (!file) return;
    setUploadingAsset(true);
    try {
      const ext = file.name.split('.').pop();
      const filePath = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error } = await supabase.storage
        .from('event-assets')
        .upload(filePath, file, { upsert: true });

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from('event-assets')
        .getPublicUrl(filePath);

      if (oldUrl && oldUrl !== urlData.publicUrl) {
        await removeOldStorageFile(oldUrl);
      }

      onSuccessUrl(urlData.publicUrl);
      showToast('File berhasil diunggah & file lama dibersihkan!');
    } catch (err) {
      showToast(`Gagal mengunggah file: ${err.message}`, 'error');
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleToggleRegistrationOpen = async (evt) => {
    const nextState = !(evt.is_registration_open ?? true);
    const { error } = await supabase
      .from('events')
      .update({ is_registration_open: nextState })
      .eq('id', evt.id);

    if (error) {
      showToast(`Gagal mengubah status pendaftaran: ${error.message}`, 'error');
    } else {
      showToast(
        nextState
          ? `Link pendaftaran "${evt.name}" DIBUKA kembali.`
          : `Link pendaftaran "${evt.name}" DITUTUP.`
      );
      fetchRealEvents();
    }
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    setSaving(true);

    const eventId = `EVT-${Date.now()}`;
    const deadlineIso = newEvent.registration_deadline
      ? new Date(newEvent.registration_deadline).toISOString()
      : null;

    const payload = {
      id: eventId,
      name: newEvent.name,
      category: newEvent.category,
      date: newEvent.date,
      time: newEvent.time || '07.30 - 10.00 WIB',
      venue: newEvent.venue || 'Main Sanctuary GII Holis',
      capacity: isUnlimited ? null : (parseInt(newEvent.capacity, 10) || 100),
      registered: 0,
      checked_in: 0,
      status: 'Aktif',
      allow_family: newEvent.allow_family,
      enable_qr: newEvent.enable_qr,
      require_email: newEvent.require_email,
      is_registration_open: newEvent.is_registration_open ?? true,
      registration_deadline: deadlineIso,
      description: newEvent.description || 'Kegiatan Ibadah Resmi GII Holis Bandung.',
      banner: newEvent.banner.trim() || null,
      bg_music_url: newEvent.bg_music_url.trim() || null,
      theme_color: newEvent.theme_color || '#0d9488',
      bg_color: newEvent.bg_color || '#f1f5f9',
    };

    const { error } = await supabase.from('events').insert([payload]);
    setSaving(false);

    if (error) {
      showToast(`Gagal menyimpan event: ${error.message}`, 'error');
    } else {
      showToast('Acara berhasil disimpan!');
      setShowCreateModal(false);
      setNewEvent({
        name: '', category: 'Ibadah Minggu', date: '', time: '07.30 - 10.00 WIB',
        venue: 'Main Sanctuary GII Holis', capacity: 200, allow_family: true,
        enable_qr: true, require_email: true, is_registration_open: true,
        registration_deadline: '', description: '',
        banner: '', bg_music_url: '', theme_color: '#0d9488', bg_color: '#f1f5f9',
      });
      setIsUnlimited(false);
      fetchRealEvents();
    }
  };

  const handleOpenEdit = (evt) => {
    setEditEventData({
      id: evt.id,
      name: evt.name,
      category: evt.category,
      date: evt.date,
      time: evt.time || '07.30 - 10.00 WIB',
      venue: evt.venue,
      capacity: evt.capacity || 200,
      allow_family: evt.allow_family ?? true,
      enable_qr: evt.enable_qr ?? true,
      require_email: evt.require_email ?? true,
      is_registration_open: evt.is_registration_open ?? true,
      registration_deadline: toLocalDatetimeInputValue(evt.registration_deadline),
      description: evt.description || '',
      banner: evt.banner || '',
      bg_music_url: evt.bg_music_url || '',
      theme_color: evt.theme_color || '#0d9488',
      bg_color: evt.bg_color || '#f1f5f9',
    });
    setIsEditUnlimited(evt.capacity === null || evt.capacity === 0);
    setShowEditModal(true);
  };

  const handleUpdateEvent = async (e) => {
    e.preventDefault();
    setSaving(true);

    const deadlineIso = editEventData.registration_deadline
      ? new Date(editEventData.registration_deadline).toISOString()
      : null;

    const payload = {
      name: editEventData.name,
      category: editEventData.category,
      date: editEventData.date,
      time: editEventData.time,
      venue: editEventData.venue,
      capacity: isEditUnlimited ? null : (parseInt(editEventData.capacity, 10) || 100),
      allow_family: editEventData.allow_family,
      enable_qr: editEventData.enable_qr,
      require_email: editEventData.require_email,
      is_registration_open: editEventData.is_registration_open ?? true,
      registration_deadline: deadlineIso,
      description: editEventData.description,
      banner: editEventData.banner.trim() || null,
      bg_music_url: editEventData.bg_music_url.trim() || null,
      theme_color: editEventData.theme_color || '#0d9488',
      bg_color: editEventData.bg_color || '#f1f5f9',
    };

    const { error } = await supabase.from('events').update(payload).eq('id', editEventData.id);
    setSaving(false);

    if (error) {
      showToast(`Gagal memperbarui acara: ${error.message}`, 'error');
    } else {
      showToast(`Acara "${editEventData.name}" berhasil diperbarui!`);
      setShowEditModal(false);
      fetchRealEvents();
    }
  };

  const handleResetRegistrants = async (eventId, eventName) => {
    if (!window.confirm(`⚠️ KONFIRMASI RESET PENDAFTAR:\n\nApakah Anda yakin ingin menghapus SELURUH pendaftar & E-Tiket untuk acara "${eventName}"?\n\nAngka kuota pendaftar akan kembali menjadi 0. Acara tidak akan dihapus.`)) {
      return;
    }

    setSaving(true);
    const { error: deleteError } = await supabase
      .from('registrations')
      .delete()
      .eq('event_id', eventId);

    if (deleteError) {
      showToast(`Gagal mereset data pendaftar: ${deleteError.message}`, 'error');
      setSaving(false);
      return;
    }

    const { error: resetError } = await supabase
      .from('events')
      .update({ registered: 0, checked_in: 0 })
      .eq('id', eventId);

    setSaving(false);

    if (resetError) {
      showToast(`Gagal mereset hitungan kuota: ${resetError.message}`, 'error');
    } else {
      showToast(`Seluruh pendaftar "${eventName}" berhasil dihapus & kuota kembali ke 0!`);
      fetchRealEvents();
    }
  };

  const handleDeleteEvent = async (eventId, eventName) => {
    if (!window.confirm(`🚨 PERHATIAN PENUH HAPUS ACARA:\n\nApakah Anda yakin ingin menghapus ACARA "${eventName}" secara permanen?\n\nSemua pendaftar, E-Tiket, dan histori acara ini akan HILANG dari database!`)) {
      return;
    }

    setSaving(true);
    const targetEvt = events.find((e) => e.id === eventId);
    if (targetEvt) {
      await removeOldStorageFile(targetEvt.banner);
      await removeOldStorageFile(targetEvt.bg_music_url);
    }

    await supabase.from('registrations').delete().eq('event_id', eventId);
    const { error } = await supabase.from('events').delete().eq('id', eventId);
    setSaving(false);

    if (error) {
      showToast(`Gagal menghapus acara: ${error.message}`, 'error');
    } else {
      showToast(`Acara "${eventName}" berhasil dihapus permanen!`);
      fetchRealEvents();
    }
  };

  const renderDesignFields = (stateObj, setStateFn) => (
    <div className="space-y-3 bg-indigo-50/60 p-3.5 rounded-xl border border-indigo-200/80">
      <div className="text-[11px] font-bold text-indigo-900 uppercase tracking-wider flex items-center gap-1.5">
        <Palette size={13} /> Tampilan Form, Banner &amp; Lagu Background:
      </div>

      <div className="space-y-1.5">
        <label className="block font-semibold text-slate-700 flex items-center gap-1">
          <ImageIcon size={13} className="text-indigo-600" /> Gambar Banner Header (Opsional)
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={stateObj.banner}
            onChange={(e) => setStateFn({ ...stateObj, banner: e.target.value })}
            placeholder="Tempel link gambar atau upload di samping..."
            className="flex-1 p-2 bg-white border border-slate-300 rounded-lg text-xs"
          />
          <label className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg cursor-pointer text-center shrink-0 transition">
            {uploadingAsset ? 'Mengunggah...' : '📁 Upload Banner'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploadingAsset}
              onChange={(e) =>
                handleUploadEventAsset(e.target.files?.[0], 'banners', stateObj.banner, (url) =>
                  setStateFn((prev) => ({ ...prev, banner: url }))
                )
              }
            />
          </label>
        </div>
        {stateObj.banner && (
          <img
            src={stateObj.banner}
            alt="Preview Banner"
            className="w-full h-24 object-cover rounded-lg border border-slate-300 mt-1"
          />
        )}
      </div>

      <div className="space-y-1.5">
        <label className="block font-semibold text-slate-700 flex items-center gap-1">
          <Music size={13} className="text-indigo-600" /> Lagu Background Looping (MP3 - Opsional)
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={stateObj.bg_music_url}
            onChange={(e) => setStateFn({ ...stateObj, bg_music_url: e.target.value })}
            placeholder="Tempel link MP3 atau upload lagu..."
            className="flex-1 p-2 bg-white border border-slate-300 rounded-lg text-xs"
          />
          <label className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-lg cursor-pointer text-center shrink-0 transition">
            {uploadingAsset ? 'Mengunggah...' : '🎵 Upload MP3'}
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              disabled={uploadingAsset}
              onChange={(e) =>
                handleUploadEventAsset(e.target.files?.[0], 'music', stateObj.bg_music_url, (url) =>
                  setStateFn((prev) => ({ ...prev, bg_music_url: url }))
                )
              }
            />
          </label>
        </div>
        {stateObj.bg_music_url && (
          <div className="flex items-center justify-between text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded border border-emerald-200">
            <span>🎶 Lagu terpasang</span>
            <button
              type="button"
              onClick={async () => {
                await removeOldStorageFile(stateObj.bg_music_url);
                setStateFn({ ...stateObj, bg_music_url: '' });
              }}
              className="text-rose-600 font-bold underline"
            >
              Hapus Lagu
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Warna Utama (Header &amp; Tombol)</label>
          <div className="flex items-center gap-1.5 flex-wrap">
            {THEME_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setStateFn({ ...stateObj, theme_color: c.hex })}
                style={{ backgroundColor: c.hex }}
                title={c.label}
                className={`w-6 h-6 rounded-full border-2 transition ${
                  stateObj.theme_color === c.hex ? 'border-slate-900 scale-110 shadow' : 'border-white'
                }`}
              />
            ))}
            <input
              type="color"
              value={stateObj.theme_color || '#0d9488'}
              onChange={(e) => setStateFn({ ...stateObj, theme_color: e.target.value })}
              className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
              title="Pilih Warna Bebas"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">Warna Latar Halaman</label>
          <div className="flex items-center gap-1.5 flex-wrap">
            {PAGE_BG_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setStateFn({ ...stateObj, bg_color: c.hex })}
                style={{ backgroundColor: c.hex }}
                title={c.label}
                className={`w-6 h-6 rounded-full border-2 transition ${
                  stateObj.bg_color === c.hex ? 'border-slate-900 scale-110 shadow' : 'border-slate-300'
                }`}
              />
            ))}
            <input
              type="color"
              value={stateObj.bg_color || '#f1f5f9'}
              onChange={(e) => setStateFn({ ...stateObj, bg_color: e.target.value })}
              className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
              title="Pilih Warna Latar Bebas"
            />
          </div>
        </div>
      </div>
    </div>
  );

  const renderRegistrationControlFields = (stateObj, setStateFn) => {
    const rawVal = stateObj.registration_deadline || '';
    const [datePart = '', timePart = '23:59'] = rawVal.includes('T')
      ? rawVal.split('T')
      : [rawVal, '23:59'];
    const [hourPart = '23', minPart = '59'] = timePart.split(':');

    const updateDeadline = (newDate, newHour, newMin) => {
      if (!newDate) {
        setStateFn({ ...stateObj, registration_deadline: '' });
        return;
      }
      setStateFn({
        ...stateObj,
        registration_deadline: `${newDate}T${newHour}:${newMin}`,
      });
    };

    return (
      <div className="space-y-2.5 bg-amber-50/70 p-3.5 rounded-xl border border-amber-200/80">
        <div className="text-[11px] font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
          <Lock size={13} /> Status Link Pendaftaran:
        </div>

        <div className="flex items-center justify-between bg-white p-2.5 rounded-lg border border-amber-200/60">
          <div>
            <span className="font-bold text-slate-800 block">
              {stateObj.is_registration_open ? '🟢 Menerima Pendaftaran (Dibuka)' : '🔴 Pendaftaran Ditutup (Manual)'}
            </span>
            <span className="text-[10px] text-slate-500">
              Jika dimatikan, link publik tidak bisa diisi oleh jemaat.
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              setStateFn({ ...stateObj, is_registration_open: !stateObj.is_registration_open })
            }
            className={`transition ${stateObj.is_registration_open ? 'text-emerald-600' : 'text-rose-500'}`}
            title="Buka / Tutup Pendaftaran"
          >
            {stateObj.is_registration_open ? <ToggleRight size={32} /> : <ToggleLeft size={32} />}
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="font-semibold text-slate-700">
              ⏰ Tutup Otomatis pada Tanggal &amp; Jam (Format 24 Jam WIB)
            </label>
            {stateObj.registration_deadline && (
              <button
                type="button"
                onClick={() => setStateFn({ ...stateObj, registration_deadline: '' })}
                className="text-[10px] text-rose-600 font-bold hover:underline"
              >
                Hapus Batas Waktu
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="date"
              value={datePart}
              onChange={(e) => updateDeadline(e.target.value, hourPart, minPart)}
              className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs font-medium"
            />
            <div className="flex items-center justify-center border border-slate-300 rounded-lg bg-white px-2">
              <select
                value={HOURS_LIST.includes(hourPart) ? hourPart : '23'}
                disabled={!datePart}
                onChange={(e) => updateDeadline(datePart, e.target.value, minPart)}
                className="flex-1 py-2.5 bg-transparent font-mono font-bold text-slate-800 text-center cursor-pointer focus:outline-none disabled:text-slate-400"
                title="Jam (00 - 23)"
              >
                {HOURS_LIST.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
              <span className="font-bold text-slate-400 select-none">:</span>
              <select
                value={MINUTES_LIST.includes(minPart) ? minPart : '59'}
                disabled={!datePart}
                onChange={(e) => updateDeadline(datePart, hourPart, e.target.value)}
                className="flex-1 py-2.5 bg-transparent font-mono font-bold text-slate-800 text-center cursor-pointer focus:outline-none disabled:text-slate-400"
                title="Menit (00 - 59)"
              >
                {MINUTES_LIST.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              <span className="text-[11px] font-bold text-slate-500 pl-1 pr-1 select-none">WIB</span>
            </div>
          </div>

          {datePart ? (
            <p className="text-[11px] text-amber-800 font-semibold">
              Preview: Otomatis tertutup pada <strong>{formatDateDDMMYYYY(datePart)} pukul {hourPart}:{minPart} WIB</strong>
            </p>
          ) : (
            <p className="text-[10px] text-slate-500">
              Kosongkan tanggal jika ingin ditutup manual saja.
            </p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">Daftar Acara</h3>
          <p className="text-xs text-slate-500">Kelola formulir pendaftaran, batas waktu, dan kuota fleksibel real-time</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchRealEvents} className="p-2 bg-slate-200 hover:bg-slate-300 rounded-lg text-slate-700 text-xs font-semibold flex items-center gap-1" title="Refresh Data">
            <RefreshCw size={16} className={loadingEvents ? 'animate-spin' : ''} />
          </button>
          <button onClick={() => setShowCreateModal(true)} className="bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs px-4 py-2.5 rounded-lg flex items-center justify-center gap-2 shadow w-full sm:w-auto">
            <Plus size={16} /> Buat Acara Baru
          </button>
        </div>
      </div>

      {loadingEvents ? (
        <div className="p-12 text-center text-slate-500 text-xs">
          <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          Memuat data acara...
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500 text-xs space-y-3">
          <Calendar size={36} className="mx-auto text-slate-300" />
          <p className="font-semibold text-slate-700">Belum Ada Acara</p>
          <p className="text-slate-400">Klik tombol &quot;Buat Acara Baru&quot; di atas untuk menambahkan acara perdana.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {events.map(evt => {
            const isUnlim = evt.capacity === null || evt.capacity === 0;
            const registerUrl = `${window.location.origin}/#/register/${evt.id}`;
            const isQrOn = evt.enable_qr ?? true;
            const isEmailOn = evt.require_email ?? true;
            const isFamilyOn = evt.allow_family ?? true;
            const isManualOpen = evt.is_registration_open ?? true;
            const isDeadlinePassed =
              evt.registration_deadline && new Date(evt.registration_deadline).getTime() <= Date.now();
            const isEffectivelyOpen = isManualOpen && !isDeadlinePassed;

            return (
              <div key={evt.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col justify-between">
                <div>
                  <div className="h-32 bg-slate-800 relative">
                    <img src={evt.banner} alt={evt.name} className="w-full h-full object-cover opacity-75" />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="bg-slate-900/80 text-white px-2.5 py-1 rounded text-[11px] font-bold backdrop-blur-sm">
                        {evt.category}
                      </span>
                      {evt.bg_music_url && (
                        <span className="bg-indigo-600/90 text-white px-2 py-1 rounded text-[10px] font-bold">
                          🎵 BGM
                        </span>
                      )}
                    </div>
                    <div className="absolute top-3 right-3 flex items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider text-white ${
                          isEffectivelyOpen ? 'bg-emerald-500' : 'bg-rose-600'
                        }`}
                      >
                        {!isManualOpen
                          ? 'DITUTUP MANUAL'
                          : isDeadlinePassed
                            ? 'DITUTUP OTOMATIS'
                            : 'FORM DIBUKA'}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 md:p-5 space-y-4">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <h4 className="font-bold text-slate-900 text-base">{evt.name}</h4>
                        <p className="text-xs text-slate-500 line-clamp-2 mt-1">{evt.description}</p>
                      </div>
                      
                      <div className="flex items-center gap-1 shrink-0">
                        <button 
                          onClick={() => handleOpenEdit(evt)} 
                          className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
                          title="Edit Acara Ini"
                        >
                          <Edit size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <div>📅 <strong>Tanggal:</strong> {formatDateDDMMYYYY(evt.date)}</div>
                      <div>
                        {(() => {
                          const slots = (evt.time || '')
                            .split(/\s*(?:\||•|\n)\s*/)
                            .map((s) => s.trim())
                            .filter(Boolean);

                          if (slots.length <= 1) {
                            return (
                              <>
                                ⏰ <strong>Waktu:</strong> {evt.time}
                              </>
                            );
                          }

                          return (
                            <div>
                              <div>⏰ <strong>Waktu :</strong></div>
                              <div className="pl-5 mt-0.5 space-y-0.5">
                                {slots.map((slot, idx) => (
                                  <div key={idx}>
                                    Kebaktian {idx + 1} : {slot}
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                      <div className="sm:col-span-2">📍 <strong>Lokasi:</strong> {evt.venue}</div>
                      {evt.registration_deadline && (
                        <div className={`sm:col-span-2 font-semibold ${isDeadlinePassed ? 'text-rose-600' : 'text-amber-700'}`}>
                          🔒 <strong>Batas Daftar:</strong> {formatDeadlineWIB(evt.registration_deadline)}
                          {isDeadlinePassed ? ' (Lewat)' : ''}
                        </div>
                      )}
                      <div>👨‍👩‍👧‍👦 <strong>Tipe:</strong> {isFamilyOn ? 'Rombongan' : 'Individu'}</div>
                      <div>
                        <strong>Fitur:</strong>{' '}
                        {isQrOn && isEmailOn ? (
                          <span className="bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded text-[10px] border border-emerald-300">
                            🎟️ E-Tiket QR + Email
                          </span>
                        ) : isQrOn ? (
                          <span className="bg-teal-100 text-teal-800 font-bold px-2 py-0.5 rounded text-[10px] border border-teal-300">
                            🎟️ E-Tiket QR Code Only
                          </span>
                        ) : (
                          <span className="bg-slate-200 text-slate-700 font-semibold px-2 py-0.5 rounded text-[10px]">
                            📝 Tanpa QR Code
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 md:p-5 pt-0 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-2 border-t border-slate-100 gap-2">
                    <div className="text-xs">
                      <span className="text-slate-500">Pendaftar: </span>
                      <strong className="text-teal-700 font-bold">{evt.registered}</strong> / {isUnlim ? '∞ Unlimited' : `${evt.capacity} Porsi`}
                    </div>
                    
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleToggleRegistrationOpen(evt)}
                        className={`p-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 border transition ${
                          isManualOpen
                            ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200'
                        }`}
                        title={isManualOpen ? 'Tutup Link Pendaftaran Secara Manual' : 'Buka Kembali Link Pendaftaran'}
                      >
                        {isManualOpen ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                        {isManualOpen ? 'Tutup Form' : 'Buka Form'}
                      </button>

                      <button 
                        onClick={() => setSelectedEventForBuilder(evt)} 
                        className="p-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg text-xs font-bold flex items-center justify-center gap-1 border border-indigo-200"
                        title="Desain Pertanyaan Form & Batas Kuota Sesi"
                      >
                        <ListPlus size={14} /> Form Builder
                      </button>

                      <button onClick={() => {
                        window.location.hash = `#/register/${evt.id}`;
                      }} className="p-2 bg-teal-50 text-teal-700 hover:bg-teal-100 rounded-lg text-xs font-bold flex items-center justify-center gap-1 border border-teal-200">
                        <Ticket size={14} /> Form
                      </button>

                      <button onClick={() => {
                        navigator.clipboard.writeText(registerUrl);
                        showToast(`URL disalin: ${registerUrl}`);
                      }} className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg text-xs flex items-center justify-center gap-1 border border-slate-200" title="Salin Link Pendaftaran Publik">
                        <Copy size={14} /> Link
                      </button>

                      <button 
                        onClick={() => handleResetRegistrants(evt.id, evt.name)} 
                        className="p-2 bg-amber-50 text-amber-700 hover:bg-amber-100 rounded-lg text-xs font-bold flex items-center justify-center gap-1 border border-amber-200"
                        title="Reset/Flush Kuota Pendaftar ke 0"
                      >
                        <RotateCcw size={14} /> Flush
                      </button>

                      <button 
                        onClick={() => handleDeleteEvent(evt.id, evt.name)} 
                        className="p-2 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-lg text-xs font-bold flex items-center justify-center gap-1 border border-rose-200"
                        title="Hapus Acara Permanen"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedEventForBuilder && (
        <DynamicFormBuilderModal
          event={selectedEventForBuilder}
          supabase={supabase}
          showToast={showToast}
          onClose={() => setSelectedEventForBuilder(null)}
        />
      )}

      {/* MODAL BUAT ACARA BARU */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden border border-slate-200 my-8 max-h-[92vh] flex flex-col"> 
            <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center shrink-0">
              <h3 className="font-bold text-sm">Tambah Acara Baru</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleCreateEvent} className="p-6 space-y-4 text-xs overflow-y-auto">
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Nama Acara *</label>
                <input required type="text" value={newEvent.name} onChange={e => setNewEvent({...newEvent, name: e.target.value})} placeholder="Contoh: Peresmian Gedung Baru GII Hok Im Tong Holis" className="w-full p-2.5 border rounded-lg border-slate-300 focus:ring-1 focus:ring-teal-500" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">Kategori</label>
                  <select value={newEvent.category} onChange={e => setNewEvent({...newEvent, category: e.target.value})} className="w-full p-2.5 border rounded-lg border-slate-300 font-medium">
                    <option value="Ibadah Minggu">Ibadah Minggu</option>
                    <option value="Natal">Natal</option>
                    <option value="Paskah">Paskah</option>
                    <option value="Youth Gathering">Youth Gathering</option>
                    <option value="Seminar / Konferensi">Seminar / Konferensi</option>
                    <option value="Lain-lain">Lain-lain</option>
                  </select>
                </div>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="font-semibold text-slate-700">Kapasitas Maksimal</label>
                    <label className="flex items-center gap-1 cursor-pointer text-[11px] text-teal-700 font-bold">
                      <input 
                        type="checkbox" 
                        checked={isUnlimited} 
                        onChange={e => setIsUnlimited(e.target.checked)}
                      />
                      <span>Tanpa Batas (∞)</span>
                    </label>
                  </div>
                  <input 
                    type="number" 
                    disabled={isUnlimited}
                    value={isUnlimited ? '' : newEvent.capacity} 
                    onChange={e => setNewEvent({...newEvent, capacity: e.target.value})} 
                    placeholder={isUnlimited ? "Kapasitas Tidak Terbatas" : "1300"}
                    className="w-full p-2.5 border rounded-lg border-slate-300 disabled:bg-slate-100 disabled:text-slate-400" 
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">Tanggal Acara *</label>
                  <input type="date" required value={newEvent.date} onChange={e => setNewEvent({...newEvent, date: e.target.value})} className="w-full p-2.5 border rounded-lg border-slate-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">Jam / Waktu</label>
                  <TimeRangePicker
                    value={newEvent.time}
                    onChange={(val) => setNewEvent({ ...newEvent, time: val })}
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700">Tempat / Ruangan</label>
                <input type="text" value={newEvent.venue} onChange={e => setNewEvent({...newEvent, venue: e.target.value})} className="w-full p-2.5 border rounded-lg border-slate-300" />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700">Kata-kata Pengantar / Deskripsi Acara</label>
                <textarea rows={3} value={newEvent.description} onChange={e => setNewEvent({...newEvent, description: e.target.value})} placeholder="Masukkan kata-kata pengantar panjang, ayat Alkitab, atau pengumuman..." className="w-full p-2.5 border rounded-lg border-slate-300 font-sans"></textarea>
              </div>

              {renderRegistrationControlFields(newEvent, setNewEvent)}

              {renderDesignFields(newEvent, setNewEvent)}

              <div className="space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <label className="block text-[11px] font-bold text-slate-600 uppercase">Pengaturan Fitur Acara:</label>

                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">🎟️ Terbitkan E-Tiket &amp; QR Code</span>
                  <input type="checkbox" checked={newEvent.enable_qr} onChange={e => setNewEvent({...newEvent, enable_qr: e.target.checked})} className="w-4 h-4 text-teal-600 rounded" />
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">✉️ Minta Email &amp; Kirim Otomatis</span>
                  <input type="checkbox" checked={newEvent.require_email} onChange={e => setNewEvent({...newEvent, require_email: e.target.checked})} className="w-4 h-4 text-teal-600 rounded" />
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">👨‍👩‍👧‍👦 Izinkan Pendaftaran Keluarga / Rombongan</span>
                  <input type="checkbox" checked={newEvent.allow_family} onChange={e => setNewEvent({...newEvent, allow_family: e.target.checked})} className="w-4 h-4 text-teal-600 rounded" />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 border rounded-lg text-slate-600">Batal</button>
                <button type="submit" disabled={saving || uploadingAsset} className="px-4 py-2 bg-teal-600 text-white font-bold rounded-lg hover:bg-teal-700 disabled:opacity-50">
                  {saving ? 'Menyimpan...' : 'Simpan Acara'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDIT ACARA */}
      {showEditModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden border border-slate-200 my-8 max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center shrink-0">
              <h3 className="font-bold text-sm">Edit Acara: {editEventData.name}</h3>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleUpdateEvent} className="p-6 space-y-4 text-xs overflow-y-auto">
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Nama Acara *</label>
                <input required type="text" value={editEventData.name} onChange={e => setEditEventData({...editEventData, name: e.target.value})} className="w-full p-2.5 border rounded-lg border-slate-300 focus:ring-1 focus:ring-teal-500" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">Kategori</label>
                  <select value={editEventData.category} onChange={e => setEditEventData({...editEventData, category: e.target.value})} className="w-full p-2.5 border rounded-lg border-slate-300 font-medium">
                    <option value="Ibadah Minggu">Ibadah Minggu</option>
                    <option value="Natal">Natal</option>
                    <option value="Paskah">Paskah</option>
                    <option value="Youth Gathering">Youth Gathering</option>
                    <option value="Seminar / Konferensi">Seminar / Konferensi</option>
                    <option value="Lain-lain">Lain-lain</option>
                  </select>
                </div>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="font-semibold text-slate-700">Kapasitas Maksimal</label>
                    <label className="flex items-center gap-1 cursor-pointer text-[11px] text-teal-700 font-bold">
                      <input 
                        type="checkbox" 
                        checked={isEditUnlimited} 
                        onChange={e => setIsEditUnlimited(e.target.checked)}
                      />
                      <span>Tanpa Batas (∞)</span>
                    </label>
                  </div>
                  <input 
                    type="number" 
                    disabled={isEditUnlimited}
                    value={isEditUnlimited ? '' : editEventData.capacity} 
                    onChange={e => setEditEventData({...editEventData, capacity: e.target.value})} 
                    placeholder={isEditUnlimited ? "Kapasitas Tidak Terbatas" : "1300"}
                    className="w-full p-2.5 border rounded-lg border-slate-300 disabled:bg-slate-100 disabled:text-slate-400" 
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">Tanggal Acara *</label>
                  <input type="date" required value={editEventData.date} onChange={e => setEditEventData({...editEventData, date: e.target.value})} className="w-full p-2.5 border rounded-lg border-slate-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">Jam / Waktu</label>
                  <TimeRangePicker
                    value={editEventData.time}
                    onChange={(val) => setEditEventData({ ...editEventData, time: val })}
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700">Tempat / Ruangan</label>
                <input type="text" value={editEventData.venue} onChange={e => setEditEventData({...editEventData, venue: e.target.value})} className="w-full p-2.5 border rounded-lg border-slate-300" />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700">Kata-kata Pengantar / Deskripsi Acara</label>
                <textarea rows={3} value={editEventData.description} onChange={e => setEditEventData({...editEventData, description: e.target.value})} placeholder="Masukkan kata-kata pengantar panjang, ayat Alkitab, atau pengumuman..." className="w-full p-2.5 border rounded-lg border-slate-300 font-sans"></textarea>
              </div>

              {renderRegistrationControlFields(editEventData, setEditEventData)}

              {renderDesignFields(editEventData, setEditEventData)}

              <div className="space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <label className="block text-[11px] font-bold text-slate-600 uppercase">Pengaturan Fitur Acara:</label>

                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">🎟️ Terbitkan E-Tiket &amp; QR Code</span>
                  <input type="checkbox" checked={editEventData.enable_qr} onChange={e => setEditEventData({...editEventData, enable_qr: e.target.checked})} className="w-4 h-4 text-teal-600 rounded" />
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">✉️ Minta Email &amp; Kirim Otomatis</span>
                  <input type="checkbox" checked={editEventData.require_email} onChange={e => setEditEventData({...editEventData, require_email: e.target.checked})} className="w-4 h-4 text-teal-600 rounded" />
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">👨‍👩‍👧‍👦 Izinkan Pendaftaran Keluarga / Rombongan</span>
                  <input type="checkbox" checked={editEventData.allow_family} onChange={e => setEditEventData({...editEventData, allow_family: e.target.checked})} className="w-4 h-4 text-teal-600 rounded" />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 border rounded-lg text-slate-600">Batal</button>
                <button type="submit" disabled={saving || uploadingAsset} className="px-4 py-2 bg-teal-600 text-white font-bold rounded-lg hover:bg-teal-700 disabled:opacity-50">
                  {saving ? 'Memperbarui...' : 'Perbarui Acara'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
// ==========================================
// MODULE 3: CHECK-IN SCANNER QR REAL (ANTI-DOUBLE SCAN + TOMBOL LANJUT)
// ==========================================
function playBeepSound(type = 'success') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.setValueAtTime(165, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    }
  } catch (e) {
    // Abaikan jika audio diblokir browser
  }
}

function CheckInModule({ showToast, onCheckInSuccess }) {
  const [scanResult, setScanResult] = useState(null);
  const [loadingCheckIn, setLoadingCheckIn] = useState(false);
  const [isScannerPaused, setIsScannerPaused] = useState(false);
  const [manualTicketInput, setManualTicketInput] = useState('');
  const [recentCheckIns, setRecentCheckIns] = useState([]);
  const [cameraError, setCameraError] = useState(null);

  const isProcessingRef = React.useRef(false);
  const scannerRef = React.useRef(null);

  useEffect(() => {
    let isMounted = true;

    const loadScriptAndStart = () => {
      if (window.Html5Qrcode) {
        initScanner();
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
      script.async = true;
      script.onload = () => {
        if (isMounted) initScanner();
      };
      script.onerror = () => {
        if (isMounted) setCameraError("Gagal memuat library pemindai QR.");
      };
      document.body.appendChild(script);
    };

    const initScanner = async () => {
      try {
        if (!document.getElementById("reader")) return;
        const html5QrCode = new window.Html5Qrcode("reader");
        scannerRef.current = html5QrCode;

        const config = { 
          fps: 10, 
          qrbox: { width: 240, height: 240 },
          aspectRatio: 1.0
        };

        await html5QrCode.start(
          { facingMode: "environment" },
          config,
          (decodedText) => {
            if (!isProcessingRef.current) {
              handleProcessCheckIn(decodedText.trim(), true);
            }
          }
        );
      } catch (err) {
        console.warn("Gagal pakai kamera belakang, mencoba kamera default:", err);
        try {
          if (scannerRef.current && isMounted) {
            await scannerRef.current.start(
              { facingMode: "user" },
              { fps: 10, qrbox: { width: 240, height: 240 } },
              (decodedText) => {
                if (!isProcessingRef.current) {
                  handleProcessCheckIn(decodedText.trim(), true);
                }
              }
            );
          }
        } catch (fallbackErr) {
          console.error("Kamera gagal diakses penuh:", fallbackErr);
          if (isMounted) {
            setCameraError("Kamera tidak dapat diakses otomatis. Pastikan izin kamera di browser sudah diizinkan (Allow).");
          }
        }
      }
    };

    loadScriptAndStart();

    return () => {
      isMounted = false;
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().then(() => scannerRef.current.clear()).catch(err => console.error("Error stop scanner:", err));
      }
    };
  }, []);

  const handleResumeScanner = () => {
    setScanResult(null);
    setIsScannerPaused(false);
    isProcessingRef.current = false;
    try {
      if (scannerRef.current && scannerRef.current.getState() === 3) {
        scannerRef.current.resume();
      }
    } catch (e) {
      // Abaikan
    }
  };

  const handleProcessCheckIn = async (rawTicketId, fromCamera = false) => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    setLoadingCheckIn(true);
    setScanResult(null);

    if (fromCamera) {
      setIsScannerPaused(true);
      try {
        if (scannerRef.current && scannerRef.current.isScanning) {
          scannerRef.current.pause(true);
        }
      } catch (e) {
        // Abaikan
      }
    }

    let cleanTicketId = rawTicketId.trim();
    if (cleanTicketId.includes('TKT-')) {
      const match = cleanTicketId.match(/TKT-\d+/);
      if (match) cleanTicketId = match[0];
    }

    const { data: ticket, error } = await supabase
      .from('registration_members')
      .select('*, registrations(name, whatsapp, event_id)')
      .eq('ticket_id', cleanTicketId)
      .single();

    if (error || !ticket) {
      playBeepSound('error');
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      setScanResult({
        status: 'INVALID',
        message: `Tiket "${cleanTicketId}" Tidak Ditemukan!`,
        ticketId: cleanTicketId
      });
      if (showToast) showToast(`Tiket ${cleanTicketId} tidak valid!`, 'error');
      setLoadingCheckIn(false);
      if (!fromCamera) isProcessingRef.current = false;
      return;
    }

    if (ticket.checked_in) {
      playBeepSound('error');
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      setScanResult({
        status: 'ALREADY_USED',
        message: `TIKET SUDAH TERPAKAI!`,
        ticket,
        checkInTime: ticket.check_in_time
      });
      if (showToast) showToast(`Tiket ${ticket.name} sudah dipakai pada ${ticket.check_in_time}`, 'error');
      setLoadingCheckIn(false);
      if (!fromCamera) isProcessingRef.current = false;
      return;
    }

    const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
    
    const { data: updatedRows, error: updateError } = await supabase
      .from('registration_members')
      .update({ 
        checked_in: true, 
        check_in_time: nowTime 
      })
      .eq('id', ticket.id)
      .eq('checked_in', false)
      .select();

    if (updateError) {
      playBeepSound('error');
      setScanResult({
        status: 'ERROR',
        message: `Gagal Update Status: ${updateError.message}`
      });
      setLoadingCheckIn(false);
      if (!fromCamera) isProcessingRef.current = false;
      return;
    }

    if (!updatedRows || updatedRows.length === 0) {
      playBeepSound('error');
      setScanResult({
        status: 'ALREADY_USED',
        message: `TIKET SUDAH TERPAKAI!`,
        ticket,
        checkInTime: nowTime
      });
      setLoadingCheckIn(false);
      if (!fromCamera) isProcessingRef.current = false;
      return;
    }

    if (ticket.registrations?.event_id) {
      const { data: eventData } = await supabase
        .from('events')
        .select('checked_in')
        .eq('id', ticket.registrations.event_id)
        .single();

      if (eventData) {
        await supabase
          .from('events')
          .update({ checked_in: (eventData.checked_in || 0) + 1 })
          .eq('id', ticket.registrations.event_id);
      }
    }

    playBeepSound('success');
    if (navigator.vibrate) navigator.vibrate(120);

    const successData = {
      status: 'SUCCESS',
      message: 'VERIFIKASI BERHASIL',
      ticket: { ...ticket, checked_in: true, check_in_time: nowTime }
    };

    setScanResult(successData);
    setRecentCheckIns(prev => {
      const filtered = prev.filter(item => item.id !== successData.ticket.id);
      return [successData.ticket, ...filtered.slice(0, 9)];
    });
    if (showToast) showToast(`Check-in Berhasil: ${ticket.name} (${ticket.ticket_id})`);
    if (onCheckInSuccess) onCheckInSuccess();
    
    setLoadingCheckIn(false);
    if (!fromCamera) isProcessingRef.current = false;
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (manualTicketInput.trim()) {
      handleProcessCheckIn(manualTicketInput.trim().toUpperCase(), false);
      setManualTicketInput('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h3 className="font-bold text-base text-slate-900">Scanner Tiket QR (Pintu Masuk)</h3>
          <p className="text-xs text-slate-500">Arahkan kamera ke QR Code E-Tiket jemaat untuk verifikasi kehadiran real-time</p>
        </div>
        <span className={`px-3 py-1 text-xs font-bold rounded-full border w-fit ${
          isScannerPaused 
            ? 'bg-amber-50 text-amber-700 border-amber-200' 
            : 'bg-teal-50 text-teal-700 border-teal-200'
        }`}>
          {isScannerPaused ? '⏸️ Menunggu Konfirmasi Petugas' : '🟢 Kamera Siap Scan'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-xs text-slate-700 uppercase tracking-wider">Kamera Pemindai</h4>
            {isScannerPaused && (
              <button
                type="button"
                onClick={handleResumeScanner}
                className="text-xs font-bold text-teal-700 hover:text-teal-800 underline"
              >
                Aktifkan Kamera Lagi
              </button>
            )}
          </div>
          
          <div className="overflow-hidden rounded-xl border-2 border-slate-200 bg-slate-900 min-h-[260px] flex items-center justify-center relative">
            <div id="reader" className="w-full h-full min-h-[240px]"></div>

            {isScannerPaused && !loadingCheckIn && (
              <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center space-y-3 z-10">
                <p className="text-xs text-slate-300 font-medium">
                  Pemindaian dijeda sementara agar tidak terjadi double-scan.
                </p>
                <button
                  type="button"
                  onClick={handleResumeScanner}
                  className="px-5 py-3 bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-teal-600/30 flex items-center gap-2 transition"
                >
                  <Camera size={16} /> Scan Peserta Berikutnya
                </button>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs">
              ⚠️ {cameraError}
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="pt-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Atau Ketik Kode Tiket Manual:</label>
            <div className="flex gap-2">
              <input 
                type="text" 
                value={manualTicketInput}
                onChange={e => setManualTicketInput(e.target.value)}
                placeholder="Contoh: TKT-678170" 
                className="flex-1 p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono font-bold uppercase focus:ring-1 focus:ring-teal-500"
              />
              <button type="submit" disabled={loadingCheckIn} className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg disabled:opacity-50">
                Verifikasi
              </button>
            </div>
          </form>
        </div>

        <div className="space-y-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm min-h-[280px] flex flex-col justify-center">
            <h4 className="font-bold text-xs text-slate-700 uppercase tracking-wider mb-3">Hasil Pemindaian Terbaru</h4>

            {loadingCheckIn ? (
              <div className="text-center py-8 space-y-2">
                <div className="w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
                <p className="text-xs text-slate-500 font-medium">Memverifikasi tiket ke database...</p>
              </div>
            ) : !scanResult ? (
              <div className="text-center py-8 text-slate-400 space-y-2">
                <QrCode size={48} className="mx-auto text-slate-300" />
                <p className="text-xs">Arahkan kamera ke QR Code tiket untuk melihat status verifikasi</p>
              </div>
            ) : scanResult.status === 'SUCCESS' ? (
              <div className="bg-emerald-50 border-2 border-emerald-400 rounded-xl p-5 text-center space-y-3 shadow-sm">
                <div className="w-14 h-14 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto text-2xl font-bold shadow-md">
                  ✓
                </div>
                <div>
                  <span className="bg-emerald-200 text-emerald-900 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                    ✅ VERIFIKASI BERHASIL (SILAKAN MASUK)
                  </span>
                  <h3 className="font-black text-xl text-slate-900 mt-2">{scanResult.ticket.name}</h3>
                  <p className="text-xs text-slate-600 font-mono mt-0.5">
                    {scanResult.ticket.ticket_id} • {scanResult.ticket.category}
                  </p>
                </div>
                <div className="text-xs text-emerald-800 pt-2 border-t border-emerald-200">
                  Waktu Masuk: <strong>{scanResult.ticket.check_in_time}</strong>
                </div>
                {isScannerPaused && (
                  <button
                    type="button"
                    onClick={handleResumeScanner}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow transition flex items-center justify-center gap-2"
                  >
                    <Camera size={16} /> Scan Peserta Berikutnya
                  </button>
                )}
              </div>
            ) : scanResult.status === 'ALREADY_USED' ? (
              <div className="bg-rose-50 border-2 border-rose-400 rounded-xl p-5 text-center space-y-3 shadow-sm">
                <div className="w-14 h-14 bg-rose-500 text-white rounded-full flex items-center justify-center mx-auto text-2xl font-bold shadow-md">
                  ✕
                </div>
                <div>
                  <span className="bg-rose-200 text-rose-900 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                    ⛔ TIKET SUDAH TERPAKAI
                  </span>
                  <h3 className="font-black text-xl text-slate-900 mt-2">{scanResult.ticket.name}</h3>
                  <p className="text-xs text-rose-700 font-semibold mt-1">
                    Tiket ini sudah pernah di-scan sebelumnya pada <strong>{scanResult.checkInTime}</strong>
                  </p>
                </div>
                {isScannerPaused && (
                  <button
                    type="button"
                    onClick={handleResumeScanner}
                    className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow transition flex items-center justify-center gap-2"
                  >
                    <Camera size={16} /> Scan Peserta Berikutnya
                  </button>
                )}
              </div>
            ) : (
              <div className="bg-amber-50 border-2 border-amber-400 rounded-xl p-5 text-center space-y-3 shadow-sm">
                <div className="w-14 h-14 bg-amber-500 text-white rounded-full flex items-center justify-center mx-auto text-2xl font-bold shadow-md">
                  !
                </div>
                <div>
                  <span className="bg-amber-200 text-amber-900 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                    ⚠️ TIKET TIDAK VALID
                  </span>
                  <p className="text-xs text-amber-900 font-bold mt-2">{scanResult.message}</p>
                </div>
                {isScannerPaused && (
                  <button
                    type="button"
                    onClick={handleResumeScanner}
                    className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow transition flex items-center justify-center gap-2"
                  >
                    <Camera size={16} /> Scan Ulang / Peserta Berikutnya
                  </button>
                )}
              </div>
            )}
          </div>

          {recentCheckIns.length > 0 && (
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2">
              <h5 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Riwayat Check-In Berhasil Sesi Ini ({recentCheckIns.length})
              </h5>
              <div className="space-y-1.5">
                {recentCheckIns.map(item => (
                  <div key={item.id} className="p-2.5 bg-slate-50 rounded-lg flex justify-between items-center text-xs border border-slate-100">
                    <div>
                      <span className="font-bold text-slate-900">{item.name}</span>
                      <span className="text-[10px] text-slate-500 font-mono ml-2">({item.ticket_id})</span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                      ✓ {item.check_in_time}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MODULE 4: DATA REGISTRASI & PENDAFTARAN JEMAAT
// ==========================================
function getCategoryBadgeStyle(category) {
  const cat = (category || 'Umum').trim();
  if (cat === 'Remaja') {
    return 'bg-indigo-100 text-indigo-800 border-indigo-200';
  }
  if (cat === 'Sweety Kids') {
    return 'bg-amber-100 text-amber-800 border-amber-200';
  }
  return 'bg-slate-200/80 text-slate-700 border-slate-300';
}

function RegistrationsModule({ events, showToast, onRefreshAll }) {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedEventId, setSelectedEventId] = useState('ALL');
  const [sessionFilter, setSessionFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [activeQrModal, setActiveQrModal] = useState(null);
  const [processingId, setProcessingId] = useState(null);

  // State untuk Modal Edit Pendaftaran & Anggota Rombongan
  const [editingReg, setEditingReg] = useState(null);
  const [removedMemberIds, setRemovedMemberIds] = useState([]);
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchRegistrations = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('registrations')
      .select('*, events(name, enable_qr), registration_members(*), registration_answers(*, event_form_fields(label))')
      .order('created_at', { ascending: false })
      .limit(5000);

    if (error) {
      console.error("Error fetching registrations:", error);
      if (showToast) showToast(`Gagal memuat data: ${error.message}`, 'error');
    } else {
      setRegistrations(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRegistrations();
  }, []);

  // Buka Modal Edit untuk 1 Pendaftaran
  const handleOpenEditReg = (reg) => {
    const sortedMembers = [...(reg.registration_members || [])].sort((a, b) =>
      String(a.id).localeCompare(String(b.id))
    );
    setEditingReg({
      id: reg.id,
      event_id: reg.event_id,
      eventName: reg.events?.name || 'Event GII Holis',
      whatsapp: reg.whatsapp || '',
      email: reg.email || '',
      members: sortedMembers.map((m) => ({
        id: m.id,
        ticket_id: m.ticket_id,
        name: m.name || '',
        category: m.category || 'Umum',
        checked_in: Boolean(m.checked_in),
        isNew: false,
      })),
    });
    setRemovedMemberIds([]);
  };

  const handleEditMemberField = (idx, field, value) => {
    setEditingReg((prev) => {
      const updated = prev.members.map((m, i) => (i === idx ? { ...m, [field]: value } : m));
      return { ...prev, members: updated };
    });
  };

  const handleAddEditMember = () => {
    setEditingReg((prev) => ({
      ...prev,
      members: [
        ...prev.members,
        {
          id: `MEM-${Date.now()}-${prev.members.length}`,
          ticket_id: `TKT-${Math.floor(100000 + Math.random() * 900000)}`,
          name: '',
          category: 'Umum',
          checked_in: false,
          isNew: true,
        },
      ],
    }));
  };

  const handleRemoveEditMember = (idx) => {
    if (!editingReg || editingReg.members.length <= 1) {
      if (showToast) showToast('Minimal harus ada 1 peserta dalam pendaftaran.', 'error');
      return;
    }
    const target = editingReg.members[idx];
    if (!target.isNew) {
      setRemovedMemberIds((prev) => [...prev, target.id]);
    }
    setEditingReg((prev) => ({
      ...prev,
      members: prev.members.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveEditReg = async (e) => {
    e.preventDefault();
    if (!editingReg) return;

    const cleanMembers = editingReg.members.map((m) => ({
      ...m,
      name: m.name.trim(),
    }));

    if (cleanMembers.some((m) => !m.name)) {
      if (showToast) showToast('Semua kolom nama peserta wajib diisi.', 'error');
      return;
    }

    setSavingEdit(true);
    try {
      const picName = cleanMembers[0].name;

      // 1. Update data utama di tabel registrations
      const { error: regErr } = await supabase
        .from('registrations')
        .update({
          name: picName,
          whatsapp: editingReg.whatsapp.trim(),
          email: editingReg.email.trim(),
        })
        .eq('id', editingReg.id);

      if (regErr) throw regErr;

      // 2. Hapus anggota yang dihapus dari daftar
      if (removedMemberIds.length > 0) {
        const { error: delErr } = await supabase
          .from('registration_members')
          .delete()
          .in('id', removedMemberIds);
        if (delErr) throw delErr;
      }

      // 3. Update anggota lama
      const existingMems = cleanMembers.filter((m) => !m.isNew);
      for (const mem of existingMems) {
        const { error: updErr } = await supabase
          .from('registration_members')
          .update({ name: mem.name, category: mem.category })
          .eq('id', mem.id);
        if (updErr) throw updErr;
      }

      // 4. Insert anggota baru (jika ditambah admin)
      const newMems = cleanMembers.filter((m) => m.isNew);
      if (newMems.length > 0) {
        const { error: insErr } = await supabase
          .from('registration_members')
          .insert(
            newMems.map((m) => ({
              id: m.id,
              registration_id: editingReg.id,
              ticket_id: m.ticket_id,
              name: m.name,
              category: m.category,
            }))
          );
        if (insErr) throw insErr;
      }

      // 5. Sinkronkan ulang counter events.registered & checked_in
      if (editingReg.event_id) {
        const { data: allEvtRegs } = await supabase
          .from('registrations')
          .select('registration_members(id, checked_in)')
          .eq('event_id', editingReg.event_id)
          .limit(5000);

        if (allEvtRegs) {
          let totalRegCount = 0;
          let totalCheckedCount = 0;
          allEvtRegs.forEach((r) => {
            const list = r.registration_members || [];
            totalRegCount += list.length;
            totalCheckedCount += list.filter((x) => x.checked_in).length;
          });
          await supabase
            .from('events')
            .update({ registered: totalRegCount, checked_in: totalCheckedCount })
            .eq('id', editingReg.event_id);
        }
      }

      if (showToast) showToast(`Data pendaftaran "${picName}" berhasil diperbarui!`);
      setEditingReg(null);
      setRemovedMemberIds([]);
      await fetchRegistrations();
      if (onRefreshAll) onRefreshAll();
    } catch (err) {
      if (showToast) showToast(`Gagal menyimpan perubahan: ${err.message}`, 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleManualCheckIn = async (member, eventId) => {
    if (processingId) return;
    setProcessingId(member.id);

    const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';

    const { error } = await supabase
      .from('registration_members')
      .update({ 
        checked_in: true, 
        check_in_time: nowTime 
      })
      .eq('id', member.id);

    if (error) {
      if (showToast) showToast(`Gagal Check-In: ${error.message}`, 'error');
      setProcessingId(null);
      return;
    }

    if (eventId) {
      const { data: eventData } = await supabase
        .from('events')
        .select('checked_in')
        .eq('id', eventId)
        .single();

      if (eventData) {
        await supabase
          .from('events')
          .update({ checked_in: (eventData.checked_in || 0) + 1 })
          .eq('id', eventId);
      }
    }

    if (showToast) showToast(`Berhasil Check-In Manual: ${member.name} (${member.ticket_id})`);
    
    setRegistrations(prevRegs => prevRegs.map(reg => ({
      ...reg,
      registration_members: reg.registration_members.map(m => 
        m.id === member.id ? { ...m, checked_in: true, check_in_time: nowTime } : m
      )
    })));

    if (onRefreshAll) onRefreshAll();
    setProcessingId(null);
  };

  const getRegSession = (reg) => {
    const answers = reg.registration_answers || [];
    const timeAns = answers.find((a) => {
      const label = String(a.event_form_fields?.label || '').toLowerCase();
      const val = String(a.answer_value || '').toLowerCase();
      return label.includes('jam kebaktian') || val.includes('07.30') || val.includes('10.30');
    });
    const valStr = String(timeAns?.answer_value || '');
    if (valStr.includes('07.30') || /ku\s*1/i.test(valStr)) return 'KU 1';
    if (valStr.includes('10.30') || /ku\s*2/i.test(valStr)) return 'KU 2';
    return 'Lainnya';
  };

  const eventFilteredRegs = registrations.filter(
    (reg) => selectedEventId === 'ALL' || reg.event_id === selectedEventId
  );

  const sessionBreakdown = {
    'KU 1': { total: 0, umum: 0, remaja: 0, kids: 0, meal: 0 },
    'KU 2': { total: 0, umum: 0, remaja: 0, kids: 0, meal: 0 },
  };

  eventFilteredRegs.forEach((reg) => {
    const ses = getRegSession(reg);
    if (!sessionBreakdown[ses]) return;
    (reg.registration_members || []).forEach((mem) => {
      const cat = (mem.category || 'Umum').trim();
      sessionBreakdown[ses].total += 1;
      if (cat === 'Remaja') {
        sessionBreakdown[ses].remaja += 1;
        sessionBreakdown[ses].meal += 1;
      } else if (cat === 'Sweety Kids') {
        sessionBreakdown[ses].kids += 1;
      } else {
        sessionBreakdown[ses].umum += 1;
        sessionBreakdown[ses].meal += 1;
      }
    });
  });

  const sessionFilteredRegs = eventFilteredRegs.filter(
    (reg) => sessionFilter === 'ALL' || getRegSession(reg) === sessionFilter
  );

  const categorySummary = sessionFilteredRegs.reduce(
    (acc, reg) => {
      (reg.registration_members || []).forEach((mem) => {
        const cat = (mem.category || 'Umum').trim();
        if (cat === 'Remaja') acc.remaja += 1;
        else if (cat === 'Sweety Kids') acc.sweetyKids += 1;
        else acc.umum += 1;
      });
      return acc;
    },
    { umum: 0, remaja: 0, sweetyKids: 0 }
  );
  const totalMealPortions = categorySummary.umum + categorySummary.remaja;

  const filteredRegs = sessionFilteredRegs.filter((reg) => {
    const matchSearch =
      reg.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reg.whatsapp.includes(searchQuery) ||
      (reg.registration_members &&
        reg.registration_members.some(
          (m) =>
            m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            m.ticket_id.toLowerCase().includes(searchQuery.toLowerCase())
        ));
    return matchSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h3 className="font-bold text-base text-slate-900">Data Pendaftaran Jemaat</h3>
          <p className="text-xs text-slate-500">Daftar seluruh jemaat &amp; E-Tiket yang telah diterbitkan</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <select 
            value={selectedEventId} 
            onChange={e => setSelectedEventId(e.target.value)}
            className="p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
          >
            <option value="ALL">Semua Acara</option>
            {events.map(e => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>

          <select 
            value={sessionFilter} 
            onChange={e => setSessionFilter(e.target.value)}
            className="p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
          >
            <option value="ALL">Semua Jam Kebaktian</option>
            <option value="KU 1">KU 1 (07.30 WIB)</option>
            <option value="KU 2">KU 2 (10.30 WIB)</option>
          </select>

          <button onClick={fetchRegistrations} className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 text-xs font-semibold flex items-center gap-1">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh Data
          </button>
        </div>
      </div>

      {/* Breakdown Per Jam Kebaktian (KU 1 vs KU 2) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {[
          { key: 'KU 1', label: 'KU 1 (Jam 07.30 WIB)', badgeStyle: 'bg-sky-50 text-sky-700 border-sky-200' },
          { key: 'KU 2', label: 'KU 2 (Jam 10.30 WIB)', badgeStyle: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
        ].map((ses) => {
          const stat = sessionBreakdown[ses.key];
          const isActive = sessionFilter === ses.key;
          return (
            <div
              key={ses.key}
              onClick={() => setSessionFilter(isActive ? 'ALL' : ses.key)}
              className={`bg-white p-4 rounded-xl border cursor-pointer transition shadow-sm ${
                isActive ? 'border-teal-600 ring-2 ring-teal-500/20' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${ses.badgeStyle}`}>
                  ⏰ {ses.label}
                </span>
                <span className="text-[11px] font-semibold text-teal-700">
                  {isActive ? '✓ Sedang Difilter (Klik untuk Semua)' : 'Klik untuk filter'}
                </span>
              </div>

              <div className="flex items-baseline justify-between mt-2.5">
                <div>
                  <span className="text-2xl font-black text-slate-900">{stat.total}</span>
                  <span className="text-xs text-slate-500 ml-1.5 font-medium">peserta</span>
                </div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                  🍱 {stat.meal} porsi konsumsi
                </span>
              </div>

              <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap gap-3 text-[11px] text-slate-600 font-medium">
                <span>Umum: <strong className="text-slate-900">{stat.umum}</strong></span>
                <span>•</span>
                <span>Remaja: <strong className="text-slate-900">{stat.remaja}</strong></span>
                <span>•</span>
                <span>Sweety Kids: <strong className="text-slate-900">{stat.kids}</strong></span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Ringkasan Kategori Peserta & Jatah Konsumsi */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500">
            Kategori: Umum {sessionFilter !== 'ALL' && `(${sessionFilter})`}
          </div>
          <div className="text-xl font-black text-slate-900 mt-0.5">{categorySummary.umum} <span className="text-xs font-normal text-slate-400">orang</span></div>
          <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">✓ Dapat konsumsi</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-indigo-200/80 shadow-sm">
          <div className="text-[11px] font-semibold text-indigo-700">
            Kategori: Remaja {sessionFilter !== 'ALL' && `(${sessionFilter})`}
          </div>
          <div className="text-xl font-black text-indigo-900 mt-0.5">{categorySummary.remaja} <span className="text-xs font-normal text-indigo-400">orang</span></div>
          <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">✓ Dapat konsumsi</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-amber-200/80 shadow-sm">
          <div className="text-[11px] font-semibold text-amber-700">
            Kategori: Sweety Kids {sessionFilter !== 'ALL' && `(${sessionFilter})`}
          </div>
          <div className="text-xl font-black text-amber-900 mt-0.5">{categorySummary.sweetyKids} <span className="text-xs font-normal text-amber-500">anak</span></div>
          <div className="text-[10px] text-slate-500 font-medium mt-0.5">— Tidak dihitung konsumsi</div>
        </div>

        <div className="bg-emerald-50 p-3.5 rounded-xl border border-emerald-300 shadow-sm">
          <div className="text-[11px] font-bold text-emerald-900">
            🍱 Total Porsi Konsumsi {sessionFilter !== 'ALL' && `(${sessionFilter})`}
          </div>
          <div className="text-xl font-black text-emerald-800 mt-0.5">{totalMealPortions} <span className="text-xs font-semibold text-emerald-700">porsi</span></div>
          <div className="text-[10px] text-emerald-700 mt-0.5">Umum ({categorySummary.umum}) + Remaja ({categorySummary.remaja})</div>
        </div>
      </div>

      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center gap-2">
        <Search size={16} className="text-slate-400 ml-1" />
        <input 
          type="text" 
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Cari nama jemaat, nomor WhatsApp, atau kode tiket (contoh: TKT-678170)..." 
          className="w-full text-xs bg-transparent focus:outline-none"
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery('')} className="text-xs text-slate-400 hover:text-slate-600">✕</button>
        )}
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500 bg-white rounded-xl border border-slate-200">
          <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          Memuat data pendaftaran jemaat...
        </div>
      ) : filteredRegs.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500 text-xs space-y-2">
          <FileText size={36} className="mx-auto text-slate-300" />
          <p className="font-semibold text-slate-700">Belum Ada Data Pendaftaran</p>
          <p className="text-slate-400">Pendaftaran publik jemaat akan muncul di sini secara otomatis.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRegs.map(reg => {
            const hasQr = reg.events?.enable_qr ?? true;
            return (
              <div key={reg.id} className="bg-white rounded-xl border border-slate-200 p-4 md:p-5 shadow-sm space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900">{reg.name}</span>
                      <span className="text-[10px] bg-teal-50 text-teal-700 border border-teal-200 px-2 py-0.5 rounded-full font-semibold">
                        Pendaftar Utama
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      📱 {reg.whatsapp} {reg.email && `| ✉️ ${reg.email}`}
                    </p>
                    
                    {reg.registration_answers && reg.registration_answers.length > 0 && (
                      <div className="mt-2 space-y-1 bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs">
                        <div className="text-[10px] font-bold text-indigo-700 uppercase">Jawaban Form Kustom:</div>
                        {reg.registration_answers.map(ans => (
                          <div key={ans.id} className="text-slate-700">
                            <strong>{ans.event_form_fields?.label || 'Pertanyaan'}:</strong>{' '}
                            {ans.answer_value.startsWith('http') ? (
                              <a href={ans.answer_value} target="_blank" rel="noopener noreferrer" className="text-indigo-600 underline font-semibold">
                                Lihat File Terlampir
                              </a>
                            ) : (
                              <span className="text-teal-800 font-semibold">{ans.answer_value}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="text-left sm:text-right text-xs flex flex-col sm:items-end gap-1.5">
                    <span className="font-semibold text-teal-800 bg-teal-100 px-2.5 py-1 rounded-md">
                      {reg.events?.name || 'Event GII Holis'}
                    </span>
                    <p className="text-[10px] text-slate-400">ID: {reg.id}</p>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleOpenEditReg(reg)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold text-[11px] transition"
                        title="Edit Nama, Kategori, atau Tambah/Hapus Anggota Rombongan"
                      >
                        <Edit size={12} /> Edit Peserta
                      </button>

                      {hasQr && (
                        <a
                          href={buildAdminToUserWaLink({
                            regId: reg.id,
                            eventName: reg.events?.name || 'Event GII Holis',
                            picName: reg.name,
                            userPhone: reg.whatsapp,
                            totalTickets: reg.registration_members?.length || 1,
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[11px] transition"
                          title="Kirim Link E-Tiket ke WA Jemaat"
                        >
                          <MessageSquare size={12} /> Kirim WA
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Daftar Tiket Terbit ({reg.registration_members?.length || 0} Peserta)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {reg.registration_members?.map(mem => {
                      const catLabel = mem.category || 'Umum';
                      return (
                        <div key={mem.id} className={`p-3 rounded-lg border flex flex-col justify-between text-xs gap-3 ${mem.checked_in ? 'bg-emerald-50/60 border-emerald-200' : 'bg-slate-50 border-slate-200 hover:border-slate-300'}`}>
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <div className="font-bold text-slate-900 text-sm">{mem.name}</div>
                              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                <span className="text-[10px] font-mono font-bold text-teal-700">{mem.ticket_id}</span>
                                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${getCategoryBadgeStyle(catLabel)}`}>
                                  {catLabel}
                                </span>
                              </div>
                            </div>
                            
                            {hasQr && (
                              <button 
                                onClick={() => setActiveQrModal({ member: mem, eventName: reg.events?.name, eventId: reg.event_id })}
                                className="p-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md shadow-sm transition shrink-0" 
                                title="Tampilkan QR Code"
                              >
                                <QrCode size={16} />
                              </button>
                            )}
                          </div>

                          <div className="pt-2 border-t border-slate-200/60 flex justify-between items-center">
                            {mem.checked_in ? (
                              <span className="w-full text-center px-2 py-1 bg-emerald-100 text-emerald-800 text-[11px] font-bold rounded-md border border-emerald-300">
                                ✓ Hadir ({mem.check_in_time || 'Checked-In'})
                              </span>
                            ) : (
                              <button
                                disabled={processingId === mem.id}
                                onClick={() => handleManualCheckIn(mem, reg.event_id)}
                                className="w-full py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-md shadow-sm transition flex items-center justify-center gap-1 disabled:opacity-50"
                              >
                                {processingId === mem.id ? 'Memproses...' : '✓ Set Hadir Manual'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL EDIT PENDAFTAR & ANGGOTA ROMBONGAN */}
      {editingReg && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200 my-8 max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-bold text-sm">Edit Data Peserta &amp; Rombongan</h3>
                <p className="text-[11px] text-slate-400">{editingReg.eventName} • {editingReg.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingReg(null)}
                className="text-slate-400 hover:text-white font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditReg} className="p-5 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">No. WhatsApp PIC</label>
                  <input
                    type="text"
                    value={editingReg.whatsapp}
                    onChange={(e) => setEditingReg({ ...editingReg, whatsapp: e.target.value })}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email (Opsional)</label>
                  <input
                    type="email"
                    value={editingReg.email}
                    onChange={(e) => setEditingReg({ ...editingReg, email: e.target.value })}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800">
                    Daftar Peserta ({editingReg.members.length} Orang)
                  </label>
                  <span className="text-[10px] text-slate-500">Baris #1 = Pendaftar Utama (PIC)</span>
                </div>

                {editingReg.members.map((mem, idx) => (
                  <div
                    key={mem.id}
                    className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center gap-2"
                  >
                    <div className="flex items-center gap-2 flex-1">
                      <span className="px-2 py-1 rounded bg-teal-700 text-white font-bold text-[10px] shrink-0">
                        {idx === 0 ? 'PIC' : `#${idx + 1}`}
                      </span>
                      <input
                        required
                        type="text"
                        value={mem.name}
                        onChange={(e) => handleEditMemberField(idx, 'name', e.target.value)}
                        placeholder="Nama lengkap peserta..."
                        className="flex-1 p-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-900"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={mem.category}
                        onChange={(e) => handleEditMemberField(idx, 'category', e.target.value)}
                        className="p-2 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800"
                      >
                        <option value="Umum">Umum</option>
                        <option value="Remaja">Remaja</option>
                        <option value="Sweety Kids">Sweety Kids</option>
                      </select>

                      {editingReg.members.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveEditMember(idx)}
                          className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold border border-rose-200"
                          title="Hapus Peserta Ini"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleAddEditMember}
                  className="w-full py-2.5 px-3 rounded-xl border-2 border-dashed border-teal-500 bg-teal-50/70 hover:bg-teal-100 text-teal-800 font-bold flex items-center justify-center gap-1.5 transition"
                >
                  <UserPlus size={15} /> + Tambah Anggota Keluarga (Terbitkan Tiket Baru)
                </button>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingReg(null)}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold shadow disabled:opacity-50"
                >
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeQrModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 text-center space-y-4 border border-slate-200">
            <div className="flex justify-between items-center border-b pb-3">
              <span className="text-xs font-bold text-teal-700 uppercase tracking-wider">E-Tiket Jemaat</span>
              <button onClick={() => setActiveQrModal(null)} className="text-slate-400 hover:text-slate-600 p-1 font-bold">✕</button>
            </div>

            <div className="space-y-1">
              <h3 className="font-bold text-base text-slate-900">{activeQrModal.member.name}</h3>
              <p className="text-xs text-slate-500">
                {activeQrModal.eventName || 'GII Holis Event'} • <strong>{activeQrModal.member.category || 'Umum'}</strong>
              </p>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 inline-block mx-auto shadow-inner">
              <img 
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${activeQrModal.member.ticket_id}`} 
                alt="QR Code Tiket" 
                className="w-48 h-48 mx-auto rounded-lg bg-white p-1"
              />
            </div>

            <div className="font-mono text-sm font-bold text-teal-800 bg-teal-50 py-1.5 px-4 rounded-lg border border-teal-200 inline-block">
              {activeQrModal.member.ticket_id}
            </div>

            <div className="pt-2 flex gap-2">
              {!activeQrModal.member.checked_in && (
                <button 
                  onClick={() => {
                    handleManualCheckIn(activeQrModal.member, activeQrModal.eventId);
                    setActiveQrModal(null);
                  }}
                  className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition"
                >
                  ✓ Hadir Manual
                </button>
              )}
              <button 
                onClick={() => setActiveQrModal(null)} 
                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// MODULE: KAMPANYE EMAIL
// ==========================================
function EmailModule() {
  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
      <div className="flex items-center gap-3 border-b pb-4 border-slate-100">
        <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center font-bold">
          ✉️
        </div>
        <div>
          <h3 className="font-bold text-base text-slate-900">Integrasi Email Service Google Workspace SMTP (OAuth2)</h3>
          <p className="text-xs text-slate-500">Status Otomasi Pengiriman Email Konfirmasi Tiket Jemaat</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-900">Status API Gmail OAuth2:</span>
            <span className="bg-emerald-200 text-emerald-800 px-2 py-0.5 rounded font-bold text-[10px]">AKTIF (SERVERLESS)</span>
          </div>
          <p className="text-emerald-800">
            Email konfirmasi tiket akan terkirim secara otomatis via Vercel Backend Serverless Function tiap jemaat selesai mengisi form pendaftaran.
          </p>
        </div>

        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1 font-mono text-[11px]">
          <div><strong>Service:</strong> Google Workspace SMTP (OAuth2)</div>
          <div><strong>Credentials:</strong> Secured via Vercel Serverless</div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MODULE: INTEGRASI WHATSAPP GATEWAY (FONNTE API)
// ==========================================
function WhatsAppModule({ showToast, setActiveTab }) {
  const [testing, setTesting] = useState(false);

  const handleTestCron = async () => {
    setTesting(true);
    try {
      const res = await fetch('/api/cron-birthday?manual=true');
      const data = await res.json();
      if (data.status === 'SKIPPED') {
        showToast('FONNTE_TOKEN belum terbaca di Vercel. Pastikan sudah Redeploy.', 'error');
      } else if (data.status === 'COMPLETED') {
        const sent = data.results?.filter((r) => r.status === 'SENT').length || 0;
        showToast(`Berhasil! Terkirim ke ${sent} jemaat + notifikasi Ko Yafet.`);
      } else {
        showToast(data.message || 'Pengecekan selesai.');
      }
    } catch (err) {
      showToast('Gagal menghubungi endpoint WhatsApp Cron.', 'error');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4 border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center font-bold text-lg">
            💬
          </div>
          <div>
            <h3 className="font-bold text-base text-slate-900">Integrasi WhatsApp Gateway (Fonnte API)</h3>
            <p className="text-xs text-slate-500">Otomasi Ucapan Ulang Tahun Jemaat &amp; Notifikasi Penginjil GII Holis</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('contacts')}
          className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-lg shadow"
        >
          Buka Database Ulang Tahun →
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-900">Status Gateway Fonnte:</span>
            <span className="bg-emerald-200 text-emerald-800 px-2 py-0.5 rounded font-bold text-[10px]">AKTIF (SERVERLESS)</span>
          </div>
          <p className="text-emerald-800 leading-relaxed">
            Vercel Cron Job berjalan otomatis setiap hari pukul <strong>07.00 WIB</strong> untuk mengirim ucapan ulang tahun ke jemaat dan pengingat doa ke Penginjil.
          </p>
        </div>

        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 font-mono text-[11px]">
          <div><strong>Jadwal Cron:</strong> Setiap Hari 07.00 WIB (00:00 UTC)</div>
          <div><strong>Notif Penginjil:</strong> Ko Yafet (6282257730347)</div>
          <div><strong>Token Status:</strong> Secured via Vercel (FONNTE_TOKEN)</div>
        </div>
      </div>

      <div className="pt-2 flex justify-end">
        <button
          type="button"
          disabled={testing}
          onClick={handleTestCron}
          className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg disabled:opacity-50"
        >
          {testing ? 'Menjalankan Pengecekan...' : '🚀 Jalankan Cek & Kirim Ulang Tahun Sekarang'}
        </button>
      </div>
    </div>
  );
}

// ==========================================
// MODULE: MANAJEMEN USER & ROLES (FULL CRUD SUPABASE)
// ==========================================
function RolesModule({ currentRole, setCurrentRole, showToast }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [newUser, setNewUser] = useState({ email: '', name: '', role: 'ADMIN', password: '' });
  const [editUser, setEditUser] = useState({ id: '', name: '', email: '', role: 'ADMIN', status: 'Aktif' });

  const fetchUsers = async () => {
    setLoading(true);
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) {
      console.error('Gagal memuat profil pengguna:', error);
      if (showToast) showToast('Gagal memuat data pengguna', 'error');
    } else {
      setUsers(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!newUser.email || !newUser.name || !newUser.password) {
      showToast('Mohon lengkapi email, nama, dan password.', 'error');
      return;
    }

    setSaving(true);

    const { data: currentSessionData } = await supabase.auth.getSession();
    const adminSession = currentSessionData?.session;

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: newUser.email,
      password: newUser.password,
      options: {
        data: {
          role: newUser.role,
          name: newUser.name
        }
      }
    });

    if (adminSession) {
      await supabase.auth.setSession({
        access_token: adminSession.access_token,
        refresh_token: adminSession.refresh_token
      });
    }

    if (authError) {
      showToast(`Gagal mendaftarkan akun auth: ${authError.message}`, 'error');
      setSaving(false);
      return;
    }

    const userId = authData?.user?.id;

    if (!userId) {
      showToast('Gagal mendapatkan UUID user dari Supabase Auth.', 'error');
      setSaving(false);
      return;
    }

    const { error: profileError } = await supabase.from('profiles').upsert([{
      id: userId,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      status: 'Aktif'
    }]);

    setSaving(false);

    if (profileError) {
      showToast(`Gagal menyimpan profil: ${profileError.message}`, 'error');
    } else {
      showToast(`Berhasil menambahkan pengguna ${newUser.name}!`);
      setShowAddModal(false);
      setNewUser({ email: '', name: '', role: 'ADMIN', password: '' });
      fetchUsers();
    }
  };

  const handleOpenEdit = (user) => {
    setEditUser({ id: user.id, name: user.name, email: user.email, role: user.role, status: user.status || 'Aktif' });
    setShowEditModal(true);
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase.from('profiles').update({ name: editUser.name, role: editUser.role, status: editUser.status }).eq('id', editUser.id);
    setSaving(false);

    if (error) {
      showToast(`Gagal memperbarui pengguna: ${error.message}`, 'error');
    } else {
      showToast(`Pengguna ${editUser.name} berhasil diperbarui!`);
      setShowEditModal(false);
      fetchUsers();
    }
  };

  const handleDeleteUser = async (id, name) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus akses untuk ${name}?`)) return;
    
    const { error, count } = await supabase
      .from('profiles')
      .delete({ count: 'exact' })
      .eq('id', id);

    if (error) {
      showToast(`Gagal menghapus user: ${error.message}`, 'error');
    } else if (count === 0) {
      showToast(`Gagal menghapus ${name}: Akses ditolak oleh kebijakan database (RLS) atau data sudah tidak ada.`, 'error');
    } else {
      showToast(`Pengguna ${name} berhasil dihapus dari database.`);
      setUsers(prevUsers => prevUsers.filter(user => user.id !== id));
      fetchUsers();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h3 className="font-bold text-base text-slate-900">Manajemen Pengguna &amp; Hak Akses</h3>
          <p className="text-xs text-slate-500">Kelola akun Super Admin, Admin Operasional, dan Staff Check-In</p>
        </div>
        <button onClick={() => setShowAddModal(true)} className="bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs px-4 py-2.5 rounded-lg flex items-center justify-center gap-2 shadow">
          <UserPlus size={16} /> Tambah Pengguna Baru
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500">
            <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            Memuat data pengguna dari Supabase...
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            Belum ada data pengguna tersimpan di tabel profiles. Klik &quot;Tambah Pengguna Baru&quot; untuk mulai.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <th className="p-3 font-semibold">Nama &amp; Email</th>
                  <th className="p-3 font-semibold">Peran (Role)</th>
                  <th className="p-3 font-semibold">Status</th>
                  <th className="p-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map(u => (
                  <tr key={u.id} className="hover:bg-slate-50/50">
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{u.name}</div>
                      <div className="text-slate-500 font-mono text-[11px]">{u.email}</div>
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-1 rounded text-[10px] font-bold ${
                        u.role === 'SUPER_ADMIN' ? 'bg-purple-100 text-purple-800' :
                        u.role === 'ADMIN' ? 'bg-teal-100 text-teal-800' :
                        u.role === 'EVENT_ADMIN' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-800'
                      }`}>
                        {u.role === 'SUPER_ADMIN' && '🛡️ Super Admin'}
                        {u.role === 'ADMIN' && '👤 Admin (Utama + Jemaat & Fasilitas)'}
                        {u.role === 'EVENT_ADMIN' && '📅 Event Admin'}
                        {u.role === 'CHECKIN_STAFF' && '🎟️ Staff Check-In'}
                      </span>
                    </td>
                    <td className="p-3">
                      <span className="text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded text-[10px] font-bold">
                        {u.status || 'Aktif'}
                      </span>
                    </td>
                    <td className="p-3 text-right space-x-2">
                      <button onClick={() => handleOpenEdit(u)} className="text-teal-600 hover:underline font-semibold">Edit</button>
                      <button onClick={() => handleDeleteUser(u.id, u.name)} className="text-rose-600 hover:underline font-semibold">Hapus</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">Tambah Pengguna Baru ke Supabase</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleAddUser} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Nama Lengkap *</label>
                <input required type="text" value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})} placeholder="Contoh: Admin GII Holis" className="w-full p-2.5 border rounded-lg border-slate-300" />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Email Login *</label>
                <input required type="email" value={newUser.email} onChange={e => setNewUser({...newUser, email: e.target.value})} placeholder="admin@giiholis.org" className="w-full p-2.5 border rounded-lg border-slate-300" />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Password Login *</label>
                <input required minLength={6} type="password" value={newUser.password} onChange={e => setNewUser({...newUser, password: e.target.value})} placeholder="Minimal 6 karakter" className="w-full p-2.5 border rounded-lg border-slate-300" />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Hak Akses (Role)</label>
                <select value={newUser.role} onChange={e => setNewUser({...newUser, role: e.target.value})} className="w-full p-2.5 border rounded-lg border-slate-300 font-medium">
                  <option value="ADMIN">Admin (Menu Utama + Jemaat &amp; Fasilitas)</option>
                  <option value="SUPER_ADMIN">Super Admin (Akses Semua Menu)</option>
                  <option value="CHECKIN_STAFF">Staff Check-In (Hanya Scanner QR)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 border rounded-lg text-slate-600">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 bg-teal-600 text-white font-bold rounded-lg hover:bg-teal-700 disabled:opacity-50">
                  {saving ? 'Menyimpan...' : 'Simpan Pengguna'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center">
              <h3 className="font-bold text-sm">Edit Pengguna: {editUser.name}</h3>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleUpdateUser} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Nama Lengkap *</label>
                <input required type="text" value={editUser.name} onChange={e => setEditUser({...editUser, name: e.target.value})} className="w-full p-2.5 border rounded-lg border-slate-300" />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Email Login (Read-only)</label>
                <input disabled type="email" value={editUser.email} className="w-full p-2.5 border rounded-lg border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed" />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Hak Akses (Role)</label>
                <select value={editUser.role} onChange={e => setEditUser({...editUser, role: e.target.value})} className="w-full p-2.5 border rounded-lg border-slate-300 font-medium">
                  <option value="ADMIN">Admin (Menu Utama + Jemaat &amp; Fasilitas)</option>
                  <option value="SUPER_ADMIN">Super Admin (Akses Semua Menu)</option>
                  <option value="CHECKIN_STAFF">Staff Check-In (Hanya Scanner QR)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700">Status Akun</label>
                <select value={editUser.status} onChange={e => setEditUser({...editUser, status: e.target.value})} className="w-full p-2.5 border rounded-lg border-slate-300 font-medium">
                  <option value="Aktif">Aktif</option>
                  <option value="Non-Aktif">Non-Aktif</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 border rounded-lg text-slate-600">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 bg-teal-600 text-white font-bold rounded-lg hover:bg-teal-700 disabled:opacity-50">
                  {saving ? 'Memperbarui...' : 'Perbarui Pengguna'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// MODULE: LAPORAN & EXPORT EXCEL (.XLSX)
// ==========================================
function ReportsModule({ events, showToast }) {
  const [selectedEventId, setSelectedEventId] = useState('ALL');
  const [exporting, setExporting] = useState(false);
  const [stats, setStats] = useState({
    totalReg: 0,
    totalTickets: 0,
    totalCheckedIn: 0,
    umum: 0,
    remaja: 0,
    sweetyKids: 0,
  });
  const [loadingStats, setLoadingStats] = useState(true);

  const loadSummaryStats = async (evtId) => {
    setLoadingStats(true);
    let query = supabase
      .from('registrations')
      .select('id, event_id, registration_members(id, checked_in, category)')
      .limit(5000);

    if (evtId !== 'ALL') {
      query = query.eq('event_id', evtId);
    }

    const { data } = await query;
    if (data) {
      const totalReg = data.length;
      let totalTickets = 0;
      let totalCheckedIn = 0;
      let umum = 0;
      let remaja = 0;
      let sweetyKids = 0;

      data.forEach((r) => {
        const mems = r.registration_members || [];
        totalTickets += mems.length;
        totalCheckedIn += mems.filter((m) => m.checked_in).length;
        mems.forEach((m) => {
          const cat = (m.category || 'Umum').trim();
          if (cat === 'Remaja') remaja += 1;
          else if (cat === 'Sweety Kids') sweetyKids += 1;
          else umum += 1;
        });
      });

      setStats({ totalReg, totalTickets, totalCheckedIn, umum, remaja, sweetyKids });
    }
    setLoadingStats(false);
  };

  useEffect(() => {
    loadSummaryStats(selectedEventId);
  }, [selectedEventId]);

  const ensureXlsxLibrary = () =>
    new Promise((resolve, reject) => {
      if (window.XLSX) return resolve(window.XLSX);
      const script = document.createElement('script');
      script.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
      script.async = true;
      script.onload = () => (window.XLSX ? resolve(window.XLSX) : reject(new Error('Gagal inisialisasi XLSX')));
      script.onerror = () => reject(new Error('Gagal mengunduh library Excel dari CDN.'));
      document.body.appendChild(script);
    });

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const XLSX = await ensureXlsxLibrary();

      let query = supabase
        .from('registrations')
        .select('*, events(name, date, venue), registration_members(*), registration_answers(*, event_form_fields(label))')
        .order('created_at', { ascending: true })
        .limit(5000);

      if (selectedEventId !== 'ALL') {
        query = query.eq('event_id', selectedEventId);
      }

      const { data: regList, error } = await query;
      if (error) throw error;

      if (!regList || regList.length === 0) {
        if (showToast) showToast('Belum ada data pendaftar untuk di-export.', 'error');
        setExporting(false);
        return;
      }

      const customLabels = [];
      regList.forEach((reg) => {
        (reg.registration_answers || []).forEach((ans) => {
          const lbl = ans.event_form_fields?.label;
          if (lbl && !customLabels.includes(lbl)) {
            customLabels.push(lbl);
          }
        });
      });

      const rows = [];
      let rowNum = 1;

      regList.forEach((reg) => {
        const answerMap = {};
        (reg.registration_answers || []).forEach((ans) => {
          const lbl = ans.event_form_fields?.label;
          if (lbl) answerMap[lbl] = ans.answer_value || '-';
        });

        const members = reg.registration_members || [];
        const createdTime = reg.created_at
          ? new Date(reg.created_at).toLocaleString('id-ID', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })
          : '-';

        members.forEach((mem, mIdx) => {
          const categoryLabel = (mem.category || 'Umum').trim();
          const getsMeal = categoryLabel === 'Umum' || categoryLabel === 'Remaja';

          const baseRow = {
            'No': rowNum++,
            'ID Pendaftaran': reg.id,
            'Kode Tiket': mem.ticket_id,
            'Nama Acara': reg.events?.name || '-',
            'Tanggal Acara': formatDateDDMMYYYY(reg.events?.date) || '-',
            'Nama Peserta': mem.name,
            'Kategori Peserta': categoryLabel,
            'Jatah Konsumsi': getsMeal ? 'Ya' : 'Tidak',
            'Status Peserta': mIdx === 0 ? 'Pendaftar Utama' : 'Anggota Rombongan',
            'Pendaftar Utama': reg.name,
            'No. WhatsApp': reg.whatsapp ? `'${reg.whatsapp}` : '-',
            'Email': reg.email || '-',
            'Status Kehadiran': mem.checked_in ? 'Hadir' : 'Belum Hadir',
            'Waktu Check-In': mem.check_in_time || '-',
            'Waktu Daftar': createdTime,
          };

          customLabels.forEach((lbl) => {
            baseRow[lbl] = answerMap[lbl] || '-';
          });

          rows.push(baseRow);
        });
      });

      const worksheet = XLSX.utils.json_to_sheet(rows);

      const colKeys = Object.keys(rows[0] || {});
      worksheet['!cols'] = colKeys.map((key) => {
        const maxLen = Math.max(
          key.length,
          ...rows.map((r) => String(r[key] || '').length)
        );
        return { wch: Math.min(Math.max(maxLen + 3, 12), 42) };
      });

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Pendaftar');

      const selectedEvtObj = events.find((e) => e.id === selectedEventId);
      const safeName = selectedEvtObj
        ? selectedEvtObj.name.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 30)
        : 'Semua_Acara';
      const todayStr = new Date().toISOString().slice(0, 10);

      XLSX.writeFile(workbook, `Laporan_Peserta_${safeName}_${todayStr}.xlsx`);
      if (showToast) showToast(`Berhasil mengunduh ${rows.length} baris data peserta ke Excel!`);
    } catch (err) {
      console.error('Export Excel error:', err);
      if (showToast) showToast(`Gagal export Excel: ${err.message}`, 'error');
    } finally {
      setExporting(false);
    }
  };

  const attendancePct = stats.totalTickets > 0
    ? Math.round((stats.totalCheckedIn / stats.totalTickets) * 100)
    : 0;
  const mealTotal = stats.umum + stats.remaja;

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-base text-slate-900">Laporan &amp; Export Data Excel (.xlsx)</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Unduh rekap lengkap pendaftar, kategori peserta, estimasi konsumsi, jawaban form kustom, dan status kehadiran
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800"
          >
            <option value="ALL">Semua Acara</option>
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => loadSummaryStats(selectedEventId)}
            className="p-2.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 text-xs font-semibold"
            title="Refresh Statistik"
          >
            <RefreshCw size={15} className={loadingStats ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Baris 1: Statistik Kehadiran & Porsi Konsumsi */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Total Formulir Masuk</div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {loadingStats ? '...' : stats.totalReg}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Pendaftar utama (PIC)</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Total Peserta Terdaftar</div>
          <div className="text-2xl font-black text-teal-700 mt-1">
            {loadingStats ? '...' : stats.totalTickets}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {loadingStats ? '...' : `Umum: ${stats.umum} • Remaja: ${stats.remaja} • Kids: ${stats.sweetyKids}`}
          </div>
        </div>

        <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-300 shadow-sm">
          <div className="text-xs font-bold text-emerald-900">🍱 Total Porsi Konsumsi</div>
          <div className="text-2xl font-black text-emerald-800 mt-1">
            {loadingStats ? '...' : `${mealTotal} Porsi`}
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5">
            {loadingStats ? '...' : `Umum (${stats.umum}) + Remaja (${stats.remaja})`}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Sudah Check-In (Hadir)</div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {loadingStats ? '...' : `${stats.totalCheckedIn} (${attendancePct}%)`}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Terverifikasi di pintu masuk</div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h4 className="font-bold text-sm text-slate-900">Unduh Rekap Peserta (.xlsx)</h4>
            <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
              File Excel otomatis memuat kolom: <strong>Kode Tiket</strong>, <strong>Nama Peserta</strong>,{' '}
              <strong>Kategori Peserta</strong> (Umum / Remaja / Sweety Kids), <strong>Jatah Konsumsi</strong> (Ya / Tidak),{' '}
              <strong>Status Peserta</strong>, <strong>No. WhatsApp</strong>, <strong>Status Kehadiran</strong>, serta semua kolom{' '}
              <strong>Pertanyaan Kustom</strong>.
            </p>
          </div>

          <button
            type="button"
            disabled={exporting || loadingStats}
            onClick={handleExportExcel}
            className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md flex items-center justify-center gap-2 shrink-0 transition disabled:opacity-50"
          >
            <Download size={16} />
            {exporting ? 'Menyiapkan File Excel...' : 'Download Excel (.xlsx)'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// ONGOING MODULE PLACEHOLDERS
// ==========================================
function OngoingModuleTitle({ title }) {
  return (
    <div className="bg-white p-8 rounded-xl border border-slate-200 text-center space-y-3 shadow-sm">
      <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto border border-amber-200 font-bold text-lg">
        ⏳
      </div>
      <h3 className="font-bold text-base text-slate-900">{title}</h3>
      <p className="text-xs text-slate-500 max-w-md mx-auto">
        Modul ini sedang dalam tahap pengembangan (<em>Ongoing</em>) untuk pembaruan sistem berikutnya.
      </p>
    </div>
  );
}

function GiftCardsModule() { return <OngoingModuleTitle title="Digital Gift Cards" />; }
function EngagementModule() { return <OngoingModuleTitle title="Engagement Center" />; }
