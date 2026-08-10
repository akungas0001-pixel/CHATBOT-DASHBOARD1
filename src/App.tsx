import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart3, 
  Settings, 
  Image as ImageIcon, 
  Link as LinkIcon, 
  MessageSquare, 
  Plus, 
  Trash2, 
  Save,
  AlertCircle,
  ExternalLink,
  Search,
  Hash,
  Clock,
  User,
  Bug,
  CheckCircle2,
  Copy, LogOut,
  Video,
  PauseCircle,
  Maximize,
  Minimize,
  X
} from 'lucide-react';
import { supabase } from './lib/supabase'; // Ensure supabase is imported
import { ChatHistory, ChatStatus, PromptSetting, CustomerAsset, N8nUser } from './types'; // Added N8nUser
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import LoginPage from './LoginPage';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Helper to parse combined session identifier of format "{userId}-{sessionId}".
function parseSessionKey(value?: string | null) {
  if (!value) return { userId: null as string | null, sessionId: null as string | null };

  const idx = value.indexOf('-');
  if (idx === -1) return { userId: null as string | null, sessionId: value };

  return {
    userId: value.substring(0, idx) || null,
    sessionId: value.substring(idx + 1) || null,
  };
}

function normalizeSessionId(value?: string | null) {
  return parseSessionKey(value).sessionId;
}

function normalizeSessionEntry<T extends { session_id?: string | null; user_id?: string | null }>(entry: T) {
  const parsed = parseSessionKey(entry.session_id);
  return {
    ...entry,
    session_id: parsed.sessionId ?? entry.session_id,
    user_id: entry.user_id || parsed.userId || null,
  } as T;
}

function sessionQueryCondition(sessionId: string) {
  return `session_id.eq.${sessionId},session_id.like.%-${sessionId}`;
}

// Default user id to treat as 'shared' with records that have no explicit user_id
const DEFAULT_USER_ID = '922103557653880';
const SESSION_STORAGE_KEY = 'chatbot-dashboard-current-user';

// --- Fake Data for Demo Mode ---
const DEMO_HISTORY: ChatHistory[] = [
  { id: 1, session_id: 'sess_01', user_id: 'user_A', message: { role: 'user', content: 'Halo, saya mau nanya soal produk.' } },
  { id: 2, session_id: 'sess_01', user_id: 'user_A', message: { role: 'ai', content: 'Halo! Tentu, produk apa yang ingin Anda ketahui?' } },
  { id: 3, session_id: 'sess_03', user_id: '', message: { role: 'user', content: 'Cek stok barang ready?' } },
  { id: 4, session_id: 'sess_03', user_id: '', message: { role: 'ai', content: 'Semua barang di etalase ready kak.' } },
];

const DEMO_STATUS: ChatStatus[] = [
  { id: 1, session_id: 'sess_01', user_id: 'user_A', status: 'active', created_at: new Date().toISOString() },
  { id: 2, session_id: 'sess_02', user_id: 'user_B', status: 'completed', created_at: new Date(Date.now() - 3600000).toISOString() },
  { id: 3, session_id: 'sess_03', user_id: '', status: 'active', created_at: new Date().toISOString() },
];

const DEMO_PROMPTS: PromptSetting[] = [
  { 
    id: '1', 
    name: 'Customer Service Bot', 
    content: 'Knowledge base about our products and pricing...', 
    agent_prompt: 'You are a friendly assistant. Keep answers brief.',
    is_active: true, 
    created_at: new Date().toISOString() 
  },
];

const DEMO_ASSETS: CustomerAsset[] = [
  { id: '1', name: 'Katalog Produk 2024', type: 'video', url: 'https://drive.google.com/uc?id=sample_video', description: 'Video Katalog', created_at: new Date().toISOString() },
  { id: '2', name: 'Banner Promo Mei', type: 'photo', url: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=400', description: 'Foto promo bulanan', created_at: new Date().toISOString() },
];

export default function App() {
  const d = new Date();
  const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const [activeTab, setActiveTab] = useState<'dashboard' | 'monitoring' | 'prompts' | 'assets'>('dashboard');
  const [isDemo, setIsDemo] = useState(!supabase);
  const [showDebug, setShowDebug] = useState(false);
  const [isAskingForDebugPassword, setIsAskingForDebugPassword] = useState(false);
  const [debugPasswordInput, setDebugPasswordInput] = useState('');
  const [fromDate, setFromDate] = useState(todayStr);
  const [toDate, setToDate] = useState(todayStr);
  const [monitorStatusFilter, setMonitorStatusFilter] = useState<string | null>(null);

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState<N8nUser | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!saved) return;

    try {
      const parsed = JSON.parse(saved) as Partial<N8nUser>;
      if (parsed?.user_id && parsed?.user_name) {
        setCurrentUser({
          id: parsed.id ?? 0,
          user_id: parsed.user_id,
          user_name: parsed.user_name,
        });
        setIsLoggedIn(true);
      }
    } catch (error) {
      console.warn('Failed to restore session:', error);
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, []);

  const saveSession = (user: N8nUser) => {
    window.localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ id: user.id, user_id: user.user_id, user_name: user.user_name })
    );
  };

  const clearSession = () => {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  };

  const handleLogin = async (userName: string, passwordInput: string) => {
    setLoginLoading(true);
    setLoginError(null);

    if (isDemo) {
      if (userName === 'admin' && passwordInput === 'admin') {
        const demoUser = { id: 0, user_id: 'admin', user_name: 'Demo Admin' } as N8nUser;
        setCurrentUser(demoUser);
        setIsLoggedIn(true);
        saveSession(demoUser);
      } else {
        setLoginError('Invalid user name or password.');
      }
      setLoginLoading(false);
      return;
    }

    if (!supabase) {
      setLoginError('Supabase client not initialized.');
      setLoginLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('n8n_users')
        .select('*')
        .eq('user_name', userName)
        .single();

      if (error || !data) {
        setLoginError('Invalid user name or password.');
      } else if (data.password !== passwordInput) {
        setLoginError('Invalid user name or password.');
      } else {
        const user = data as N8nUser;
        setCurrentUser(user);
        setIsLoggedIn(true);
        saveSession(user);
      }
    } catch (err: any) {
      console.error('Login error:', err);
      setLoginError(err.message || 'An unexpected error occurred during login.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setCurrentUser(null);
    setLoginError(null);
    clearSession();
  };

  // Reset status filter when manually clicking monitoring tab
  const handleTabChange = (tab: 'dashboard' | 'monitoring' | 'prompts' | 'assets', resetMonitorFilter = false) => {
    if (tab === 'monitoring' && resetMonitorFilter) setMonitorStatusFilter(null);
    setActiveTab(tab);
  };

  return (
    <AnimatePresence mode="wait">
      {!isLoggedIn ? (
        <LoginPage key="login" onLogin={handleLogin} loading={loginLoading} error={loginError} />
      ) : (
        <MainAppContent
          key="main-app"
          activeTab={activeTab}
          handleTabChange={handleTabChange}
          isDemo={isDemo}
          showDebug={showDebug}
          setIsAskingForDebugPassword={setIsAskingForDebugPassword}
          isAskingForDebugPassword={isAskingForDebugPassword}
          debugPasswordInput={debugPasswordInput}
          setDebugPasswordInput={setDebugPasswordInput}
          setShowDebug={setShowDebug}
          fromDate={fromDate}
          toDate={toDate}
          setFromDate={setFromDate}
          setToDate={setToDate}
          todayStr={todayStr}
          monitorStatusFilter={monitorStatusFilter}
          setMonitorStatusFilter={setMonitorStatusFilter}
          currentUser={currentUser}
          handleChangeUser={handleLogout}
        />
      )}
    </AnimatePresence>
  );
}

// Moved MainAppContent into a separate component for cleaner conditional rendering
interface MainAppContentProps {
  activeTab: 'dashboard' | 'monitoring' | 'prompts' | 'assets';
  handleTabChange: (tab: 'dashboard' | 'monitoring' | 'prompts' | 'assets', resetMonitorFilter?: boolean) => void;
  isDemo: boolean;
  showDebug: boolean;
  setIsAskingForDebugPassword: (val: boolean) => void;
  isAskingForDebugPassword: boolean;
  debugPasswordInput: string;
  setDebugPasswordInput: (val: string) => void;
  setShowDebug: (val: boolean) => void;
  fromDate: string;
  toDate: string;
  setFromDate: (val: string) => void;
  setToDate: (val: string) => void;
  todayStr: string;
  monitorStatusFilter: string | null;
  setMonitorStatusFilter: (val: string | null) => void;
  currentUser: N8nUser | null;
  handleChangeUser: () => void;
}

function MainAppContent(props: MainAppContentProps) {
  const { activeTab, handleTabChange, isDemo, showDebug, setIsAskingForDebugPassword, isAskingForDebugPassword, debugPasswordInput, setDebugPasswordInput, setShowDebug, fromDate, toDate, setFromDate, setToDate, todayStr, monitorStatusFilter, setMonitorStatusFilter, currentUser, handleChangeUser } = props;
  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden">
      {/* Sidebar */}
      <nav className="w-64 bg-white border-r border-slate-200 flex flex-col p-6 gap-8">
        <div className="flex items-center gap-3 px-2">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-indigo">
            AI
          </div>
          <h1 className="font-bold text-lg tracking-tight text-slate-800">Workspace</h1>
        </div>

        <div className="flex flex-col gap-1">
          <TabButton 
            active={activeTab === 'dashboard'} 
            onClick={() => handleTabChange('dashboard')}
            icon={<BarChart3 size={18} />}
            label="Dashboard" 
          />
          <TabButton 
            active={activeTab === 'monitoring'} 
            onClick={() => handleTabChange('monitoring', true)}
            icon={<MessageSquare size={18} />}
            label="Chat Monitoring" 
          />
          <TabButton 
            active={activeTab === 'prompts'} 
            onClick={() => handleTabChange('prompts')}
            icon={<Settings size={18} />}
            label="Setting Prompt" 
          />
          <TabButton 
            active={activeTab === 'assets'} 
            onClick={() => handleTabChange('assets')}
            icon={<ImageIcon size={18} />}
            label="Assets" 
          />
        </div>

        <div className="mt-auto flex flex-col gap-4">
          {isAskingForDebugPassword ? (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col gap-2 shadow-sm"
            >
              <div className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Debug Access</div>
              <input 
                type="password" 
                placeholder="Password..."
                className="w-full px-3 py-2 bg-white rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-red-500/20 focus:border-red-500 focus:outline-none"
                value={debugPasswordInput}
                onChange={(e) => setDebugPasswordInput(e.target.value)}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (debugPasswordInput === 'Akungas1.') {
                      setShowDebug(true);
                      setIsAskingForDebugPassword(false);
                      setDebugPasswordInput('');
                    } else {
                      setDebugPasswordInput('');
                    }
                  }
                }}
              />
              <div className="flex gap-2">
                <button 
                  onClick={() => {
                    if (debugPasswordInput === 'Akungas1.') {
                      setShowDebug(true);
                      setIsAskingForDebugPassword(false);
                      setDebugPasswordInput('');
                    } else {
                      setDebugPasswordInput('');
                    }
                  }}
                  className="flex-1 py-1.5 bg-red-600 text-white rounded-lg text-[9px] font-bold uppercase tracking-widest hover:bg-red-700 transition-colors"
                >
                  Verify
                </button>
                <button 
                  onClick={() => {
                    setIsAskingForDebugPassword(false);
                    setDebugPasswordInput('');
                  }}
                  className="px-3 py-1.5 bg-white border border-slate-200 text-slate-400 rounded-lg text-[9px] font-bold uppercase tracking-widest hover:bg-slate-50 transition-colors"
                >
                  <X size={12} />
                </button>
              </div>
            </motion.div>
          ) : (
            <button 
              onClick={() => {
                if (showDebug) {
                  setShowDebug(false);
                } else {
                  setIsAskingForDebugPassword(true);
                }
              }}
              className={cn(
                "flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all border",
                showDebug ? "bg-red-50 text-red-600 border-red-200 shadow-sm" : "bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100"
              )}
            >
              <Bug size={14} /> {showDebug ? 'Hide Debug' : 'Show Debug'}
            </button>
          )}

          {isDemo && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2">
              <AlertCircle className="text-amber-600 w-4 h-4 mt-0.5" />
              <div className="text-[11px] text-amber-800 leading-tight">
                <strong>Demo Mode</strong><br />
                Supabase credentials not found. Showing mock data.
              </div>
            </div>
          )}
          <button
            onClick={handleChangeUser}
            className="flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all border bg-indigo-50 text-indigo-600 border-indigo-200 hover:bg-indigo-100"
          >
            <LogOut size={14} />
            Logout
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8 relative">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <DashboardHome 
              key="dashboard" 
              isDemo={isDemo} 
              showDebug={showDebug} 
              fromDate={fromDate} 
              toDate={toDate}
              setFromDate={setFromDate}
              setToDate={setToDate}
              todayStr={todayStr}
              currentUser={currentUser} // Pass currentUser
              onNavigateToMonitoring={(status) => {
                setMonitorStatusFilter(status);
                handleTabChange('monitoring', false);
              }}
            />
          )}
          {activeTab === 'monitoring' && (
            <ChatMonitoring 
              key="monitoring" 
              isDemo={isDemo} 
              showDebug={showDebug}
              fromDate={fromDate}
              toDate={toDate}
              setFromDate={setFromDate}
              setToDate={setToDate}
              currentUser={currentUser} // Pass currentUser
              statusFilter={monitorStatusFilter}
              setStatusFilter={setMonitorStatusFilter}
            />
          )}
          {activeTab === 'prompts' && <PromptManager key="prompts" isDemo={isDemo} showDebug={showDebug} currentUser={currentUser} />}
          {activeTab === 'assets' && <AssetManager key="assets" isDemo={isDemo} showDebug={showDebug} currentUser={currentUser} />}
        </AnimatePresence>
      </main>
    </div>
  );
}

