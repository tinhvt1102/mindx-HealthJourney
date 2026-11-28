import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Activity,
  Heart,
  Droplet,
  Scale,
  Plus,
  Calendar,
  CalendarCheck,
  Sparkles,
  Stethoscope,
  ChevronRight,
  Flame,
  Trophy,
  CheckCircle2,
  Circle,
  Users,
  ShieldCheck,
  Clock,
  ArrowUpRight,
  Lock,
  X,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  healthRecordService,
  reminderService,
  streakService,
  habitService,
  familyService,
} from '../services/api';
import { evaluateMedicalThreshold, RISK_LEVELS } from '../utils/healthThresholds';
import AiSummaryCard from './AiSummaryCard';
import { useLanguage } from '../context/LanguageContext';

const KPI_CONFIG = [
  {
    type: 'BLOOD_PRESSURE',
    label: 'Huyết áp',
    unit: 'mmHg',
    icon: Activity,
    stroke: '#0d9488',
    fillId: 'sparkTeal',
    iconWrap: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400',
    fallbackWave: [118, 120, 119, 122, 120, 118, 120],
  },
  {
    type: 'HEART_RATE',
    label: 'Nhịp tim',
    unit: 'bpm',
    icon: Heart,
    stroke: '#10b981',
    fillId: 'sparkEmerald',
    iconWrap: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
    fallbackWave: [72, 74, 71, 75, 73, 72, 74],
  },
  {
    type: 'BLOOD_SUGAR',
    label: 'Đường huyết',
    unit: 'mg/dL',
    icon: Droplet,
    stroke: '#f59e0b',
    fillId: 'sparkAmber',
    iconWrap: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
    fallbackWave: [90, 92, 89, 94, 91, 90, 92],
  },
  {
    type: 'WEIGHT',
    label: 'Cân nặng',
    unit: 'kg',
    icon: Scale,
    stroke: '#06b6d4',
    fillId: 'sparkCyan',
    iconWrap: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400',
    fallbackWave: [65, 65.2, 64.9, 65, 64.8, 65, 64.9],
  },
];

const METRIC_OPTIONS = [
  { type: 'BLOOD_PRESSURE', label: 'Huyết áp' },
  { type: 'HEART_RATE', label: 'Nhịp tim' },
  { type: 'BLOOD_SUGAR', label: 'Đường huyết' },
  { type: 'WEIGHT', label: 'Cân nặng' },
];

const extractNumericValue = (record) => {
  if (!record) return 0;
  return record.type === 'BLOOD_PRESSURE'
    ? Number(record.systolic || 0)
    : Number(record.value || 0);
};

const formatMetricDisplay = (type, record) => {
  if (!record) return '—';
  if (type === 'BLOOD_PRESSURE') {
    return `${record.systolic}/${record.diastolic}`;
  }
  return String(record.value ?? '—');
};

/**
 * Dashboard tổng quan theo bố cục Clinical Bento (Tông Xanh Ngọc)
 */
