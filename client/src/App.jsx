import React, { useState, useEffect } from 'react';
import AuthPage from './components/AuthPage';
import ProfilePage from './components/ProfilePage';
import FamilyPage from './components/FamilyPage';
import PrivacyMatrixPage from './components/PrivacyMatrixPage';
import HealthTrackerPage from './components/HealthTrackerPage';
import HealthRecordModal from './components/HealthRecordModal';
import InvitationBanner from './components/InvitationBanner';
import InvitationModal from './components/InvitationModal';
import AiSummaryCard from './components/AiSummaryCard';
import NotificationBell from './components/NotificationBell';
import ThemeToggle from './components/ThemeToggle';
import LanguageToggle from './components/LanguageToggle';
import { useLanguage } from './context/LanguageContext';
import DoctorShareModal from './components/DoctorShareModal';
import DoctorQuickViewPage from './components/DoctorQuickViewPage';
import MobileBottomNav from './components/MobileBottomNav';
import Sidebar from './components/Sidebar';
import WeeklyHabitBoard from './components/WeeklyHabitBoard';
import DashboardBento from './components/DashboardBento';
import LifestyleEvaluatorModal from './components/LifestyleEvaluatorModal';
import {
  Heart,
  Activity,
  Users,
  ShieldCheck,
  UserCog,
  LayoutDashboard,
  Plus,
  Menu,
  CalendarCheck,
  Search,
  ChevronRight,
} from 'lucide-react';
import { authService, habitService } from './services/api';

const TAB_META = {
  dashboard: { title: 'Tổng quan sức khỏe', icon: LayoutDashboard },
  health: { title: 'Chỉ số sức khỏe & Biểu đồ', icon: Activity },
  habits: { title: 'Kế hoạch tuần & Thói quen', icon: CalendarCheck },
  family: { title: 'Không gian Gia đình', icon: Users },
  privacy: { title: 'Quyền riêng tư & Chia sẻ', icon: ShieldCheck },
  profile: { title: 'Hồ sơ cá nhân', icon: UserCog },
};

const QUICK_SEARCH_ITEMS = [
  { label: 'Tổng quan sức khỏe', desc: 'Dashboard & xu hướng tuần', tab: 'dashboard' },
  { label: 'Huyết áp, Nhịp tim, Đường huyết, Cân nặng', desc: 'Xem lịch sử & biểu đồ chi tiết', tab: 'health' },
  { label: 'Kế hoạch tuần & Thói quen', desc: 'Tick checklist ăn uống, tập luyện', tab: 'habits' },
  { label: 'Gia đình & Người thân', desc: 'Quản lý nhóm & nhắc người thân', tab: 'family' },
  { label: 'Quyền riêng tư & Chia sẻ', desc: 'Quản lý quyền xem chỉ số gia đình', tab: 'privacy' },
  { label: 'Hồ sơ cá nhân', desc: 'Chiều cao, ngày sinh & thông tin', tab: 'profile' },
];