function DebugSection({ label, data }: { label: string; data: any }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="mt-12 pt-8 border-t border-slate-200">
      <button 
        onClick={() => setCollapsed(!collapsed)}
        className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-[0.2em] text-slate-400 mb-4 hover:text-slate-600 transition-colors"
      >
        <span className="flex items-center gap-2">
          <Bug size={14} className="text-red-500" /> Debug Data: {label}
        </span>
        <span>{collapsed ? 'SHOW' : 'HIDE'}</span>
      </button>
      {!collapsed && (
        <div className="bg-slate-900 rounded-2xl p-6 overflow-x-auto shadow-inner max-h-[400px] custom-scrollbar">
          <pre className="text-indigo-300 font-mono text-[10px] leading-relaxed">
            {JSON.stringify(data, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

function DashboardHome({ 
  isDemo, 
  showDebug, 
  fromDate, 
  toDate, 
  setFromDate, 
  setToDate, 
  todayStr,
  currentUser,
  onNavigateToMonitoring 
}: { 
  isDemo: boolean, 
  showDebug: boolean,
  fromDate: string,
  toDate: string,
  setFromDate: (v: string) => void,
  setToDate: (v: string) => void,
  todayStr: string, // This is already passed
  currentUser: N8nUser | null, // Added currentUser prop
  onNavigateToMonitoring: (status: string | null) => void
}) {
  const [stats, setStats] = useState({ totalChatToday: 0, closingsToday: 0, activeNow: 0, pausedCount: 0 });
  const [loading, setLoading] = useState(true);
  const [debugData, setDebugData] = useState<any>(null);

  useEffect(() => {
    const currentUserId = currentUser?.user_id || null;
    async function fetchStats() {
      if (isDemo) {
        setStats({ totalChatToday: 12, closingsToday: 5, activeNow: 3, pausedCount: 1 });
        setDebugData({ mode: 'demo', DEMO_HISTORY, DEMO_STATUS });
        setLoading(false);
        return;
      }
      if (!supabase) {
        setLoading(false);
        return; // Cannot fetch without supabase
      }

      setLoading(true);
      try {
        const fromDateValid = fromDate && !isNaN(new Date(fromDate).getTime());
        const toDateValid = toDate && !isNaN(new Date(toDate).getTime());

        let historiesQuery = supabase!.from('n8n_chat_histories').select('*');
        let statusQuery = supabase!.from('n8n_chat_status').select('*');

        // If logged in as the default combined user, include both explicit default-user rows and rows without a user prefix.
        if (currentUserId && currentUserId !== DEFAULT_USER_ID) {
          historiesQuery = historiesQuery.like('session_id', `${currentUserId}-%`);
          statusQuery = statusQuery.eq('user_id', currentUserId);
        }

        if (fromDate && fromDateValid) {
          const fromDateObj = new Date(fromDate);
          fromDateObj.setHours(0, 0, 0, 0);
          historiesQuery = historiesQuery.gte('created_at', fromDateObj.toISOString());
          statusQuery = statusQuery.gte('created_at', fromDateObj.toISOString());
        }

        if (toDate && toDateValid) {
          const toDateObj = new Date(toDate);
          toDateObj.setHours(23, 59, 59, 999);
          historiesQuery = historiesQuery.lte('created_at', toDateObj.toISOString());
          statusQuery = statusQuery.lte('created_at', toDateObj.toISOString());
        }

        // Fetch actual data
        const { data: convs } = await historiesQuery;
        const { data: statList } = await statusQuery;
        const liveActiveResp = await supabase!
          .from('n8n_chat_status')
          .select('*')
          .not('status', 'in', '(closed,completed,paused)');

        const allConvs = (convs || []) as any[];
        const allStats = (statList || []) as any[];

        // When no user selected, include histories without user prefix and those for DEFAULT_USER_ID
        const filteredConvs = allConvs.filter(c => {
          const sessionId = normalizeSessionId(c.session_id);
          const userId = parseSessionKey(c.session_id).userId;
          if (currentUserId === DEFAULT_USER_ID) return userId === DEFAULT_USER_ID || userId === null;
          return userId === currentUserId;
        });

        const filteredStats = allStats.filter(s => {
          if (currentUserId === DEFAULT_USER_ID) return !s.user_id || s.user_id === DEFAULT_USER_ID;
          return s.user_id === currentUserId;
        });

        const liveActive = (liveActiveResp?.data || []).filter((la: any) => {
          if (currentUserId === DEFAULT_USER_ID) return !la.user_id || la.user_id === DEFAULT_USER_ID;
          return la.user_id === currentUserId;
        });

        // Conversations: unique session_id from filtered history (use actual sessionId part)
        const uniqueSessions = new Set(filteredConvs.map(c => normalizeSessionId(c.session_id) || c.session_id)).size;

        // Closings: status is 'closed' or 'completed' (case-insensitive)
        const closings = filteredStats.filter(s => {
          const st = s.status?.toString().toLowerCase();
          return st === 'closed' || st === 'completed';
        }).length || 0;
        const active = liveActive.length || 0;
        const paused = filteredStats.filter(s => s.status?.toString().toLowerCase() === 'paused').length || 0;

        setStats({ 
          totalChatToday: uniqueSessions, 
          closingsToday: closings, 
          activeNow: active,
          pausedCount: paused
        });

        setDebugData({
          filters: { fromDate, toDate, fromDateValid, toDateValid, currentUserId },
          results: {
            conversationsCount: uniqueSessions,
            closingsCount: closings,
            activeCount: active,
            pausedCount: paused,
            totalHistoriesFetched: convs?.length || 0,
            totalStatusFetched: statList?.length || 0,
            liveActive: liveActive
          },
          raw: {
            convs,
            statList
          }
        });
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      } 
    }
    fetchStats();
  }, [isDemo, fromDate, toDate, currentUser?.user_id]);

  const cards = [
    { label: 'Conversations', value: stats.totalChatToday, icon: <MessageSquare />, color: 'bg-indigo-600', shadow: 'shadow-indigo/20', status: null },
    { label: 'Closings (Success)', value: stats.closingsToday, icon: <CheckCircle2 />, color: 'bg-green-500', shadow: 'shadow-green-500/20', status: 'closed' },
    { label: 'Paused Sessions', value: stats.pausedCount, icon: <PauseCircle />, color: 'bg-amber-500', shadow: 'shadow-amber-500/20', status: 'paused' },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="space-y-12"
    >
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-800">
            Hello, {currentUser?.user_name || 'Admin'}            
          </h2>
          <p className="text-slate-500 mt-1">Here is what is happening with your chatbot.</p>
        </div>

        {/* Date Filter */}
        <div className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
          <div className="px-3 py-1 flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">From</span>
            <input 
              type="date" 
              className="text-xs font-semibold outline-none bg-transparent cursor-pointer"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
          <div className="w-px h-8 bg-slate-100"></div>
          <div className="px-3 py-1 flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">To</span>
            <input 
              type="date" 
              className="text-xs font-semibold outline-none bg-transparent cursor-pointer"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
          {(fromDate || toDate) && (
            <button 
              onClick={() => { setFromDate(''); setToDate(''); }}
              className="px-3 py-1.5 text-[10px] font-bold text-red-500 hover:bg-red-50 rounded-lg transition-colors border border-transparent hover:border-red-100"
            >
              RESET TO ALL DATA
            </button>
          )}
          {(fromDate !== todayStr || toDate !== todayStr) && fromDate !== '' && toDate !== '' && (
            <button 
              onClick={() => { setFromDate(todayStr); setToDate(todayStr); }}
              className="px-3 py-1.5 text-[10px] font-bold text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors border border-transparent hover:border-indigo-100"
            >
              TODAY
            </button>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {cards.map((card, i) => (
          <div 
            key={i} 
            onClick={() => onNavigateToMonitoring(card.status)}
            className="cursor-pointer bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all group overflow-hidden relative"
          >
            <div className={cn("absolute -right-4 -top-4 w-24 h-24 rounded-full opacity-5 group-hover:scale-150 transition-transform duration-700", card.color)}></div>
            <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center text-white mb-6 shadow-lg", card.color, card.shadow)}>
              {React.cloneElement(card.icon as React.ReactElement<any>, { size: 24 })}
            </div>
            <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-2">{card.label}</h4>
            <div className="text-4xl font-bold text-slate-800">{loading ? '...' : card.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
            <BarChart3 size={20} className="text-indigo-600" /> Success Rate
          </h3>
          <div className="w-full bg-slate-100 h-4 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: stats.totalChatToday > 0 ? `${(stats.closingsToday / stats.totalChatToday) * 100}%` : '0%' }}
              className="h-full bg-indigo-600"
            />
          </div>
          <div className="flex justify-between mt-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            <span>0% Conversion</span>
            <span>{stats.totalChatToday > 0 ? Math.round((stats.closingsToday / stats.totalChatToday) * 100) : 0}% Target</span>
            <span>100% Potential</span>
          </div>
        </div>

        <div className="bg-indigo-900 p-8 rounded-[2.5rem] text-white shadow-xl shadow-indigo-900/20 flex flex-col justify-center">
          <h3 className="text-xl font-bold mb-2">Integration Active</h3>
          <p className="text-indigo-300 text-sm leading-relaxed mb-6">Your chatbot is currently connected to Supabase and processing leads in real-time.</p>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
            <span className="text-xs font-bold uppercase tracking-widest text-green-400">System Healthy</span>
          </div>
        </div>
      </div>

      {showDebug && <DebugSection label="Dashboard stats & raw queries" data={debugData} />}
    </motion.div>
  );
}

function TabButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200",
        active 
          ? "bg-indigo-600 text-white shadow-lg shadow-indigo" 
          : "text-slate-400 hover:text-slate-600 hover:bg-slate-50"
      )}
    >
      {icon}
      {label}
    </button>
  );
}

// --- Components for Each Tab ---

function ChatMonitoring({ 
  isDemo, 
  showDebug,
  fromDate,
  toDate,
  setFromDate,
  setToDate,
  statusFilter,
  setStatusFilter,
  currentUser
}: { 
  isDemo: boolean, 
  showDebug: boolean,
  fromDate: string,
  toDate: string,
  setFromDate: (v: string) => void,
  setToDate: (v: string) => void,
  statusFilter: string | null, // This is already passed
  currentUser: N8nUser | null, // Added currentUser prop
  setStatusFilter: (v: string | null) => void
}) {
  const [history, setHistory] = useState<ChatHistory[]>([]);
  const [status, setStatus] = useState<ChatStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  const currentUserId = currentUser?.user_id;

  useEffect(() => {
    async function fetchData() {
      if (isDemo) {
        setHistory(DEMO_HISTORY.map(h => ({ ...h, created_at: new Date().toISOString() })));
        setStatus(DEMO_STATUS);
        // In demo mode, if DEMO_STATUS had user_id, we'd filter it here.
        // For now, assuming DEMO_STATUS is generic.

        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        let query = supabase!.from('n8n_chat_histories').select('*');
        let sQuery = supabase!.from('n8n_chat_status').select('*');
        
        if (currentUserId && currentUserId !== DEFAULT_USER_ID) {
          // History rows use combined session key "{userId}-{sessionId}", so filter by prefix
          query = query.like('session_id', `${currentUserId}-%`);
          sQuery = sQuery.eq('user_id', currentUserId); // status table has user_id
        }
        const fromDateValid = fromDate && !isNaN(new Date(fromDate).getTime());
        const toDateValid = toDate && !isNaN(new Date(toDate).getTime());

        if (fromDate && fromDateValid) {
          const fromDateObj = new Date(fromDate);
          fromDateObj.setHours(0, 0, 0, 0);
          query = query.gte('created_at', fromDateObj.toISOString());
          sQuery = sQuery.gte('created_at', fromDateObj.toISOString());
        }
        
        if (toDate && toDateValid) {
          const toDateObj = new Date(toDate);
          toDateObj.setHours(23, 59, 59, 999);
          query = query.lte('created_at', toDateObj.toISOString());
          sQuery = sQuery.lte('created_at', toDateObj.toISOString());
        }

        const { data: hist } = await query.order('id', { ascending: false });
        const { data: stat } = await sQuery.order('created_at', { ascending: false });
        
        if (hist) {
          // Normalize history entries so raw and combined session IDs are treated as one session.
          const normalized = (hist as any[]).map(h => normalizeSessionEntry(h));
          const filteredNormalized = normalized.filter(h => {
            if (currentUserId === DEFAULT_USER_ID) return h.user_id === null || h.user_id === DEFAULT_USER_ID;
            return h.user_id === currentUserId;
          });
          setHistory(filteredNormalized as ChatHistory[]);
        }
        if (stat) {
          const normalizedStatus = (stat as any[]).map(s => normalizeSessionEntry(s));
          setStatus(normalizedStatus as ChatStatus[]);
        }
      } catch (err) {
        console.error(err);
      } finally { 
        setLoading(false);
      }
    }
    fetchData();
  }, [isDemo, fromDate, toDate, currentUser?.user_id]);

  const getThreadStatus = (sessionId: string) => {
    const threadStatuses = status
      .filter(st => st.session_id === sessionId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return threadStatuses[0]?.status?.toString().toLowerCase() || 'active';
  };

  const extractPhoneNumberFromText = (text: any) => {
    const value = text?.toString?.() ?? '';
    const marker = "No. Customer {";
    const index = value.indexOf(marker);
    if (index === -1) return null;

    const start = index + marker.length;
    const end = value.indexOf(':', start);
    if (end === -1) return null;

    let result = value.substring(start, end).trim();
    // Membersihkan penutup kurung kurawal jika ada sebelum tanda ":"
    if (result.endsWith('}')) result = result.slice(0, -1);
    return result;
  };

  const getThreadCustomerNumber = (messages: ChatHistory[]) => {
    for (const msg of messages) {
      const type = msg.message?.type || msg.message?.role;
      if (type === 'human') {
        const content = msg.message?.content || (typeof msg.message === 'string' ? msg.message : '');
        const found = extractPhoneNumberFromText(content);
        if (found) return found;
      }
    }
    return null;
  };

  const [actionStatusLoading, setActionStatusLoading] = useState<string | null>(null);

  const handleTogglePause = async (sessionId: string, targetStatus: 'paused' | 'active') => {
    if (isDemo) {
      setStatus(prev => prev.map(st => st.session_id === sessionId ? { ...st, status: targetStatus } : st));
      return;
    }
    if (!supabase || !currentUserId) return; // Cannot update without supabase or user

    setActionStatusLoading(sessionId);
    try {
      const { data: existingStatus, error: selectError } = await supabase!
        .from('n8n_chat_status')
        .select('*')
        .or(sessionQueryCondition(sessionId))
        .eq('user_id', currentUserId) // Filter by user_id
        .order('created_at', { ascending: false });

      if (selectError) throw selectError;

      if (existingStatus?.length) {
        const { data: updated, error: updateError } = await supabase!
          .from('n8n_chat_status').update({ status: targetStatus, created_at: new Date().toISOString() }) // Update existing
          .or(sessionQueryCondition(sessionId))
          .eq('user_id', currentUserId)
          .select();

        if (updateError) throw updateError;
        setStatus(prev => prev.map(st => normalizeSessionEntry(st).session_id === sessionId ? { ...st, status: targetStatus, created_at: new Date().toISOString() } : st));
      } else {
        const { data: inserted, error: insertError } = await supabase!
          .from('n8n_chat_status').insert([{ session_id: sessionId, status: targetStatus, created_at: new Date().toISOString(), user_id: currentUserId }]) // Insert new with user_id
          .select();

        if (insertError) throw insertError;
        if (inserted) setStatus(prev => [...prev, ...inserted]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionStatusLoading(null);
    }
  };

  const handleCloseConversation = async (sessionId: string) => {
    if (isDemo) {
      setStatus(prev => prev.map(st => st.session_id === sessionId ? { ...st, status: 'closed' } : st));
      return;
    }
    if (!supabase || !currentUserId) return; // Cannot update without supabase or user

    setActionStatusLoading(sessionId);
    try {
      const { data: existingStatus, error: selectError } = await supabase!
        .from('n8n_chat_status')
        .select('*')
        .or(sessionQueryCondition(sessionId))
        .eq('user_id', currentUserId) // Filter by user_id
        .order('created_at', { ascending: false });

      if (selectError) throw selectError;

      if (existingStatus?.length) {
        const { data: updated, error: updateError } = await supabase!
          .from('n8n_chat_status').update({ status: 'closed', created_at: new Date().toISOString() }) // Update existing
          .or(sessionQueryCondition(sessionId))
          .eq('user_id', currentUserId)
          .select();

        if (updateError) throw updateError;
        setStatus(prev => prev.map(st => normalizeSessionEntry(st).session_id === sessionId ? { ...st, status: 'closed', created_at: new Date().toISOString() } : st));
      } else {
        const { data: inserted, error: insertError } = await supabase!
          .from('n8n_chat_status').insert([{ session_id: sessionId, status: 'closed', created_at: new Date().toISOString(), user_id: currentUserId }]) // Insert new with user_id
          .select();

        if (insertError) throw insertError;
        if (inserted) setStatus(prev => [...prev, ...inserted]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionStatusLoading(null);
    }
  };

  const grouped = history.reduce((acc, curr) => {
    if (!acc[curr.session_id]) {
      acc[curr.session_id] = {
        session_id: curr.session_id,
        user_id: curr.user_id,
        messages: [],
        last_date: curr.created_at || ''
      };
    }
    acc[curr.session_id].messages.push(curr);
    return acc;
  }, {} as Record<string, { session_id: string, user_id: string | null, messages: ChatHistory[], last_date: string }>);

  const threads = Object.values(grouped)
    .filter(t => {
      const byStatus = !statusFilter || getThreadStatus(t.session_id) === statusFilter;
      const text = t.messages.map(m => m.message?.content || m.message || '').join(' ').toString().toLowerCase();
      const bySearch = !searchQuery || text.includes(searchQuery.toLowerCase());
      return byStatus && bySearch;
    })
    .sort((a, b) => {
      return new Date(b.last_date).getTime() - new Date(a.last_date).getTime();
    });

  const copyClosedMessage = (thread: { session_id: string, messages: ChatHistory[] }) => {
    const closedMessages = thread.messages
      .filter(m => m.message?.content?.toString().toLowerCase().includes('[closed]'))
      .sort((a, b) => a.id - b.id);
    
    if (closedMessages.length > 0) {
      const text = closedMessages.map(m => m.message?.content).join('\n');
      navigator.clipboard.writeText(text);
      alert('Closing content copied!');
    } else {
      alert('No message with "[Closed]" found!');
    }
  };

  const selectedThread = selectedSessionId ? grouped[selectedSessionId] : null;
  const selectedThreadStatus = selectedSessionId ? getThreadStatus(selectedSessionId) : 'active';
  const isSelectedClosed = selectedThreadStatus === 'closed' || selectedThreadStatus === 'completed';

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="h-full flex flex-col gap-6"
    >
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-800">Chat Monitoring</h2>
          <p className="text-slate-500 text-sm">Monitor chatbot interactions and session performance.</p>
          <div className="mt-2 h-1 w-12 bg-indigo-600 rounded-full"></div>
        </div>

        {/* Date Filter */}
        <div className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
          {statusFilter && (
            <div className="flex items-center gap-2 bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-100">
              <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">Status: {statusFilter}</span>
              <button onClick={() => setStatusFilter(null)} className="text-indigo-400 hover:text-indigo-600">
                <Trash2 size={12} />
              </button>
            </div>
          )}
          <div className="px-3 py-1 flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">From</span>
            <input 
              type="date" 
              className="text-xs font-semibold outline-none bg-transparent cursor-pointer"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
          <div className="w-px h-8 bg-slate-100"></div>
          <div className="px-3 py-1 flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">To</span>
            <input 
              type="date" 
              className="text-xs font-semibold outline-none bg-transparent cursor-pointer"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
          {(fromDate || toDate) && (
            <button 
              onClick={() => { setFromDate(''); setToDate(''); }}
              className="px-3 py-1.5 text-[10px] font-bold text-red-500 hover:bg-red-50 rounded-lg transition-colors"
            >
              RESET
            </button>
          )}
        </div>
      </header>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 bg-white rounded-2xl border border-slate-200 px-4 py-2 shadow-sm w-full sm:w-auto">
          <Search size={16} className="text-slate-400" />
          <input
            type="search"
            placeholder="Cari isi chat..."
            className="w-full min-w-[220px] bg-transparent outline-none text-sm text-slate-700"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <button
          type="button"
          onClick={() => setSearchQuery('')}
          className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-600 bg-indigo-50 px-3 py-2 rounded-2xl hover:bg-indigo-100 transition"
        >
          Reset Search
        </button>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-6 pb-4">
        {/* Thread List (Master) */}
        <div className="lg:col-span-4 flex flex-col gap-4 min-h-0">
          <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
            <MessageSquare size={14} className="text-indigo-500" /> Session Threads
          </h3>
          <div className="flex-1 overflow-y-auto bg-white border border-slate-200 rounded-3xl shadow-sm custom-scrollbar">
            {threads.map((thread) => {
              const currentStatus = getThreadStatus(thread.session_id);
              const isClosed = currentStatus === 'closed' || currentStatus === 'completed';
              
              return (
                <div 
                  key={thread.session_id}
                  onClick={() => setSelectedSessionId(thread.session_id)}
                  className={cn(
                    "cursor-pointer w-full p-5 text-left border-b border-slate-50 flex flex-col gap-2 transition-all hover:bg-slate-50",
                    selectedSessionId === thread.session_id ? "bg-indigo-50 border-indigo-100" : ""
                  )}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setSelectedSessionId(thread.session_id);
                      e.preventDefault();
                    }
                  }}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Session ID</span>
                        {isClosed && (
                          <div className="flex items-center gap-1">
                            <span className="px-1.5 py-0.5 bg-red-100 text-red-600 text-[8px] font-bold uppercase rounded-md tracking-tighter shadow-sm border border-red-200">
                              [Closed]
                            </span>
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                copyClosedMessage(thread);
                              }}
                              className="p-1 hover:bg-indigo-100 text-indigo-600 rounded transition-colors"
                              title="Copy Closing Message"
                            >
                              <Copy size={10} />
                            </button>
                          </div>
                        )}
                      </div>
                      <span className="text-xs font-bold text-slate-800 font-mono text-[10px] truncate max-w-[150px]">{thread.session_id}</span>
                    </div>
                    <span className="text-[9px] text-slate-400 font-medium whitespace-nowrap">
                      {thread.last_date ? new Date(thread.last_date).toLocaleDateString() : 'No date'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                        <User size={12} className="text-slate-400" />
                        {thread.user_id || 'Anonymous'}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">{getThreadCustomerNumber(thread.messages) || 'No nomor'}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400">
                        <Hash size={10} className="text-slate-300" />
                        <span>{thread.messages.length} msg</span>
                      </div>
                      <span className={cn(
                        'text-[10px] font-semibold uppercase px-2 py-1 rounded-full tracking-[0.18em]',
                        currentStatus === 'paused' ? 'bg-amber-100 text-amber-700 border border-amber-200' :
                        isClosed ? 'bg-red-100 text-red-600 border border-red-200' :
                        'bg-emerald-100 text-emerald-700 border border-emerald-200'
                      )}>
                        {currentStatus}
                      </span>
                    </div>
                  </div>
                  <div className="flex justify-between items-center gap-3">
                    {thread.messages.length > 0 && (
                      <p className="text-[11px] text-slate-500 truncate mt-1 italic">
                        "{thread.messages[0].message?.content || 'Empty message'}"
                      </p>
                    )}
                    {(currentStatus !== 'closed' && currentStatus !== 'completed') && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTogglePause(thread.session_id, currentStatus === 'paused' ? 'active' : 'paused');
                        }}
                        disabled={actionStatusLoading === thread.session_id}
                        className={cn(
                          'text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full transition-colors',
                          currentStatus === 'paused'
                            ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                        )}
                      >
                        {actionStatusLoading === thread.session_id ? 'Saving...' : (currentStatus === 'paused' ? 'Resume' : 'Pause')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {threads.length === 0 && (
              <div className="flex flex-col items-center justify-center p-12 text-slate-400 text-center">
                <Search size={32} className="opacity-10 mb-4" />
                <p className="text-xs font-medium">No sessions found with current filters</p>
              </div>
            )}
          </div>
        </div>

        {/* Message Feed (Detail) */}
        <div className="lg:col-span-8 flex flex-col gap-4 min-h-0">
          <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
            <Hash size={14} className="text-indigo-500" /> Conversation History
          </h3>
          <div className="flex-1 bg-white border border-slate-200 rounded-3xl shadow-sm flex flex-col min-h-0 overflow-hidden">
            {selectedThread ? (
              <>
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center shadow-sm z-10">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo/20">
                      <MessageSquare size={14} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-800">Thread Details</h4>
                        {isSelectedClosed && (
                          <span className="px-2 py-0.5 bg-red-500 text-white text-[9px] font-black uppercase rounded shadow-lg shadow-red-200 animate-pulse">
                            [Closed]
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 font-mono">{selectedThread.session_id}</p>
                      <p className="text-[10px] text-slate-500 mt-1">Nomor customer: <span className="font-semibold text-slate-700">{selectedThread ? getThreadCustomerNumber(selectedThread.messages) || '-' : '-'}</span></p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedThread && selectedThreadStatus !== 'closed' && selectedThreadStatus !== 'completed' && (
                      <button
                        onClick={() => handleTogglePause(selectedThread.session_id, selectedThreadStatus === 'paused' ? 'active' : 'paused')}
                        disabled={actionStatusLoading === selectedSessionId}
                        className={cn(
                          'flex items-center gap-2 px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all shadow-sm',
                          selectedThreadStatus === 'paused'
                            ? 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                        )}
                      >
                        {actionStatusLoading === selectedSessionId ? 'Saving...' : (selectedThreadStatus === 'paused' ? 'Resume' : 'Pause')}
                      </button>
                    )}
                    {!isSelectedClosed && selectedThread && (
                      <button
                        onClick={() => handleCloseConversation(selectedThread.session_id)}
                        disabled={actionStatusLoading === selectedSessionId}
                        className="flex items-center gap-2 bg-red-600 text-white px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider hover:bg-red-700 transition-all shadow-sm"
                      >
                        {actionStatusLoading === selectedSessionId ? 'Saving...' : 'Close'}
                      </button>
                    )}
                    {isSelectedClosed && selectedThread && (
                      <div className="px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-500 border border-slate-200">
                        Closed
                      </div>
                    )}
                    {isSelectedClosed && selectedThread && (
                      <button 
                        onClick={() => copyClosedMessage(selectedThread)}
                        className="flex items-center gap-2 bg-white border border-slate-200 px-3 py-1.5 rounded-xl text-[10px] font-bold text-indigo-600 hover:bg-slate-50 transition-all shadow-sm"
                      >
                        <Copy size={12} /> Copy Closed Message
                      </button>
                    )}
                    <button 
                      onClick={() => setSelectedSessionId(null)}
                      className="text-slate-400 hover:text-red-500 p-2 rounded-lg hover:bg-red-50 transition-all"
                      title="Close detail panel"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar bg-slate-50/30">
                  {isSelectedClosed && (
                    <div className="mb-6 py-3 px-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3">
                      <AlertCircle size={16} className="text-red-400 shrink-0" />
                      <p className="text-[11px] font-bold text-red-600 uppercase tracking-tight">
                        This session is ARCHIVED and CLOSED. New messages may start a new thread.
                      </p>
                    </div>
                  )}
                  
                  {[...selectedThread.messages].sort((a, b) => a.id - b.id).map((m) => {
                    const messageType = m.message?.type || m.message?.role;
                    const isAi = messageType === 'ai';
                    const isHuman = messageType === 'human';
                    const isOther = !isAi && !isHuman;
                    const isRightSide = isAi || isOther;
                    
                    return (
                      <div key={m.id} className={cn(
                        "flex flex-col max-w-[85%] gap-1",
                        isRightSide ? "ml-auto items-end" : "mr-auto"
                      )}>
                        <div className={cn(
                          "px-4 py-3 rounded-2xl text-[14px] leading-relaxed shadow-sm border relative overflow-hidden whitespace-pre-wrap break-words",
                          isHuman 
                            ? "bg-white text-slate-700 border-slate-100 rounded-tl-none" 
                            : isAi 
                              ? "bg-indigo-600 text-white border-indigo-500 rounded-tr-none"
                              : "bg-emerald-600 text-white border-emerald-500 rounded-tr-none"
                        )}>
                          {isSelectedClosed && isRightSide && (
                            <div className="absolute top-0 right-0 p-1 opacity-20">
                              <Hash size={10} />
                            </div>
                          )}
                          {(() => {
                            const content = m.message?.content || JSON.stringify(m.message);
                            if (typeof content === 'string' && content.toLowerCase().includes('[closed]')) {
                              const parts = content.split(/(\[Closed\]|\[closed\])/gi);
                              return parts.map((part, i) => 
                                part.toLowerCase() === '[closed]' ? 
                                  <span key={i} className="text-red-600 font-black decoration-double underline">{part}</span> : 
                                  part
                              );
                            }
                            return content;
                          })()}
                        </div>
                        <div className="flex items-center gap-2 text-[9px] font-bold text-slate-300 uppercase tracking-tighter">
                          <span>SUPABASE ID: #{m.id}</span>
                          <span>•</span>
                          <span>{messageType?.toUpperCase() || 'UNKNOWN'}</span>
                          {m.created_at && (
                            <>
                              <span>•</span>
                              <span>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-12 text-center bg-slate-50/20">
                <div className="w-20 h-20 bg-white rounded-[2rem] border border-slate-100 shadow-sm flex items-center justify-center mb-6">
                  <MessageSquare size={32} className="opacity-10" />
                </div>
                <h4 className="text-slate-800 font-bold">Select a session</h4>
                <p className="text-xs mt-1 max-w-[200px]">Click on a thread from the left list to view conversation details</p>
              </div>
            )}
          </div>
        </div>
      </div>
      {showDebug && <DebugSection label="Chat history & session status" data={{ history, status, grouped_threads: threads }} />}
    </motion.div>
  );
}

function PromptManager({ isDemo, showDebug, currentUser }: { isDemo: boolean, showDebug: boolean, currentUser: N8nUser | null }) {
  const [prompts, setPrompts] = useState<PromptSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newPrompt, setNewPrompt] = useState({ name: '', content: '', agent_prompt: '' });
  const [isCreateCollapsed, setIsCreateCollapsed] = useState(true);
  const [fullscreenMode, setFullscreenMode] = useState<{ id: string | 'new', field: 'content' | 'agent_prompt' } | null>(null);

  const currentUserId = currentUser?.user_id;

  useEffect(() => {
    fetchPrompts();
  }, [isDemo, currentUserId]); // Re-fetch when user changes

  async function fetchPrompts() {
    if (isDemo) {
      setPrompts(DEMO_PROMPTS);
      setLoading(false);
      return;
    }
    if (!supabase || !currentUserId) return; // Cannot fetch without supabase or user
    const { data } = await supabase!.from('prompt_settings').select('*').eq('user_id', currentUserId).order('created_at', { ascending: false });
    if (data) setPrompts(data);
    setLoading(false);
  }

  const handleAdd = async () => {
    if (!newPrompt.name.trim()) {
      alert('Nama Template harus diisi.');
      return;
    }
    if (!newPrompt.content.trim()) {
      alert('Knowledge / Data Prompt harus diisi.');
      return;
    }
    // agent_prompt is optional

    if (isDemo) {
      const p: PromptSetting = { 
        id: Math.random().toString(), 
        name: newPrompt.name, 
        content: newPrompt.content, 
        agent_prompt: newPrompt.agent_prompt || '',
        is_active: false, 
        created_at: new Date().toISOString() 
      };
      setPrompts([p, ...prompts]);
      setNewPrompt({ name: '', content: '', agent_prompt: '' });
      setIsCreateCollapsed(true);
      return;
    }
    if (!supabase) {
      alert('Koneksi database tidak tersedia.');
      return;
    }
    if (!currentUserId) {
      alert('User ID tidak ditemukan. Silakan login kembali.');
      return;
    }

    try {
      const { error } = await supabase!
        .from('prompt_settings')
        .insert([{ 
          name: newPrompt.name,
          content: newPrompt.content,
          agent_prompt: newPrompt.agent_prompt || '',
          user_id: currentUserId 
        }]);

      if (error) {
        console.error('Failed to save prompt:', error);
        alert('Gagal menyimpan prompt: ' + error.message);
      } else {
        await fetchPrompts();
        setNewPrompt({ name: '', content: '', agent_prompt: '' });
        setIsCreateCollapsed(true);
        alert('Prompt berhasil disimpan!');
      }
    } catch (err: any) {
      console.error('Error during save:', err);
      alert('Terjadi kesalahan: ' + (err.message || err));
    }
  };

  const toggleActive = async (p: PromptSetting) => {
    const newStatus = !p.is_active;
    if (!supabase || !currentUserId) return; // Cannot update without supabase or user
    
    if (isDemo) {
      setPrompts(prompts.map(pr => {
        if (pr.id === p.id) return { ...pr, is_active: newStatus };
        if (newStatus) return { ...pr, is_active: false };
        return pr;
      }));
      return;
    }
    
    if (newStatus) {
      // First deactivate all prompts
      await supabase!.from('prompt_settings').update({ is_active: false }).eq('user_id', currentUserId);
    }
    
    await supabase!.from('prompt_settings').update({ is_active: newStatus }).eq('id', p.id).eq('user_id', currentUserId); // Update with user_id filter
    fetchPrompts();
  };

  const handleDelete = async (id: string) => {
    if (isDemo) {
      setPrompts(prompts.filter(p => p.id !== id));
      return;
    }
    await supabase!.from('prompt_settings').delete().eq('id', id);
    fetchPrompts();
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="max-w-6xl flex gap-8"
    >
      <div className="flex-1 space-y-8">
        <header className="mb-8">
          <h2 className="text-2xl font-bold tracking-tight text-slate-800">Prompt Settings</h2>
          <p className="text-slate-500 text-sm">Define and manage the system instructions for your AI chatbot.</p>
          <div className="mt-2 h-1 w-12 bg-indigo-600 rounded-full"></div>
        </header>

        {/* Add New Prompt */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <button 
            onClick={() => setIsCreateCollapsed(!isCreateCollapsed)}
            className="w-full px-6 py-4 flex items-center justify-between bg-[#4f39f6] hover:bg-[#4f39f6]/95 transition-all text-white"
          >
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Settings size={16} className="text-white" /> 
              {isCreateCollapsed ? 'Show Create New Template' : 'Create New Template'}
            </h3>
            <div className={cn("transition-transform duration-300", isCreateCollapsed ? "" : "rotate-180")}>
              <Plus size={16} className="text-white/80" />
            </div>
          </button>

          <AnimatePresence>
            {!isCreateCollapsed && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="p-6 border-t border-slate-100 space-y-4">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 tracking-[0.15em] block mb-1.5">Template Name</label>
                    <input 
                      type="text" 
                      placeholder="e.g. Sales Assistant, Support Bot"
                      className="w-full px-4 py-3 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500/50 text-sm transition-all"
                      value={newPrompt.name}
                      onChange={(e) => setNewPrompt({ ...newPrompt, name: e.target.value })}
                    />
                  </div>
                  
                  <div className="flex flex-col lg:flex-row gap-6">
                    <div className="flex-1 space-y-4">
                      <div>
                        <label className="text-[10px] uppercase font-bold text-slate-400 tracking-[0.15em] block mb-1.5 flex justify-between items-center">
                          Knowledge / Data Prompt
                          <button 
                            onClick={() => setFullscreenMode({ id: 'new', field: 'content' })}
                            className="p-1 hover:bg-slate-100 rounded text-slate-300 hover:text-indigo-500 transition-colors"
                            title="Fullscreen"
                          >
                            <Maximize size={10} />
                          </button>
                        </label>
                        <textarea 
                          placeholder="Paste product info, pricing, or company data here... (Drag assets here)"
                          rows={12}
                          className="w-full px-4 py-3 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500/50 resize-none text-xs font-mono leading-relaxed text-slate-600 transition-all"
                          value={newPrompt.content}
                          onChange={(e) => setNewPrompt({ ...newPrompt, content: e.target.value })}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.currentTarget.classList.add('border-indigo-400', 'bg-indigo-50/30');
                          }}
                          onDragLeave={(e) => {
                            e.currentTarget.classList.remove('border-indigo-400', 'bg-indigo-50/30');
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.currentTarget.classList.remove('border-indigo-400', 'bg-indigo-50/30');
                            const url = e.dataTransfer.getData('text/plain');
                            if (url) {
                              const start = e.currentTarget.selectionStart;
                              const end = e.currentTarget.selectionEnd;
                              const val = newPrompt.content;
                              const newVal = val.substring(0, start) + url + val.substring(end);
                              setNewPrompt({ ...newPrompt, content: newVal });
                            }
                          }}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] uppercase font-bold text-slate-400 tracking-[0.15em] block mb-1.5 flex justify-between items-center">
                          AI Behavior / Instructions
                          <button 
                            onClick={() => setFullscreenMode({ id: 'new', field: 'agent_prompt' })}
                            className="p-1 hover:bg-slate-100 rounded text-slate-300 hover:text-amber-500 transition-colors"
                            title="Fullscreen"
                          >
                            <Maximize size={10} />
                          </button>
                        </label>
                        <textarea 
                          placeholder="e.g. You are a professional assistant... (Drag assets here)"
                          rows={8}
                          className="w-full px-4 py-3 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500/50 resize-none text-xs font-mono leading-relaxed text-slate-600 transition-all"
                          value={newPrompt.agent_prompt}
                          onChange={(e) => setNewPrompt({ ...newPrompt, agent_prompt: e.target.value })}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.currentTarget.classList.add('border-indigo-400', 'bg-indigo-50/30');
                          }}
                          onDragLeave={(e) => {
                            e.currentTarget.classList.remove('border-indigo-400', 'bg-indigo-50/30');
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.currentTarget.classList.remove('border-indigo-400', 'bg-indigo-50/30');
                            const url = e.dataTransfer.getData('text/plain');
                            if (url) {
                              const start = e.currentTarget.selectionStart;
                              const end = e.currentTarget.selectionEnd;
                              const val = newPrompt.agent_prompt;
                              const newVal = val.substring(0, start) + url + val.substring(end);
                              setNewPrompt({ ...newPrompt, agent_prompt: newVal });
                            }
                          }}
                        />
                      </div>
                    </div>
                    
                    <div className="w-full lg:w-72 bg-slate-50/50 rounded-2xl p-5 border border-slate-100 flex flex-col">
                      <h4 className="text-[10px] font-black uppercase text-slate-400 mb-4 flex items-center gap-2">
                        <LinkIcon size={12} className="text-indigo-500" /> Draggable Assets
                      </h4>
                      <div className="flex-1 overflow-y-auto max-h-[500px] custom-scrollbar pr-1">
                        <AssetMiniList isDemo={isDemo} currentUser={currentUser} />
                      </div>
                      <p className="text-[9px] text-slate-400 mt-4 leading-relaxed italic">
                        Drag any link to the left text areas to include them.
                      </p>
                    </div>
                  </div>

                  <button 
                    onClick={handleAdd}
                    className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo transform active:scale-95"
                  >
                    <Plus size={18} /> Save Template
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Prompts List */}
        <div className="space-y-6">
          {prompts.map((p) => (
            <div key={p.id} className="bg-white rounded-[2rem] border border-slate-200 shadow-sm flex flex-col overflow-hidden group hover:border-indigo-200 transition-all">
              <div className="px-8 py-5 border-b border-slate-50 flex justify-between items-center bg-slate-50/20">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-white border border-slate-100 rounded-xl flex items-center justify-center text-indigo-600 shadow-sm">
                    <Hash size={20} />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 text-lg">{p.name}</h4>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5 flex items-center gap-2">
                      <Clock size={12} /> {new Date(p.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setEditingId(p.id === editingId ? null : p.id)}
                    className={cn(
                      "p-2.5 transition-all rounded-xl",
                      editingId === p.id ? "bg-amber-100 text-amber-600" : "text-slate-300 hover:text-indigo-600 hover:bg-indigo-50"
                    )}
                    title="Edit Template"
                  >
                    <Settings size={20} />
                  </button>
                  <div className="h-6 w-px bg-slate-200 mx-1"></div>
                  <button 
                    onClick={() => toggleActive(p)}
                    className={cn(
                      "flex items-center gap-2 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all border",
                      p.is_active ? "bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo/20" : "bg-white text-slate-400 border-slate-200"
                    )}
                  >
                    {p.is_active ? <CheckCircle2 size={12} /> : null}
                    {p.is_active ? 'Active' : 'Draft'}
                  </button>
                  <div className="h-6 w-px bg-slate-200 mx-1"></div>
                  <button 
                    onClick={() => handleDelete(p.id)}
                    className="p-2.5 text-slate-300 hover:text-red-500 hover:bg-red-50 transition-all rounded-xl"
                  >
                    <Trash2 size={20} />
                  </button>
                </div>
              </div>
              
              <div className={cn(
                "p-8 bg-white transition-all duration-300",
                editingId === p.id ? "flex flex-col lg:flex-row gap-8" : "flex flex-col gap-6"
              )}>
                <div className="flex-1 space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-indigo-400 tracking-[0.2em] uppercase flex justify-between items-center">
                      <span className="flex items-center gap-2">
                        Knowledge Data
                        {editingId === p.id && (
                          <span className="text-[8px] animate-pulse text-indigo-500">Editable / Droppable</span>
                        )}
                      </span>
                      {editingId === p.id && (
                        <button 
                          onClick={() => setFullscreenMode({ id: p.id, field: 'content' })}
                          className="p-1 hover:bg-indigo-50 rounded text-slate-300 hover:text-indigo-600 transition-colors"
                          title="Fullscreen"
                        >
                          <Maximize size={12} />
                        </button>
                      )}
                    </label>
                    {editingId === p.id ? (
                      <textarea 
                        className="w-full bg-slate-50 p-5 rounded-2xl font-mono text-[11px] text-slate-600 leading-relaxed border border-indigo-200 focus:ring-2 focus:ring-indigo-500/10 focus:outline-none min-h-[300px]"
                        value={p.content}
                        onChange={async (e) => {
                          const newVal = e.target.value;
                          setPrompts(prompts.map(pr => pr.id === p.id ? { ...pr, content: newVal } : pr));
                        }}
                        onBlur={async () => {
                          if (!isDemo && currentUserId) {
                            const { error } = await supabase!
                              .from('prompt_settings')
                              .update({ content: p.content })
                              .eq('id', p.id)
                              .eq('user_id', currentUserId);
                            if (error) {
                              console.error('Error auto-saving content:', error);
                              alert('Gagal menyimpan perubahan: ' + error.message);
                            }
                          }
                          // Don't auto-close editing on blur if we want a manual "Save" vibe or if dragging
                        }}
                        autoFocus
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={async (e) => {
                          e.preventDefault();
                          const url = e.dataTransfer.getData('text/plain');
                          if (url) {
                            const start = e.currentTarget.selectionStart;
                            const end = e.currentTarget.selectionEnd;
                            const val = p.content;
                            const newVal = val.substring(0, start) + url + val.substring(end);
                            if (isDemo) {
                              setPrompts(prompts.map(pr => pr.id === p.id ? { ...pr, content: newVal } : pr));
                            } else {
                              await supabase!.from('prompt_settings').update({ content: newVal }).eq('id', p.id).eq('user_id', currentUserId); // Update with user_id filter
                              fetchPrompts();
                            }
                          }
                        }}
                      />
                    ) : (
                      <div 
                        onClick={() => setEditingId(p.id)}
                        className="bg-slate-50 p-6 rounded-2xl font-mono text-[13px] text-slate-700 leading-relaxed border border-slate-100 whitespace-pre-wrap cursor-text hover:bg-slate-100/50 transition-colors shadow-inner"
                      >
                        {p.content || 'No knowledge content provided.'}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-amber-500 tracking-[0.2em] uppercase flex justify-between items-center">
                      <span className="flex items-center gap-2">
                        AI Behavior
                        {editingId === p.id && (
                          <span className="text-[8px] animate-pulse text-amber-500">Editable / Droppable</span>
                        )}
                      </span>
                      {editingId === p.id && (
                        <button 
                          onClick={() => setFullscreenMode({ id: p.id, field: 'agent_prompt' })}
                          className="p-1 hover:bg-amber-50 rounded text-slate-300 hover:text-amber-600 transition-colors"
                          title="Fullscreen"
                        >
                          <Maximize size={12} />
                        </button>
                      )}
                    </label>
                    {editingId === p.id ? (
                      <textarea 
                        className="w-full bg-amber-50/20 p-5 rounded-2xl font-mono text-[11px] text-slate-600 leading-relaxed border border-amber-200 focus:ring-2 focus:ring-amber-500/10 focus:outline-none min-h-[200px]"
                        value={p.agent_prompt}
                        onChange={(e) => {
                          const newVal = e.target.value;
                          setPrompts(prompts.map(pr => pr.id === p.id ? { ...pr, agent_prompt: newVal } : pr));
                        }}
                        onBlur={async () => {
                          if (!isDemo && currentUserId) {
                            const { error } = await supabase!
                              .from('prompt_settings')
                              .update({ agent_prompt: p.agent_prompt })
                              .eq('id', p.id)
                              .eq('user_id', currentUserId);
                            if (error) {
                              console.error('Error auto-saving agent_prompt:', error);
                              alert('Gagal menyimpan perubahan: ' + error.message);
                            }
                          }
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={async (e) => {
                          e.preventDefault();
                          const url = e.dataTransfer.getData('text/plain');
                          if (url) {
                            const start = e.currentTarget.selectionStart;
                            const end = e.currentTarget.selectionEnd;
                            const val = p.agent_prompt;
                            const newVal = val.substring(0, start) + url + val.substring(end);
                            if (isDemo) {
                              setPrompts(prompts.map(pr => pr.id === p.id ? { ...pr, agent_prompt: newVal } : pr));
                            } else {
                              await supabase!.from('prompt_settings').update({ agent_prompt: newVal }).eq('id', p.id).eq('user_id', currentUserId); // Update with user_id filter
                              fetchPrompts();
                            }
                          }
                        }}
                      />
                    ) : (
                      <div 
                        onClick={() => setEditingId(p.id)}
                        className="bg-amber-50/20 p-6 rounded-2xl font-mono text-[13px] text-slate-600 leading-relaxed border border-amber-100/50 whitespace-pre-wrap cursor-text hover:bg-amber-50/40 transition-colors"
                      >
                        {p.agent_prompt || 'No behavior instructions provided.'}
                      </div>
                    )}
                  </div>

                  {editingId === p.id && (
                    <button 
                      onClick={() => setEditingId(null)}
                      className="w-full py-3 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo/20 flex items-center justify-center gap-2"
                    >
                      <Save size={14} /> Done Editing
                    </button>
                  )}
                </div>

                {editingId === p.id && (
                  <div className="w-full lg:w-72 shrink-0 space-y-4">
                    <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100 h-full flex flex-col">
                      <h4 className="text-[10px] font-black uppercase text-slate-400 mb-4 flex items-center gap-2">
                        <LinkIcon size={12} className="text-indigo-500" /> Draggable Assets
                      </h4>
                      <div className="flex-1 overflow-y-auto max-h-[600px] custom-scrollbar pr-1">
                        <AssetMiniList isDemo={isDemo} currentUser={currentUser} /> {/* Pass currentUser */}
                      </div>
                      <p className="text-[9px] text-slate-400 mt-4 leading-relaxed italic">
                        Drag assets here into the text areas to update.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {fullscreenMode && (
          <FullscreenEditor 
            id={fullscreenMode.id}
            field={fullscreenMode.field}
            prompts={prompts}
            newPrompt={newPrompt}
            setPrompts={setPrompts}
            setNewPrompt={setNewPrompt}
            onClose={() => setFullscreenMode(null)}
            isDemo={isDemo}
            fetchPrompts={fetchPrompts}
            currentUser={currentUser}
          />
        )}
      </AnimatePresence>

      {showDebug && <DebugSection label="Prompt Templates" data={prompts} />}
    </motion.div>
  );
}

function FullscreenEditor({ 
  id, field, prompts, newPrompt, setPrompts, setNewPrompt, onClose, isDemo, fetchPrompts, currentUser 
}: { 
  id: string, 
  field: 'content' | 'agent_prompt', 
  prompts: PromptSetting[], 
  newPrompt: any, 
  setPrompts: any, 
  setNewPrompt: any, 
  onClose: () => void,
  isDemo: boolean,
  fetchPrompts: () => void,
  currentUser: N8nUser | null // Added currentUser prop
}) {
  const p = id === 'new' ? newPrompt : prompts.find(pr => pr.id === id);
  const value = field === 'content' ? p.content : p.agent_prompt;
  const title = field === 'content' ? 'Knowledge Data Editor' : 'AI Behavior Editor';
  const label = id === 'new' ? `Creating: ${newPrompt.name || 'New Template'}` : `Editing: ${p.name}`;

  const handleChange = (val: string) => {
    if (id === 'new') {
      setNewPrompt({ ...newPrompt, [field]: val });
    } else {
      setPrompts(prompts.map(pr => pr.id === id ? { ...pr, [field]: val } : pr));
    }
  };

  const handleSave = async () => {
    if (id !== 'new' && !isDemo) {
      const { error } = await supabase!
        .from('prompt_settings')
        .update({ [field]: value })
        .eq('id', id)
        .eq('user_id', currentUser?.user_id);
      if (error) {
        console.error('Error saving in fullscreen:', error);
        alert('Gagal menyimpan perubahan: ' + error.message);
        return; // Don't close or fetch if failed
      }
      fetchPrompts();
    }
    onClose();
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-4 md:p-8"
      onClick={onClose}
    >
      <motion.div 
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        className="bg-white w-full max-w-6xl h-full max-h-[90vh] rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden border border-white/20"
        onClick={e => e.stopPropagation()}
      >
        <div className={cn(
          "px-8 py-5 flex items-center justify-between border-b border-slate-100",
          field === 'content' ? "bg-indigo-50/30" : "bg-amber-50/30"
        )}>
          <div className="flex items-center gap-4">
            <div className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center shadow-sm",
              field === 'content' ? "bg-indigo-600 text-white" : "bg-amber-500 text-white"
            )}>
              {field === 'content' ? <Hash size={20} /> : <Settings size={20} />}
            </div>
            <div>
              <h3 className="font-black text-slate-800 text-lg uppercase tracking-tight">{title}</h3>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={handleSave}
              className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg active:scale-95"
            >
              <Save size={14} /> Save & Exit
            </button>
            <button 
              onClick={onClose}
              className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all rounded-xl"
            >
              <Minimize size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 flex flex-col lg:flex-row gap-6 p-8 overflow-hidden bg-slate-50/30">
          <div className="flex-1 flex flex-col gap-4">
            <textarea 
              autoFocus
              value={value}
              onChange={(e) => handleChange(e.target.value)}
              className={cn(
                "flex-1 w-full bg-white p-8 rounded-[2rem] font-mono text-[14px] text-slate-700 leading-relaxed border focus:outline-none resize-none custom-scrollbar shadow-inner",
                field === 'content' ? "border-indigo-100 focus:ring-4 focus:ring-indigo-500/5" : "border-amber-100 focus:ring-4 focus:ring-amber-500/5"
              )}
              placeholder="Start typing..."
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const url = e.dataTransfer.getData('text/plain');
                if (url) {
                  const start = e.currentTarget.selectionStart;
                  const end = e.currentTarget.selectionEnd;
                  const val = value;
                  const newVal = val.substring(0, start) + url + val.substring(end);
                  handleChange(newVal);
                }
              }}
            />
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-2">
              <div className="flex items-center gap-4">
                <span>Characters: {value.length}</span>
                <span>Lines: {value.split('\n').length}</span>
              </div>
              <div className="flex items-center gap-2">
                <AlertCircle size={10} className="text-slate-300" /> Auto-saving to local state
              </div>
            </div>
          </div>

          <div className="w-full lg:w-80 shrink-0 flex flex-col gap-4">
            <div className="flex-1 bg-white rounded-[2rem] p-6 border border-slate-100 shadow-sm flex flex-col">
              <h4 className="text-[10px] font-black uppercase text-slate-400 mb-4 flex items-center gap-2">
                <LinkIcon size={12} className="text-indigo-500" /> Draggable Assets
              </h4>
              <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
                <AssetMiniList isDemo={isDemo} currentUser={currentUser} /> {/* Pass currentUser */}
              </div>
              <p className="text-[9px] text-slate-400 mt-4 leading-relaxed italic">
                Drag assets directly into the editor.
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function AssetMiniList({ isDemo, currentUser }: { isDemo: boolean, currentUser: N8nUser | null }) {
  const [assets, setAssets] = useState<CustomerAsset[]>([]);
  const currentUserId = currentUser?.user_id;

  useEffect(() => {
    async function fetchAssets() {
      if (isDemo) {
        setAssets(DEMO_ASSETS);
        return;
      }
      if (!supabase || !currentUserId) {
        return; // Cannot fetch without supabase or user
      }
      const { data } = await supabase!.from('n8n_chat_assets').select('*').eq('user_id', currentUserId); // Filter by user_id
      if (data) {
        setAssets(data.map(item => ({
          ...item,
          type: item.type === 'image' ? 'photo' : (item.type === 'link' ? 'video' : item.type) // Map DB type to UI type
        })));
      }
    }
    fetchAssets();
  }, [isDemo]);

  return (
    <div className="space-y-3">
      {assets.map(asset => (
        <div 
          key={asset.id} 
          draggable 
          onDragStart={(e) => {
            e.dataTransfer.setData('text/plain', asset.url);
          }}
          className="p-3 bg-slate-50 border border-slate-100 rounded-xl cursor-grab active:cursor-grabbing hover:border-indigo-200 transition-all group"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-700 truncate">{asset.name}</span>
            {asset.type === 'photo' ? <ImageIcon size={10} className="text-indigo-400" /> : <Video size={10} className="text-amber-400" />}
          </div>
          <div className="text-[9px] text-slate-400 font-mono truncate bg-white rounded px-1.5 py-0.5 border border-slate-100 flex items-center gap-1">
            <LinkIcon size={8} /> {asset.url}
          </div>
        </div>
      ))}
      {assets.length === 0 && (
        <div className="text-center py-8 text-[10px] text-slate-400 font-bold uppercase tracking-widest bg-slate-50 rounded-2xl border-2 border-dashed border-slate-100">
          No Assets
        </div>
      )}
    </div>
  );
}

function AssetManager({ isDemo, showDebug, currentUser }: { isDemo: boolean, showDebug: boolean, currentUser: N8nUser | null }) {
  const [assets, setAssets] = useState<CustomerAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [newAsset, setNewAsset] = useState<{name: string, type: 'photo' | 'video', url: string, description: string}>({
    name: '', type: 'photo', url: '', description: ''
  });

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadName, setUploadName] = useState<string | null>(null);
  const [debugData, setDebugData] = useState<any>({ fetch: null, insert: null });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentUserId = currentUser?.user_id;

  useEffect(() => {
    fetchAssets();
  }, [isDemo]);

  // --- Penyimpanan gambar sendiri (Supabase Storage), pengganti Google Drive ---
  // Link drive.google.com/uc?id=... sering membalas halaman HTML, bukan file gambar,
  // sehingga WhatsApp gagal mengambilnya. URL dari bucket ini selalu file asli.
  const STORAGE_BUCKET = 'produk';

  const storagePathFromUrl = (url: string) => {
    const marker = `/storage/v1/object/public/${STORAGE_BUCKET}/`;
    const i = url.indexOf(marker);
    return i === -1 ? null : decodeURIComponent(url.substring(i + marker.length));
  };

  const handleFileUpload = async (file: File) => {
    if (!file) return;
    if (!supabase || !currentUserId) {
      alert('Belum login / Supabase belum siap.');
      return;
    }
    if (!file.type.startsWith('image/')) {
      alert('File harus berupa gambar (JPG, PNG, WEBP, atau GIF).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      alert('Ukuran gambar maksimal 10MB.');
      return;
    }

    setUploading(true);
    try {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const slug = file.name
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'gambar';
      const path = `${currentUserId}/${Date.now()}-${slug}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(path, file, { cacheControl: '3600', upsert: false, contentType: file.type });

      if (upErr) throw upErr;

      const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);

      setNewAsset((prev) => ({
        ...prev,
        type: 'photo',
        url: pub.publicUrl,
        name: prev.name || slug,
      }));
      setUploadName(file.name);
    } catch (err: any) {
      console.error('Upload gagal:', err);
      alert(`Upload gagal: ${err.message || 'Unknown error'}`);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const transformGDriveUrl = (url: string) => {
    // Standard file/d/ID/view format
    const matchD = url.match(/\/file\/d\/([^\/\?]+)/);
    if (matchD && matchD[1]) {
      return `https://drive.google.com/uc?id=${matchD[1]}`;
    }
    // open?id=ID format
    const matchID = url.match(/[?&]id=([^\/\&]+)/);
    if (matchID && matchID[1] && url.includes('drive.google.com')) {
      return `https://drive.google.com/uc?id=${matchID[1]}`;
    }
    return url;
  };

  const getPreviewUrl = (asset: CustomerAsset) => {
    if (asset.type !== 'photo') return null;
    
    // For GDrive images, thumbnail is more reliable for direct preview
    const match = asset.url.match(/id=([^\/\&]+)/);
    if (match && match[1] && asset.url.includes('drive.google.com')) {
      return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1000`;
    }
    return asset.url;
  };

  async function fetchAssets() {
    if (isDemo) {
      setAssets(DEMO_ASSETS);
      setLoading(false);
      setDebugData(prev => ({ ...prev, fetch: { mode: 'demo', data: DEMO_ASSETS } }));
      return;
    }
    if (!supabase || !currentUserId) {
      setLoading(false);
      return; // Cannot fetch without supabase or user
    }
    setLoading(true);
    try {
      // Filter per user_id: tanpa ini, semua nomor WA melihat aset milik nomor lain.
      const { data, error, status, statusText } = await supabase!
        .from('n8n_chat_assets')
        .select('*')
        .eq('user_id', currentUserId)
        .order('created_at', { ascending: false });

      // Map DB types back to UI types
      const mappedData = data?.map(item => ({
        ...item,
        type: item.type === 'image' ? 'photo' : (item.type === 'link' ? 'video' : item.type)
      })) || [];

      setDebugData(prev => ({ 
        ...prev, 
        fetch: { 
          table: 'n8n_chat_assets',
          status, 
          statusText, 
          error, 
          count: mappedData.length,
          rawData: data 
        } 
      }));

      if (error) throw error;
      setAssets(mappedData as CustomerAsset[]);
    } catch (err: any) {
      console.error('Error fetching assets:', err);
    } finally {
      setLoading(false);
    }
  }

  const handleAdd = async () => {
    if (!newAsset.name || !newAsset.url) {
      alert('Please fill in name and URL');
      return;
    }
    
    if (!supabase || !currentUserId) {
      setSaving(false);
      alert('Supabase client not initialized or user not logged in.');
      return;
    }
    setSaving(true);
    // Transform GDrive links automatically
    const finalUrl = transformGDriveUrl(newAsset.url);
    
    // MAP UI types to DB types to avoid constraint errors (only for actual DB save)
    // photo -> image, video -> link
    const dbPayload = { 
      name: newAsset.name, 
      type: newAsset.type === 'photo' ? 'image' : 'link', 
      url: finalUrl, 
      description: newAsset.description 
    }; 
    const payloadWithUserId = { ...dbPayload, user_id: currentUserId }; // Add user_id to payload

    try {
      if (isDemo) {
        const a: CustomerAsset = { 
          name: newAsset.name,
          type: newAsset.type, // Keep UI type for demo
          url: finalUrl,
          description: newAsset.description,
          id: Math.random().toString(), 
          created_at: new Date().toISOString() 
        };
        setAssets([a, ...assets]);
        setNewAsset({ name: '', type: 'photo', url: '', description: '' });
        setSaving(false);
        setDebugData(prev => ({ ...prev, insert: { mode: 'demo', success: true } }));
        return;
      }
      // Insert with user_id
      const { data, error, status, statusText } = await supabase!.from('n8n_chat_assets').insert([payloadWithUserId]).select();
      
      setDebugData(prev => ({ 
        ...prev, 
        insert: { 
          payload: dbPayload,
          status, 
          statusText, 
          error,
          returnedData: data
        } 
      }));

      if (error) throw error;
      
      await fetchAssets();
      setNewAsset({ name: '', type: 'photo', url: '', description: '' });
      setUploadName(null);
      alert('Asset saved successfully!');
    } catch (err: any) {
      console.error('Error saving asset:', err);
      alert(`Error saving asset: ${err.message || 'Unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (isDemo) {
      setAssets(assets.filter(a => a.id !== id));
      return;
    }
    if (!supabase || !currentUserId) return; // Cannot delete without supabase or user

    // Ikut hapus filenya dari Storage supaya tidak jadi sampah yang menumpuk.
    const target = assets.find((a) => a.id === id);
    const path = target ? storagePathFromUrl(target.url) : null;
    if (path) {
      const { error: rmErr } = await supabase.storage.from(STORAGE_BUCKET).remove([path]);
      if (rmErr) console.error('Gagal hapus file storage:', rmErr);
    }

    await supabase!.from('n8n_chat_assets').delete().eq('id', id).eq('user_id', currentUserId);
    fetchAssets();
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="space-y-8"
    >
      <header className="mb-8">
        <h2 className="text-2xl font-bold tracking-tight text-slate-800">Assets</h2>
        <p className="text-slate-500 text-sm">Store photos and videos to be shared with your customers via chatbot.</p>
        <div className="mt-2 h-1 w-12 bg-indigo-600 rounded-full"></div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
        {/* Form Column */}
        <section className="xl:col-span-1 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-fit space-y-4">
          <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
            <Plus size={16} className="text-indigo-500" /> Add New Asset
          </h3>
          <div className="space-y-4">
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400 tracking-[0.15em] block mb-1.5">Asset Name</label>
              <input 
                type="text" 
                placeholder="Product Brochure Photo"
                className="w-full px-4 py-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500/50 text-sm transition-all"
                value={newAsset.name}
                onChange={(e) => setNewAsset({ ...newAsset, name: e.target.value })}
              />
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400 tracking-[0.15em] block mb-1.5">Type</label>
              <div className="flex gap-2 p-1 bg-slate-50 rounded-xl border border-slate-100">
                <button 
                  onClick={() => setNewAsset({ ...newAsset, type: 'photo' })}
                  className={cn(
                    "flex-1 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all",
                    newAsset.type === 'photo' ? "bg-white text-indigo-600 shadow-sm border border-slate-100" : "text-slate-400 hover:text-slate-600"
                  )}
                >
                  Photo
                </button>
                <button 
                  onClick={() => setNewAsset({ ...newAsset, type: 'video' })}
                  className={cn(
                    "flex-1 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all",
                    newAsset.type === 'video' ? "bg-white text-indigo-600 shadow-sm border border-slate-100" : "text-slate-400 hover:text-slate-600"
                  )}
                >
                  Video
                </button>
              </div>
            </div>
            {/* Upload langsung ke storage sendiri - tidak perlu Google Drive lagi */}
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400 tracking-[0.15em] block mb-1.5">Upload Gambar</label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                disabled={uploading}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); }}
                className="hidden"
                id="asset-file-input"
              />
              <label
                htmlFor="asset-file-input"
                className={cn(
                  "w-full flex flex-col items-center justify-center gap-1 px-4 py-6 rounded-xl border-2 border-dashed text-center cursor-pointer transition-all",
                  uploading
                    ? "border-indigo-300 bg-indigo-50/50 animate-pulse cursor-wait"
                    : "border-slate-200 bg-slate-50 hover:border-indigo-400 hover:bg-indigo-50/40"
                )}
              >
                <ImageIcon size={18} className="text-indigo-600" />
                <span className="text-xs font-semibold text-slate-600">
                  {uploading ? 'Mengunggah...' : (uploadName ? `✓ ${uploadName}` : 'Pilih gambar dari komputer')}
                </span>
                <span className="text-[9px] text-slate-400">JPG / PNG / WEBP / GIF · maks 10MB</span>
              </label>
            </div>

            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400 tracking-[0.15em] block mb-1.5">
                URL <span className="normal-case tracking-normal font-normal text-slate-400">(terisi otomatis setelah upload)</span>
              </label>
              <input
                type="text"
                placeholder="https://..."
                className="w-full px-4 py-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500/50 text-sm transition-all font-mono"
                value={newAsset.url}
                onChange={(e) => { setNewAsset({ ...newAsset, url: e.target.value }); setUploadName(null); }}
              />
              <p className="text-[9px] text-slate-400 mt-1 italic leading-tight">
                Disarankan pakai tombol upload di atas. Link Google Drive masih bisa ditempel, tapi
                sering gagal diambil WhatsApp karena membalas halaman HTML, bukan file gambar.
              </p>
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400 tracking-[0.15em] block mb-1.5">Description</label>
              <input 
                type="text" 
                placeholder="Optional notes..."
                className="w-full px-4 py-2.5 bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500/50 text-sm transition-all"
                value={newAsset.description}
                onChange={(e) => setNewAsset({ ...newAsset, description: e.target.value })}
              />
            </div>
            <button 
              onClick={handleAdd}
              disabled={saving}
              className={cn(
                "w-full py-3.5 bg-indigo-600 text-white font-bold text-sm rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed",
                saving && "animate-pulse"
              )}
            >
              {saving ? 'Saving...' : 'Save Asset'}
            </button>
          </div>
        </section>

        {/* Grid Column */}
        <section className="xl:col-span-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {assets.map((asset) => (
            <div 
              key={asset.id} 
              draggable={true}
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', asset.url);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              className="bg-white border border-slate-200 rounded-[2rem] overflow-hidden shadow-sm flex flex-col group hover:shadow-xl hover:shadow-indigo/5 hover:border-indigo-100 transition-all duration-300 h-[320px] cursor-grab active:cursor-grabbing"
            >
              {asset.type === 'photo' ? (
                <div className="w-full h-40 bg-slate-100 relative overflow-hidden">
                  <img src={getPreviewUrl(asset) || asset.url} alt={asset.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" referrerPolicy="no-referrer" />
                  <div className="absolute top-4 right-4">
                    <div className="bg-white/60 backdrop-blur-md p-2 rounded-xl border border-white/50 shadow-sm">
                      <ImageIcon size={14} className="text-indigo-600" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="w-full h-40 bg-slate-50 relative flex items-center justify-center border-b border-slate-100">
                  <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center text-indigo-600 group-hover:scale-110 transition-transform duration-500">
                    <Video size={32} />
                  </div>
                  <div className="absolute top-4 right-4">
                    <div className="bg-white/60 backdrop-blur-md p-2 rounded-xl border border-white/50 shadow-sm">
                      <Video size={14} className="text-amber-500" />
                    </div>
                  </div>
                </div>
              )}
              
              <div className="p-6 flex flex-col flex-1">
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-800 group-hover:text-indigo-600 transition-colors line-clamp-1">{asset.name}</h4>
                    <span className={cn(
                      "text-[8px] font-black uppercase px-1.5 py-0.5 rounded border",
                      asset.type === 'photo' ? "bg-indigo-50 text-indigo-600 border-indigo-100" : "bg-amber-50 text-amber-600 border-amber-100"
                    )}>
                      {asset.type}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {asset.description || 'No description provided'}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5 bg-slate-50 px-2 py-1.5 rounded-lg border border-slate-100 group-hover:border-indigo-100 transition-colors cursor-help" title={asset.url}>
                    <div className="p-1 bg-white rounded-md border border-slate-100">
                      <LinkIcon size={10} className="text-slate-400" />
                    </div>
                    <span className="text-[9px] text-slate-500 font-mono truncate flex-1">{asset.url}</span>
                    <button 
                      onClick={(e) => {
                        e.preventDefault();
                        navigator.clipboard.writeText(asset.url);
                        alert('Link copied!');
                      }}
                      className="text-slate-300 hover:text-indigo-600 transition-colors"
                    >
                      <Copy size={10} />
                    </button>
                  </div>
                </div>
                
                <div className="mt-4 pt-4 border-t border-slate-50 flex gap-3">
                  <a 
                    href={asset.url} 
                    target="_blank" 
                    rel="noreferrer"
                    className="flex-1 py-2 bg-slate-50 text-slate-600 rounded-xl text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-indigo-600 hover:text-white transition-all border border-slate-100 hover:border-indigo-600"
                  >
                    Open <ExternalLink size={12} />
                  </a>
                  <button 
                    onClick={() => handleDelete(asset.id)}
                    className="p-2.5 bg-red-50 text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-all border border-red-100 hover:border-red-500"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {assets.length === 0 && (
            <div className="col-span-full py-20 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-[2rem] text-slate-400 bg-white/50">
              <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mb-4">
                <ImageIcon size={32} className="opacity-20" />
              </div>
              <p className="text-sm font-medium">No assets discovered</p>
              <p className="text-[10px] uppercase font-bold tracking-widest opacity-50 mt-1">Start by adding your first asset</p>
            </div>
          )}
        </section>
      </div>
      {showDebug && <DebugSection label="Assets" data={{ state: assets, debug: debugData }} />}
    </motion.div>
  );
}