export default function DashboardBento({
  currentUser,
  refreshKey = 0,
  onNavigateTab,
  onOpenQuickLog,
  onOpenDoctorShare,
  onOpenLifestyleEval,
}) {
  const { lang, t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [habitState, setHabitState] = useState({ plan: null, logs: [] });
  const [streakData, setStreakData] = useState(null);
  const [families, setFamilies] = useState([]);

  const [chartMetric, setChartMetric] = useState('BLOOD_PRESSURE');
  const [chartDays, setChartDays] = useState('7');
  const [isBadgesModalOpen, setIsBadgesModalOpen] = useState(false);

  const aiSectionRef = useRef(null);
  const todayStr = new Date().toISOString().split('T')[0];
  const displayName = currentUser?.fullName || currentUser?.name || currentUser?.email || 'bạn';

  const loadDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const [recRes, remRes, streakRes, habitRes, famRes] = await Promise.allSettled([
        healthRecordService.getAll({ days: 30 }),
        reminderService.getAll(),
        streakService.getMyStreak(),
        habitService.getWeekPlan(todayStr),
        familyService.getMyFamilies(),
      ]);

      if (recRes.status === 'fulfilled' && recRes.value?.success) {
        setRecords(recRes.value.data || []);
      }
      if (remRes.status === 'fulfilled' && remRes.value?.data) {
        setReminders(remRes.value.data || []);
      }
      if (streakRes.status === 'fulfilled' && streakRes.value?.data) {
        setStreakData(streakRes.value.data);
      }
      if (habitRes.status === 'fulfilled' && habitRes.value?.success) {
        setHabitState({
          plan: habitRes.value.plan || null,
          logs: habitRes.value.logs || [],
        });
      }
      if (famRes.status === 'fulfilled' && famRes.value?.families) {
        setFamilies(famRes.value.families || []);
      }
    } catch (err) {
      console.error('Lỗi tải dữ liệu dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, [todayStr]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData, refreshKey]);

  // Toggle lịch nhắc ngay trên bảng hôm nay
  const handleToggleReminder = async (reminderId) => {
    setReminders((prev) =>
      prev.map((r) =>
        r._id === reminderId ? { ...r, isCompletedToday: !r.isCompletedToday } : r
      )
    );
    try {
      await reminderService.toggle(reminderId);
    } catch {
      loadDashboardData();
    }
  };

  // Toggle thói quen hôm nay ngay trên dashboard
  const handleToggleHabit = async (itemId, currentlyDone) => {
    setHabitState((prev) => {
      const existingLog = prev.logs.find((l) => l.date === todayStr);
      const nextLogs = existingLog
        ? prev.logs.map((l) =>
            l.date === todayStr
              ? {
                  ...l,
                  completedItemIds: currentlyDone
                    ? l.completedItemIds.filter((id) => id !== itemId)
                    : [...l.completedItemIds, itemId],
                }
              : l
          )
        : [...prev.logs, { date: todayStr, completedItemIds: currentlyDone ? [] : [itemId] }];
      return { ...prev, logs: nextLogs };
    });

    try {
      await habitService.toggleHabit({
        date: todayStr,
        itemId,
        completed: !currentlyDone,
      });
    } catch {
      loadDashboardData();
    }
  };

  // Bản ghi mới nhất & chuỗi sparkline cho 4 KPI cards
  const kpiCardsData = useMemo(() => {
    return KPI_CONFIG.map((cfg) => {
      const metricRecords = records
        .filter((r) => r.type === cfg.type)
        .sort((a, b) => new Date(a.recordedAt) - new Date(b.recordedAt));

      const latest = metricRecords[metricRecords.length - 1] || null;
      const evaluation = latest ? evaluateMedicalThreshold(cfg.type, latest) : null;

      const sparkPoints =
        metricRecords.length >= 2
          ? metricRecords.slice(-8).map((r, i) => ({ idx: i, val: extractNumericValue(r) }))
          : cfg.fallbackWave.map((val, i) => ({ idx: i, val }));

      return {
        ...cfg,
        latest,
        evaluation,
        hasRealData: metricRecords.length > 0,
        sparkPoints,
      };
    });
  }, [records]);

  // Dữ liệu biểu đồ chính giữa
  const overviewChartData = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - Number(chartDays));

    return records
      .filter((r) => r.type === chartMetric && new Date(r.recordedAt) >= cutoff)
      .sort((a, b) => new Date(a.recordedAt) - new Date(b.recordedAt))
      .map((r) => {
        const d = new Date(r.recordedAt);
        return {
          dateLabel: `${d.getDate()}/${d.getMonth() + 1}`,
          value: extractNumericValue(r),
          diastolic: r.type === 'BLOOD_PRESSURE' ? r.diastolic : undefined,
        };
      });
  }, [records, chartMetric, chartDays]);

  // Thống kê nhanh dưới biểu đồ chính
  const summaryStats = useMemo(() => {
    const total = records.length;
    let normalCount = 0;
    let warningCount = 0;

    records.forEach((r) => {
      const ev = evaluateMedicalThreshold(r.type, r);
      if (ev.level === RISK_LEVELS.NORMAL) normalCount += 1;
      else warningCount += 1;
    });

    const normalPct = total > 0 ? Math.round((normalCount / total) * 100) : 100;

    const habitItems = habitState.plan?.items || [];
    const todayLog = habitState.logs.find((l) => l.date === todayStr);
    const doneHabits = todayLog?.completedItemIds?.length || 0;
    const habitPct = habitItems.length > 0 ? Math.round((doneHabits / habitItems.length) * 100) : 0;

    return { total, normalPct, warningCount, habitPct };
  }, [records, habitState, todayStr]);

  // Danh sách gộp lịch nhắc & thói quen hôm nay cho khối Timeline trái
  const todayScheduleItems = useMemo(() => {
    const remList = reminders.slice(0, 3).map((r) => ({
      kind: 'reminder',
      id: r._id,
      time: r.time || '08:00',
      title: r.title,
      subtitle: r.dosage || (r.type === 'MEDICATION' ? 'Nhắc uống thuốc' : 'Nhắc đo chỉ số'),
      done: Boolean(r.isCompletedToday),
    }));

    const todayLog = habitState.logs.find((l) => l.date === todayStr);
    const completedSet = new Set(todayLog?.completedItemIds || []);
    const habitList = (habitState.plan?.items || []).slice(0, 3).map((item) => ({
      kind: 'habit',
      id: item.id,
      time: item.category === 'diet' ? 'Ăn uống' : 'Tập luyện',
      title: item.title,
      subtitle: item.detail || 'Lộ trình thói quen tuần',
      done: completedSet.has(item.id),
    }));

    return [...remList, ...habitList].slice(0, 5);
  }, [reminders, habitState, todayStr]);

  const primaryFamily = families[0] || null;
  const currentStreak = streakData?.currentStreak || 0;
  const badges = streakData?.badges || [];
  const totalBadgesUnlocked = streakData?.totalBadgesUnlocked || 0;
  const totalBadgesAvailable = streakData?.totalBadgesAvailable || 6;

  const formattedToday = new Date().toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const scrollToAi = () => {
    aiSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="space-y-6">
      {/* ─── WELCOME HEADER ROW ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {t('dash_hello')}, {displayName} 👋
            </h2>
            <button
              type="button"
              onClick={() => setIsBadgesModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800/70 text-teal-700 dark:text-teal-300 text-xs font-bold hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors cursor-pointer"
              title="Xem chuỗi ngày đo & huy hiệu thành tích"
            >
              <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>
                {currentStreak} {lang === 'en' ? 'day streak' : 'ngày liên tiếp'}
              </span>
              <span className="text-teal-500 dark:text-teal-400">• {totalBadgesUnlocked}/{totalBadgesAvailable}</span>
            </button>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'en'
              ? 'Overview of your health metrics, daily schedule, and family connections today.'
              : 'Tổng quan chỉ số sức khỏe, lịch nhắc hàng ngày và kết nối gia đình hôm nay.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 card-clinical">
          <Calendar className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <span>{formattedToday}</span>
        </div>
      </div>

      {/* ─── ROW 1: 4 SPARKLINE KPI CARDS ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-4 animate-pulse card-clinical"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800" />
                <div className="space-y-2 flex-1">
                  <div className="h-3 w-20 bg-slate-100 dark:bg-slate-800 rounded" />
                  <div className="h-5 w-24 bg-slate-100 dark:bg-slate-800 rounded" />
                </div>
              </div>
              <div className="mt-6 h-10 bg-slate-50 dark:bg-slate-800/60 rounded-xl" />
            </div>
          ))
        ) : (
          kpiCardsData.map((card) => {
            const Icon = card.icon;
            const valueText = formatMetricDisplay(card.type, card.latest);
            const isDanger = card.evaluation?.level === RISK_LEVELS.DANGER;
            const isWarning = card.evaluation?.level === RISK_LEVELS.WARNING;

            return (
              <div
                key={card.type}
                onClick={() => (card.hasRealData ? onNavigateTab('health') : onOpenQuickLog())}
                className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/70 dark:border-slate-800 p-4 pb-2 hover:border-teal-300 dark:hover:border-teal-700 transition-all cursor-pointer card-clinical flex flex-col justify-between overflow-hidden"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.iconWrap}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block truncate">
                        {lang === 'en'
                          ? card.type === 'BLOOD_PRESSURE'
                            ? 'Blood Pressure'
                            : card.type === 'HEART_RATE'
                            ? 'Heart Rate'
                            : card.type === 'BLOOD_SUGAR'
                            ? 'Blood Sugar'
                            : 'Weight'
                          : card.label}
                      </span>
                      <div className="flex items-baseline gap-1.5 mt-0.5">
                        <span className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                          {valueText}
                        </span>
                        {card.hasRealData && (
                          <span className="text-[11px] font-medium text-slate-400">{card.unit}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {card.hasRealData ? (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        isDanger
                          ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300'
                          : isWarning
                          ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300'
                      }`}
                    >
                      {card.evaluation?.label || 'Ổn định'}
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 px-2 py-0.5 rounded-full">
                      + Đo ngay
                    </span>
                  )}
                </div>

                {/* Mini Sparkline Wave */}
                <div className="h-12 -mx-2 mt-2 opacity-85 group-hover:opacity-100 transition-opacity">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={card.sparkPoints} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                      <defs>
                        <linearGradient id={card.fillId} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={card.stroke} stopOpacity={0.22} />
                          <stop offset="100%" stopColor={card.stroke} stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <Area
                        type="monotone"
                        dataKey="val"
                        stroke={card.stroke}
                        strokeWidth={2}
                        fill={`url(#${card.fillId})`}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ─── ROW 2: 3-COLUMN BENTO (TODAY SCHEDULE | OVERVIEW CHART | QUICK ACTIONS) ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Cột 1: Lịch nhắc & Thói quen hôm nay */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/70 dark:border-slate-800 p-5 card-clinical flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'en' ? "Reminders & Today's Tasks" : 'Nhắc nhở & Việc hôm nay'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('habits')}
              className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:text-teal-700 cursor-pointer"
            >
              {lang === 'en' ? 'View all' : 'Xem tất cả'}
            </button>
          </div>

          {todayScheduleItems.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-3">
              <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-2.5">
                <CalendarCheck className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'en' ? 'No reminders or habits for today' : 'Hôm nay chưa có lịch nhắc hay thói quen'}
              </p>
              <p className="text-[11px] text-slate-400 mt-1 mb-3">
                {lang === 'en' ? 'Create a weekly plan from AI to track daily.' : 'Tạo kế hoạch tuần từ AI để tick theo dõi mỗi ngày.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('habits')}
                className="px-3.5 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-bold hover:bg-teal-100 transition-colors cursor-pointer"
              >
                {lang === 'en' ? 'Open Weekly Plan' : 'Mở Kế hoạch tuần'}
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 flex-1">
              {todayScheduleItems.map((item) => (
                <div
                  key={`${item.kind}-${item.id}`}
                  onClick={() =>
                    item.kind === 'reminder'
                      ? handleToggleReminder(item.id)
                      : handleToggleHabit(item.id, item.done)
                  }
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[11px] font-semibold text-slate-400 w-14 shrink-0 truncate">
                      {item.time}
                    </span>
                    <div className="shrink-0">
                      {item.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-teal-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-semibold truncate ${
                          item.done
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">{item.subtitle}</p>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      item.done
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {item.done
                      ? lang === 'en'
                        ? 'Done'
                        : 'Đã xong'
                      : lang === 'en'
                      ? 'Pending'
                      : 'Chưa làm'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Cột 2: Biểu đồ Xu hướng Sức khỏe */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/70 dark:border-slate-800 p-5 card-clinical flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>{lang === 'en' ? 'Metric Trends' : 'Xu hướng chỉ số'}</span>
            </h3>

            <div className="flex items-center gap-1.5">
              <select
                value={chartMetric}
                onChange={(e) => setChartMetric(e.target.value)}
                aria-label="Chọn chỉ số hiển thị"
                className="text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
              >
                {METRIC_OPTIONS.map((opt) => (
                  <option key={opt.type} value={opt.type}>
                    {lang === 'en'
                      ? opt.type === 'BLOOD_PRESSURE'
                        ? 'Blood Pressure'
                        : opt.type === 'HEART_RATE'
                        ? 'Heart Rate'
                        : opt.type === 'BLOOD_SUGAR'
                        ? 'Blood Sugar'
                        : 'Weight'
                      : opt.label}
                  </option>
                ))}
              </select>

              <select
                value={chartDays}
                onChange={(e) => setChartDays(e.target.value)}
                aria-label="Chọn khoảng thời gian"
                className="text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
              >
                <option value="7">{lang === 'en' ? '7 days' : '7 ngày'}</option>
                <option value="30">{lang === 'en' ? '30 days' : '30 ngày'}</option>
              </select>
            </div>
          </div>

          <div className="h-44 w-full">
            {overviewChartData.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center bg-slate-50/60 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-center px-4">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Chưa có dữ liệu {METRIC_OPTIONS.find((m) => m.type === chartMetric)?.label.toLowerCase()} trong {chartDays} ngày qua
                </p>
                <button
                  type="button"
                  onClick={onOpenQuickLog}
                  className="mt-2 text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  + Ghi nhận lần đo đầu tiên
                </button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={overviewChartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="overviewTealGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0d9488" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#0d9488" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.5} />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#fff',
                      fontSize: '12px',
                      padding: '6px 10px',
                    }}
                    formatter={(value, _name, props) => {
                      const dia = props?.payload?.diastolic;
                      return [dia ? `${value}/${dia} mmHg` : value, 'Giá trị'];
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#0d9488"
                    strokeWidth={2.5}
                    fill="url(#overviewTealGrad)"
                    dot={{ r: 3, fill: '#0d9488', strokeWidth: 2, stroke: '#fff' }}
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* 4 Thống kê tóm tắt đáy biểu đồ */}
          <div className="grid grid-cols-4 gap-2 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-[11px] text-slate-400 block">{lang === 'en' ? 'Readings' : 'Tổng đo'}</span>
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">{summaryStats.total}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">{lang === 'en' ? 'Normal' : 'Ổn định'}</span>
              <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                {summaryStats.normalPct}%
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">{lang === 'en' ? 'Alerts' : 'Lưu ý'}</span>
              <span className="text-sm font-extrabold text-amber-600 dark:text-amber-400">
                {summaryStats.warningCount}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">{lang === 'en' ? 'Habits' : 'Thói quen'}</span>
              <span className="text-sm font-extrabold text-teal-600 dark:text-teal-400">
                {summaryStats.habitPct}%
              </span>
            </div>
          </div>
        </div>

        {/* Cột 3: Quick Actions */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/70 dark:border-slate-800 p-5 card-clinical flex flex-col">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3.5">
            {t('dash_quick_actions')}
          </h3>

          <div className="space-y-2 flex-1 flex flex-col justify-between">
            {[
              {
                title: t('dash_act_log'),
                desc: t('dash_act_log_desc'),
                icon: Plus,
                iconCls: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400',
                onClick: onOpenQuickLog,
              },
              {
                title: t('dash_act_lifestyle'),
                desc: t('dash_act_lifestyle_desc'),
                icon: Sparkles,
                iconCls: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',
                onClick: onOpenLifestyleEval || scrollToAi,
              },
              {
                title: t('dash_act_habits'),
                desc: t('dash_act_habits_desc'),
                icon: CalendarCheck,
                iconCls: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
                onClick: () => onNavigateTab('habits'),
              },
              {
                title: t('dash_act_ai'),
                desc: t('dash_act_ai_desc'),
                icon: Sparkles,
                iconCls: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400',
                onClick: scrollToAi,
              },
              {
                title: t('dash_act_doctor'),
                desc: t('dash_act_doctor_desc'),
                icon: Stethoscope,
                iconCls: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
                onClick: onOpenDoctorShare,
              },
            ].map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.title}
                  type="button"
                  onClick={act.onClick}
                  className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-teal-50/50 dark:hover:bg-teal-950/30 hover:border-teal-200 dark:hover:border-teal-800 transition-all text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${act.iconCls}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block truncate group-hover:text-teal-700 dark:group-hover:text-teal-300">
                        {act.title}
                      </span>
                      <span className="text-[11px] text-slate-400 block truncate">{act.desc}</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-teal-600 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ─── ROW 3: 2-COLUMN INSIGHTS (GIA ĐÌNH & TRỢ LÝ AI) ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Trái: Không gian Gia đình tóm tắt */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/70 dark:border-slate-800 p-5 card-clinical">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {primaryFamily ? primaryFamily.name : lang === 'en' ? 'Family & Loved Ones' : 'Gia đình & Người thân'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {primaryFamily
                    ? lang === 'en'
                      ? `${primaryFamily.members?.length || 0} connected members`
                      : `${primaryFamily.members?.length || 0} thành viên đang kết nối`
                    : lang === 'en'
                    ? 'Not in a family group yet'
                    : 'Chưa tham gia nhóm gia đình'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('family')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:text-teal-700 cursor-pointer"
            >
              <span>{t('fam_btn_manage')}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {!primaryFamily || !primaryFamily.members?.length ? (
            <div className="py-6 text-center bg-slate-50/70 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 px-4">
              <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                Kết nối gia đình để theo dõi chỉ số & nhắc nhở người thân an toàn.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('family')}
                className="mt-3 px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Tạo / Tham gia nhóm
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {primaryFamily.members.slice(0, 4).map((m, idx) => {
                const u = m.userId || {};
                const name = u.fullName || u.name || u.email || 'Thành viên';
                const isAdmin = m.role === 'ADMIN';
                const isDep = Boolean(u.isDependent || m.role === 'DEPENDENT');

                return (
                  <div
                    key={m._id || idx}
                    onClick={() => onNavigateTab('family')}
                    className="py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 -mx-2 px-2 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-teal-600/10 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden">
                        {u.avatar || u.avatarUrl ? (
                          <img src={u.avatar || u.avatarUrl} alt={name} className="w-full h-full object-cover" />
                        ) : (
                          name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{name}</p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {isDep ? `Hồ sơ phụ thuộc • ${u.relationship || 'Người thân'}` : u.email || 'Thành viên'}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        isAdmin
                          ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                          : isDep
                          ? 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {isAdmin ? 'Trưởng nhóm' : isDep ? 'Phụ thuộc' : 'Thành viên'}
                    </span>
                  </div>
                );
              })}

              <div className="pt-3 mt-1 flex items-center justify-end text-[11px] text-slate-400">
                <button
                  type="button"
                  onClick={() => onNavigateTab('privacy')}
                  className="text-teal-600 dark:text-teal-400 font-semibold hover:underline cursor-pointer flex items-center gap-1"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                  <span>{lang === 'en' ? 'Privacy settings' : 'Cài đặt quyền riêng tư'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Phải: Trợ lý AI Phân tích & Lộ trình Sức khỏe */}
        <div ref={aiSectionRef} className="lg:col-span-7">
          <AiSummaryCard
            memberId={currentUser?._id}
            isSelfView={true}
            memberName={displayName}
            onOpenHabits={() => onNavigateTab('habits')}
            onOpenLifestyleEval={onOpenLifestyleEval}
          />
        </div>
      </div>

      {/* ─── FOOTER TỐI GIẢN ─── */}
      <footer className="pt-4 pb-2 border-t border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>© {new Date().getFullYear()} HealthJourney — Nhật ký & Sức khỏe gia đình</span>
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => onNavigateTab('privacy')} className="hover:text-teal-600 cursor-pointer">
            Quyền riêng tư
          </button>
          <button type="button" onClick={() => onNavigateTab('profile')} className="hover:text-teal-600 cursor-pointer">
            Hồ sơ cá nhân
          </button>
        </div>
      </footer>

      {/* ─── MODAL HUY HIỆU THÀNH TÍCH ─── */}
      {isBadgesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 relative max-h-[85vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setIsBadgesModalOpen(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full cursor-pointer"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  Chuỗi đo & Huy hiệu ({currentStreak} ngày)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Kỷ lục: {streakData?.longestStreak || 0} ngày • Đạt {totalBadgesUnlocked}/{totalBadgesAvailable} huy hiệu
                </p>
              </div>
            </div>

            {badges.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                Ghi nhận chỉ số sức khỏe đầu tiên để bắt đầu mở khóa huy hiệu!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-2">
                {badges.map((badge) => (
                  <div
                    key={badge.id}
                    className={`p-3.5 rounded-2xl border flex items-start gap-3 ${
                      badge.isUnlocked
                        ? 'bg-teal-50/50 dark:bg-teal-950/20 border-teal-200 dark:border-teal-800'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-60'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 flex items-center justify-center text-xl shrink-0 border border-slate-100 dark:border-slate-700">
                      {badge.isUnlocked ? badge.icon : <Lock className="w-4 h-4 text-slate-400" />}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                        {badge.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        {badge.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsBadgesModalOpen(false)}
              className="mt-4 w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