export default function App() {
  const { lang, t } = useLanguage();
  const [currentUser, setCurrentUser] = useState(null);
  const [currentTab, setCurrentTab] = useState('dashboard');

  // Trạng thái thu gọn Sidebar trên Desktop & mở Drawer trên Mobile
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('health_sidebar_collapsed') === 'true';
    }
    return false;
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Modal ghi nhận chỉ số nhanh toàn cục
  const [isQuickLogOpen, setIsQuickLogOpen] = useState(false);
  const [dashboardRefreshKey, setDashboardRefreshKey] = useState(0);

  // Tìm kiếm nhanh trên Topbar
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [serverOfflineBanner, setServerOfflineBanner] = useState(false);

  // Modal chia sẻ bác sĩ & đánh giá lối sống AI
  const [isDoctorShareOpen, setIsDoctorShareOpen] = useState(false);
  const [isLifestyleEvalOpen, setIsLifestyleEvalOpen] = useState(false);
  const [lifestyleWeekContext, setLifestyleWeekContext] = useState({ weekStart: '', existingItems: [] });

  useEffect(() => {
    if (!isLifestyleEvalOpen) return;
    let active = true;
    habitService
      .getWeekPlan()
      .then((res) => {
        if (!active || !res?.success) return;
        setLifestyleWeekContext({
          weekStart: res.weekStart || '',
          existingItems: res.plan?.items || [],
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isLifestyleEvalOpen]);

  // Xem báo cáo bác sĩ qua URL
  const [doctorToken, setDoctorToken] = useState(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      const shareMatch = path.match(/^\/shared-report\/([a-zA-Z0-9_-]+)/);
      return shareMatch ? shareMatch[1] : new URLSearchParams(window.location.search).get('shareToken');
    }
    return null;
  });

  const [urlInviteToken, setUrlInviteToken] = useState(null);
  const [isUrlModalOpen, setIsUrlModalOpen] = useState(false);

  useEffect(() => {
    // Khởi tạo theme từ localStorage
    const savedTheme = localStorage.getItem('health_theme');
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    const params = new URLSearchParams(window.location.search);
    const tokenFromUrl = params.get('inviteToken') || params.get('invitation');
    if (tokenFromUrl) {
      setUrlInviteToken(tokenFromUrl);
      setIsUrlModalOpen(true);
    }

    const token = localStorage.getItem('health_token');
    const savedUser = localStorage.getItem('health_user');

    if (!token || !savedUser) {
      localStorage.removeItem('health_token');
      localStorage.removeItem('health_user');
      setCurrentUser(null);
      return;
    }

    try {
      setCurrentUser(JSON.parse(savedUser));
    } catch (e) {
      localStorage.removeItem('health_token');
      localStorage.removeItem('health_user');
      setCurrentUser(null);
      return;
    }

    authService.getMe()
      .then((res) => {
        setServerOfflineBanner(false);
        if (res?.user) {
          setCurrentUser(res.user);
          localStorage.setItem('health_user', JSON.stringify(res.user));
        }
      })
      .catch((err) => {
        if (err.response?.status === 401) {
          localStorage.removeItem('health_token');
          localStorage.removeItem('health_user');
          setCurrentUser(null);
        } else if (!err.response) {
          setServerOfflineBanner(true);
        }
      });

    const handleUnauthorized = () => {
      setCurrentUser(null);
      setCurrentTab('dashboard');
    };
    window.addEventListener('health:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('health:unauthorized', handleUnauthorized);
  }, []);

  // Nếu truy cập bằng link chia sẻ bác sĩ công khai (/shared-report/:token)
  if (doctorToken) {
    return (
      <DoctorQuickViewPage
        token={doctorToken}
        onBack={() => {
          setDoctorToken(null);
          window.history.replaceState({}, '', '/');
        }}
      />
    );
  }

  const handleLogout = () => {
    localStorage.removeItem('health_token');
    localStorage.removeItem('health_user');
    setCurrentUser(null);
    setCurrentTab('dashboard');
  };

  const handleUpdateUser = (updatedUser) => {
    const merged = { ...currentUser, ...updatedUser };
    setCurrentUser(merged);
    localStorage.setItem('health_user', JSON.stringify(merged));
  };

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('health_sidebar_collapsed', String(next));
      return next;
    });
  };

  if (!currentUser) {
    return <AuthPage onLoginSuccess={(user) => setCurrentUser(user)} />;
  }

  const avatarUrl = currentUser.avatar || currentUser.avatarUrl;
  const displayName = currentUser.fullName || currentUser.name || currentUser.email;
  const activeTabMeta = TAB_META[currentTab] || TAB_META.dashboard;
  const TAB_TITLE_MAP = {
    dashboard: t('title_dashboard'),
    health: t('title_health'),
    habits: t('title_habits'),
    family: t('title_family'),
    privacy: t('title_privacy'),
    profile: t('title_profile'),
  };
  const localizedTabTitle = TAB_TITLE_MAP[currentTab] || activeTabMeta.title;
  const ActiveTabIcon = activeTabMeta.icon;
  const QUICK_SEARCH_LIST =
    lang === 'en'
      ? [
          { label: 'Health Overview', desc: 'Dashboard & weekly trends', tab: 'dashboard' },
          { label: 'Blood Pressure, Heart Rate, Blood Sugar, Weight', desc: 'Detailed history & charts', tab: 'health' },
          { label: 'Weekly Habit Plan', desc: 'Diet, workout & lifestyle checklist', tab: 'habits' },
          { label: 'Family & Loved Ones', desc: 'Manage groups, names & permissions', tab: 'family' },
          { label: 'Privacy & Sharing', desc: 'Health metric sharing permissions', tab: 'privacy' },
          { label: 'Personal Profile', desc: 'Height, date of birth & info', tab: 'profile' },
        ]
      : QUICK_SEARCH_ITEMS;
  const filteredSearchItems = QUICK_SEARCH_LIST.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return item.label.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q);
  });

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors flex">
      {/* Thanh điều hướng Sidebar trái (Desktop) & Drawer (Mobile) */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenDoctorShare={() => setIsDoctorShareOpen(true)}
        onOpenQuickLog={() => setIsQuickLogOpen(true)}
        onLogout={handleLogout}
        currentUser={currentUser}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      {/* Cột nội dung chính bên phải */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 md:pb-8">
        {/* Topbar Clinical hiện đại (h-16) với thanh Search & Hồ sơ gọn */}
        <header className="h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200/70 dark:border-slate-800 sticky top-0 z-30">
          <div className="h-full max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
            {/* Trái: Menu + Logo trên Mobile | Tiêu đề trang hiện tại trên Desktop */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(true)}
                className="md:hidden p-2 -ml-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Mở menu điều hướng"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div
                onClick={() => setCurrentTab('dashboard')}
                className="flex md:hidden items-center gap-2 cursor-pointer"
              >
                <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center text-white shadow-sm">
                  <Heart className="w-4 h-4 fill-white" />
                </div>
                <span className="font-bold text-slate-900 dark:text-white text-base tracking-tight">
                  HealthJourney
                </span>
              </div>

              <div className="hidden md:flex items-center gap-2.5 min-w-0">
                <ActiveTabIcon className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
                <h1 className="font-bold text-slate-900 dark:text-white text-base truncate">
                  {localizedTabTitle}
                </h1>
              </div>
            </div>

            {/* Giữa: Thanh Search nhanh toàn cục (Desktop) */}
            <div className="hidden lg:block relative w-full max-w-sm">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setIsSearchFocused(true)}
                  onBlur={() => setTimeout(() => setIsSearchFocused(false), 160)}
                  placeholder={t('search_placeholder')}
                  className="w-full h-9 pl-9 pr-4 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus:border-teal-300 dark:focus:border-teal-700 focus:bg-white dark:focus:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none transition-all"
                />
              </div>

              {isSearchFocused && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl py-1.5 z-50">
                  {filteredSearchItems.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-slate-400 text-center">
                      {t('search_empty')}
                    </div>
                  ) : (
                    filteredSearchItems.map((item) => (
                      <button
                        key={item.tab}
                        type="button"
                        onMouseDown={() => {
                          setCurrentTab(item.tab);
                          setSearchQuery('');
                          setIsSearchFocused(false);
                        }}
                        className="w-full px-3.5 py-2 flex items-center justify-between text-left hover:bg-teal-50/70 dark:hover:bg-teal-950/40 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">{item.desc}</div>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Phải: Các nút thao tác nhanh + Tên & Avatar */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsQuickLogOpen(true)}
                className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm shadow-teal-600/20 transition-all cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>{t('nav_quick_log')}</span>
              </button>

              <LanguageToggle />
              <ThemeToggle />
              <NotificationBell />

              <button
                type="button"
                onClick={() => setCurrentTab('profile')}
                className={`flex items-center gap-2 pl-1 pr-2 py-1 rounded-full border transition-all cursor-pointer ${
                  currentTab === 'profile'
                    ? 'border-teal-500 bg-teal-50/60 dark:bg-teal-950/40'
                    : 'border-slate-200/80 dark:border-slate-700 hover:border-teal-400 bg-white dark:bg-slate-800/60'
                }`}
                title={`Hồ sơ cá nhân (${displayName})`}
                aria-label="Hồ sơ cá nhân"
              >
                <div className="w-7 h-7 rounded-full bg-teal-600 text-white flex items-center justify-center text-xs font-bold overflow-hidden shrink-0">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    displayName.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="hidden xl:block text-left leading-tight pr-1">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block max-w-[110px] truncate">
                    {displayName}
                  </span>
                  <span className="text-[10px] text-slate-400 block">{lang === 'en' ? 'Member' : 'Thành viên'}</span>
                </div>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 flex-1">
        {serverOfflineBanner && (
          <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-medium flex items-center justify-between gap-3">
            <span>Không kết nối được tới máy chủ Backend khi tải trang. Nếu bạn vừa mới bật server, hãy bấm tải lại trang.</span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold shrink-0 cursor-pointer"
            >
              Tải lại (F5)
            </button>
          </div>
        )}
        <InvitationBanner 
          currentUser={currentUser} 
          onFamilyUpdated={() => {
            setCurrentTab('family');
          }} 
        />

        {currentTab === 'profile' ? (
          <ProfilePage
            currentUser={currentUser}
            onUpdateUser={handleUpdateUser}
            onBack={() => setCurrentTab('dashboard')}
          />
        ) : currentTab === 'health' ? (
          <HealthTrackerPage
            currentUser={currentUser}
            onOpenLogModal={() => setIsQuickLogOpen(true)}
          />
        ) : currentTab === 'family' ? (
          <FamilyPage
            currentUser={currentUser}
            onBack={() => setCurrentTab('dashboard')}
            onNavigateToPrivacy={() => setCurrentTab('privacy')}
            onUserUpdated={handleUpdateUser}
          />
        ) : currentTab === 'privacy' ? (
          <PrivacyMatrixPage
            currentUser={currentUser}
            onBack={() => setCurrentTab('dashboard')}
          />
        ) : currentTab === 'habits' ? (
          <WeeklyHabitBoard
            onNavigateToAi={() => setCurrentTab('dashboard')}
          />
        ) : (
          <DashboardBento
            currentUser={currentUser}
            refreshKey={dashboardRefreshKey}
            onNavigateTab={setCurrentTab}
            onOpenQuickLog={() => setIsQuickLogOpen(true)}
            onOpenDoctorShare={() => setIsDoctorShareOpen(true)}
            onOpenLifestyleEval={() => setIsLifestyleEvalOpen(true)}
          />
        )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (SCRUM-82) */}
      <MobileBottomNav
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onQuickLogClick={() => setIsQuickLogOpen(true)}
      />

      {/* Modal ghi chỉ số nhanh toàn cục */}
      <HealthRecordModal
        isOpen={isQuickLogOpen}
        onClose={() => setIsQuickLogOpen(false)}
        onSuccess={() => {
          setDashboardRefreshKey((prev) => prev + 1);
          if (currentTab !== 'dashboard') {
            setCurrentTab('health');
          }
        }}
        currentUserHeight={currentUser?.heightCm}
      />

      {/* Modal Chia sẻ Bác Sĩ (SCRUM-75) */}
      <DoctorShareModal
        isOpen={isDoctorShareOpen}
        onClose={() => setIsDoctorShareOpen(false)}
      />

      {/* Modal AI Đánh giá thói quen không cần đo chỉ số */}
      <LifestyleEvaluatorModal
        isOpen={isLifestyleEvalOpen}
        onClose={() => setIsLifestyleEvalOpen(false)}
        weekStart={lifestyleWeekContext.weekStart}
        existingItems={lifestyleWeekContext.existingItems}
        onAppliedToBoard={() => {
          setDashboardRefreshKey((prev) => prev + 1);
          setCurrentTab('habits');
        }}
      />

      {/* Modal Lời mời gia đình từ link URL */}
      <InvitationModal
        token={urlInviteToken}
        isOpen={isUrlModalOpen}
        onClose={() => {
          setIsUrlModalOpen(false);
          const url = new URL(window.location);
          url.searchParams.delete('inviteToken');
          url.searchParams.delete('invitation');
          window.history.replaceState({}, '', url);
        }}
        onSuccess={() => {
          setCurrentTab('family');
        }}
      />
    </div>
  );
}
