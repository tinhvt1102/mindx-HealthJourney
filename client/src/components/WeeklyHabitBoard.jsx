import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  CheckCircle2,
  Circle,
  Dumbbell,
  Utensils,
  Sparkles,
  Plus,
  RefreshCw,
  Check,
  X,
  CheckSquare,
  Table2,
  TrendingUp,
  Users,
  Activity,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area } from 'recharts';
import { habitService, healthRecordService } from '../services/api';
import { evaluateMedicalThreshold } from '../utils/healthThresholds';
import LifestyleEvaluatorModal from './LifestyleEvaluatorModal';
import { useLanguage } from '../context/LanguageContext';

const DAY_COLUMNS = [
  { short: 'T2', full: 'Thứ 2', dow: 1 },
  { short: 'T3', full: 'Thứ 3', dow: 2 },
  { short: 'T4', full: 'Thứ 4', dow: 3 },
  { short: 'T5', full: 'Thứ 5', dow: 4 },
  { short: 'T6', full: 'Thứ 6', dow: 5 },
  { short: 'T7', full: 'Thứ 7', dow: 6 },
  { short: 'CN', full: 'Chủ nhật', dow: 0 },
];

const SCHEDULE_PRESETS = [
  { id: 'daily', label: 'Mỗi ngày', days: [] },
  { id: '246', label: 'T2, T4, T6', days: [1, 3, 5] },
  { id: '35cn', label: 'T3, T5, CN', days: [2, 4, 0] },
  { id: 'weekend', label: 'Cuối tuần', days: [6, 0] },
];

const isItemScheduledForDate = (item, dateStr) => {
  if (!item?.targetDays || item.targetDays.length === 0) return true;
  const dow = new Date(dateStr + 'T00:00:00Z').getUTCDay();
  return item.targetDays.includes(dow);
};

const formatTargetDaysLabel = (targetDays) => {
  if (!targetDays || targetDays.length === 0 || targetDays.length === 7) return '';
  const map = { 1: 'T2', 2: 'T3', 3: 'T4', 4: 'T5', 5: 'T6', 6: 'T7', 0: 'CN' };
  const order = [1, 2, 3, 4, 5, 6, 0];
  return order
    .filter((d) => targetDays.includes(d))
    .map((d) => map[d])
    .join(', ');
};

export default function WeeklyHabitBoard({ initialAiText = null, onNavigateToAi = null }) {
  const { lang } = useLanguage();
  const [currentDate, setCurrentDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [completingToday, setCompletingToday] = useState(false);
  const [viewMode, setViewMode] = useState('matrix'); // 'matrix' (Mockup 2) | 'grid' | 'today'

  const [weekData, setWeekData] = useState({
    weekStart: '',
    weekDates: [],
    plan: null,
    logs: [],
    streak: { currentStreak: 0, longestStreak: 0, totalDaysLogged: 0 },
  });
  const [healthRecords, setHealthRecords] = useState([]);
  const [familyProgress, setFamilyProgress] = useState({ familyName: null, members: [] });

  const [filterCategory, setFilterCategory] = useState('all'); // 'all' | 'diet' | 'workout' | 'lifestyle'
  const [showAddModal, setShowAddModal] = useState(false);
  const [showLifestyleModal, setShowLifestyleModal] = useState(false);
  const [newItem, setNewItem] = useState({
    title: '',
    detail: '',
    category: 'diet',
    targetDays: [],
  });
  const [actionMessage, setActionMessage] = useState(null);

  const todayStr = new Date().toISOString().split('T')[0];

  const fetchAllBoardData = useCallback(async (date) => {
    try {
      setLoading(true);
      const [weekRes, recRes, famRes] = await Promise.allSettled([
        habitService.getWeekPlan(date),
        healthRecordService.getAll({ days: 14 }),
        habitService.getFamilyProgress(date),
      ]);

      if (weekRes.status === 'fulfilled' && weekRes.value?.success) {
        const res = weekRes.value;
        setWeekData({
          weekStart: res.weekStart,
          weekDates: res.weekDates || [],
          plan: res.plan,
          logs: res.logs || [],
          streak: res.streak || { currentStreak: 0, longestStreak: 0, totalDaysLogged: 0 },
        });
      }

      if (recRes.status === 'fulfilled' && recRes.value?.success) {
        setHealthRecords(recRes.value.data || []);
      }

      if (famRes.status === 'fulfilled' && famRes.value?.success) {
        setFamilyProgress({
          familyName: famRes.value.familyName || null,
          members: famRes.value.members || [],
        });
      }
    } catch (err) {
      console.error('Lỗi tải kế hoạch tuần:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllBoardData(currentDate);
  }, [currentDate, fetchAllBoardData]);

  const handlePrevWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() - 7);
    setCurrentDate(d.toISOString().split('T')[0]);
  };

  const handleNextWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + 7);
    setCurrentDate(d.toISOString().split('T')[0]);
  };

  const handleCurrentWeek = () => {
    setCurrentDate(todayStr);
  };

  const handleToggle = async (dateStr, itemId, isCompleted) => {
    setWeekData((prev) => {
      const existingLog = prev.logs.find((l) => l.date === dateStr);
      let updatedLogs;
      if (existingLog) {
        const updatedItemIds = isCompleted
          ? existingLog.completedItemIds.filter((id) => id !== itemId)
          : [...existingLog.completedItemIds, itemId];
        updatedLogs = prev.logs.map((l) =>
          l.date === dateStr ? { ...l, completedItemIds: updatedItemIds } : l
        );
      } else {
        updatedLogs = [
          ...prev.logs,
          { date: dateStr, completedItemIds: isCompleted ? [] : [itemId] },
        ];
      }
      return { ...prev, logs: updatedLogs };
    });

    try {
      const res = await habitService.toggleHabit({
        date: dateStr,
        itemId,
        completed: !isCompleted,
      });
      if (res.success && res.streak) {
        setWeekData((prev) => ({ ...prev, streak: res.streak }));
      }
      const famRes = await habitService.getFamilyProgress(currentDate);
      if (famRes?.success) {
        setFamilyProgress({ familyName: famRes.familyName, members: famRes.members || [] });
      }
    } catch (err) {
      console.error('Lỗi cập nhật thói quen:', err);
      fetchAllBoardData(currentDate);
    }
  };

  const planItems = weekData.plan?.items || [];
  const filteredItems = useMemo(
    () => planItems.filter((item) => filterCategory === 'all' || item.category === filterCategory),
    [planItems, filterCategory]
  );

  // Tiến độ từng ngày & cả tuần (tính đúng theo các mục được lên lịch trong ngày đó)
  const getDayCompletion = useCallback(
    (dateStr) => {
      const log = weekData.logs.find((l) => l.date === dateStr);
      const completedIds = log?.completedItemIds || [];
      const scheduledItems = filteredItems.filter((item) => isItemScheduledForDate(item, dateStr));
      const completed = scheduledItems.filter((item) => completedIds.includes(item.id)).length;
      const total = scheduledItems.length;
      const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
      return { completed, total, percentage, completedIds, scheduledItems };
    },
    [weekData.logs, filteredItems]
  );

  const { totalScheduledWeekTasks, totalCompletedWeekTasks, weekPercentage } = useMemo(() => {
    let scheduled = 0;
    let completed = 0;
    weekData.weekDates.forEach((dateStr) => {
      const day = getDayCompletion(dateStr);
      scheduled += day.total;
      completed += day.completed;
    });
    const pct = scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0;
    return { totalScheduledWeekTasks: scheduled, totalCompletedWeekTasks: completed, weekPercentage: pct };
  }, [weekData.weekDates, getDayCompletion]);

  const todayStats = useMemo(() => getDayCompletion(todayStr), [getDayCompletion, todayStr]);
  const isTodayFullyDone = todayStats.total > 0 && todayStats.completed === todayStats.total;

  const handleCompleteToday = async () => {
    const todayScheduledIds = planItems
      .filter((item) => isItemScheduledForDate(item, todayStr))
      .map((item) => item.id);

    if (todayScheduledIds.length === 0) return;

    try {
      setCompletingToday(true);
      const res = await habitService.completeToday({
        date: todayStr,
        itemIds: todayScheduledIds,
      });
      if (res.success) {
        setActionMessage('Tuyệt vời! Bạn đã hoàn thành toàn bộ mục tiêu hôm nay.');
        setTimeout(() => setActionMessage(null), 3500);
        fetchAllBoardData(currentDate);
      }
    } catch (err) {
      console.error('Lỗi hoàn thành hôm nay:', err);
    } finally {
      setCompletingToday(false);
    }
  };

  const handleSyncAi = async (customText = null) => {
    const textToSync = customText || initialAiText;
    if (!textToSync) {
      if (onNavigateToAi) {
        onNavigateToAi();
      } else {
        setActionMessage('Hãy nhấn "Tạo phân tích AI" ở trang Tổng quan trước để đồng bộ lộ trình.');
        setTimeout(() => setActionMessage(null), 4000);
      }
      return;
    }

    try {
      setSyncing(true);
      const res = await habitService.syncFromAi({
        summaryText: textToSync,
        weekStart: weekData.weekStart,
      });
      if (res.success) {
        setActionMessage(res.message || 'Đã đồng bộ kế hoạch tuần từ AI!');
        fetchAllBoardData(currentDate);
        setTimeout(() => setActionMessage(null), 4000);
      }
    } catch (err) {
      setActionMessage(err.response?.data?.message || 'Không thể đồng bộ lộ trình từ AI');
      setTimeout(() => setActionMessage(null), 4000);
    } finally {
      setSyncing(false);
    }
  };

  const handleAddItem = async (e) => {
    e.preventDefault();
    if (!newItem.title.trim()) return;

    const itemToAdd = {
      id: `custom_${Date.now()}`,
      category: newItem.category,
      title: newItem.title.trim(),
      detail: newItem.detail.trim(),
      targetDays: newItem.targetDays,
      order: planItems.length,
    };

    try {
      const res = await habitService.savePlan({
        weekStart: weekData.weekStart || currentDate,
        items: [...planItems, itemToAdd],
      });
      if (res.success) {
        setWeekData((prev) => ({ ...prev, plan: res.plan }));
        setNewItem({ title: '', detail: '', category: 'diet', targetDays: [] });
        setShowAddModal(false);
        setActionMessage('Đã thêm mục mới vào kế hoạch!');
        setTimeout(() => setActionMessage(null), 3000);
      }
    } catch (err) {
      console.error('Lỗi thêm mục thói quen:', err);
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!window.confirm('Bạn có chắc muốn xóa mục thói quen này không?')) return;
    try {
      const res = await habitService.savePlan({
        weekStart: weekData.weekStart,
        items: planItems.filter((i) => i.id !== itemId),
      });
      if (res.success) {
        setWeekData((prev) => ({ ...prev, plan: res.plan }));
      }
    } catch (err) {
      console.error('Lỗi xóa mục thói quen:', err);
    }
  };

  const toggleDayInForm = (dow) => {
    setNewItem((prev) => {
      const exists = prev.targetDays.includes(dow);
      return {
        ...prev,
        targetDays: exists ? prev.targetDays.filter((d) => d !== dow) : [...prev.targetDays, dow],
      };
    });
  };

  // Dữ liệu đối chiếu Thói quen & Sức khỏe (lấy ưu tiên Huyết áp, hoặc Nhịp tim / Đường huyết / Cân nặng)
  const healthCorrelation = useMemo(() => {
    const priorityOrder = ['BLOOD_PRESSURE', 'HEART_RATE', 'BLOOD_SUGAR', 'WEIGHT'];
    for (const metricType of priorityOrder) {
      const matched = healthRecords
        .filter((r) => r.type === metricType)
        .sort((a, b) => new Date(a.recordedAt) - new Date(b.recordedAt));
      if (matched.length > 0) {
        const latest = matched[matched.length - 1];
        const evalRes = evaluateMedicalThreshold(metricType, latest);
        const valueLabel =
          metricType === 'BLOOD_PRESSURE'
            ? `Huyết áp ${evalRes.label.toLowerCase()} ${latest.systolic}/${latest.diastolic} mmHg`
            : metricType === 'HEART_RATE'
            ? `Nhịp tim ${latest.value} bpm (${evalRes.label.toLowerCase()})`
            : metricType === 'BLOOD_SUGAR'
            ? `Đường huyết ${latest.value} mg/dL (${evalRes.label.toLowerCase()})`
            : `Cân nặng ${latest.value} kg`;

        const waveData =
          matched.length >= 2
            ? matched.slice(-7).map((r, i) => ({
                idx: i,
                val: metricType === 'BLOOD_PRESSURE' ? Number(r.systolic) : Number(r.value),
              }))
            : [118, 121, 119, 120, 118, 117].map((v, i) => ({ idx: i, val: v }));

        return { hasData: true, valueLabel, waveData };
      }
    }
    return {
      hasData: false,
      valueLabel: 'Ghi thêm chỉ số để đối chiếu xu hướng thực tế',
      waveData: [72, 75, 74, 78, 76, 80].map((v, i) => ({ idx: i, val: v })),
    };
  }, [healthRecords]);

  const formatWeekRange = () => {
    if (!weekData.weekDates?.length) return '';
    const s = weekData.weekDates[0].split('-');
    const e = weekData.weekDates[weekData.weekDates.length - 1].split('-');
    return `${s[2]}/${s[1]} - ${e[2]}/${e[1]}/${e[0]}`;
  };

  return (
    <div className="space-y-5">
      {/* Alert Feedback */}
      {actionMessage && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{actionMessage}</span>
          </div>
          <button onClick={() => setActionMessage(null)} className="text-emerald-600 hover:text-emerald-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ─── TOP CLINICAL TEAL STREAK BANNER (Mockup 2 - KHÔNG có khiên bảo vệ) ─── */}
      <div className="bg-gradient-to-r from-teal-50/90 via-emerald-50/60 to-white dark:from-slate-900 dark:via-slate-900 dark:to-teal-950/30 border border-teal-200/80 dark:border-teal-900/60 rounded-2xl p-4 sm:p-5 card-clinical">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Trái: Streak pill + Kỷ lục */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-teal-100 dark:border-slate-700 shadow-2xs">
              <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                {weekData.streak.currentStreak} ngày liên tiếp
              </span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Kỷ lục: <strong className="text-slate-800 dark:text-slate-200">{weekData.streak.longestStreak} ngày</strong>
              <span className="mx-2 text-slate-300 dark:text-slate-700">•</span>
              Tích lũy: <strong className="text-slate-800 dark:text-slate-200">{weekData.streak.totalDaysLogged} ngày</strong>
            </div>
          </div>

          {/* Giữa: Thanh tiến độ tuần */}
          <div className="flex-1 max-w-md">
            <div className="flex items-center justify-between text-xs font-bold mb-1.5">
              <span className="text-slate-700 dark:text-slate-200">Tiến độ tuần</span>
              <span className="text-teal-700 dark:text-teal-400">
                {weekPercentage}% <span className="font-medium text-slate-400">({totalCompletedWeekTasks}/{totalScheduledWeekTasks})</span>
              </span>
            </div>
            <div className="w-full h-2.5 bg-white dark:bg-slate-800 rounded-full overflow-hidden border border-teal-100/80 dark:border-slate-700">
              <div
                className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${weekPercentage}%` }}
              />
            </div>
          </div>

          {/* Phải: Nút Hoàn thành hôm nay */}
          <div className="shrink-0">
            <button
              type="button"
              disabled={completingToday || isTodayFullyDone || todayStats.total === 0}
              onClick={handleCompleteToday}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs ${
                isTodayFullyDone
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 cursor-default'
                  : 'bg-teal-600 hover:bg-teal-700 text-white shadow-teal-600/20 disabled:opacity-50'
              }`}
            >
              <Check className="w-4 h-4" />
              <span>
                {completingToday
                  ? lang === 'en'
                    ? 'Saving...'
                    : 'Đang lưu...'
                  : isTodayFullyDone
                  ? lang === 'en'
                    ? 'Completed Today'
                    : 'Đã hoàn thành hôm nay'
                  : lang === 'en'
                  ? 'Complete Today'
                  : 'Hoàn thành hôm nay'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ─── CONTROL BAR ─── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-3.5 card-clinical flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Điều hướng tuần */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-slate-100/90 dark:bg-slate-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={handlePrevWeek}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-all cursor-pointer"
              title={lang === 'en' ? 'Previous week' : 'Tuần trước'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-bold text-slate-800 dark:text-slate-200 min-w-[138px] text-center">
              {formatWeekRange()}
            </span>
            <button
              type="button"
              onClick={handleNextWeek}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-all cursor-pointer"
              title={lang === 'en' ? 'Next week' : 'Tuần sau'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleCurrentWeek}
            className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-all cursor-pointer"
          >
            {lang === 'en' ? 'Today' : 'Hôm nay'}
          </button>
        </div>

        {/* Chế độ xem & Bộ lọc */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-slate-100/90 dark:bg-slate-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                viewMode === 'matrix'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'Weekly Board' : 'Bảng tuần'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('today')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                viewMode === 'today'
                  ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? "Today's Focus" : 'Chi tiết hôm nay'}</span>
            </button>
          </div>

          <div className="flex items-center gap-1 bg-slate-100/90 dark:bg-slate-800 p-1 rounded-xl">
            {[
              { id: 'all', label: lang === 'en' ? 'All' : 'Tất cả' },
              { id: 'diet', label: lang === 'en' ? 'Diet' : 'Ăn uống' },
              { id: 'workout', label: lang === 'en' ? 'Workout' : 'Tập luyện' },
              { id: 'lifestyle', label: lang === 'en' ? 'Lifestyle' : 'Sinh hoạt' },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilterCategory(cat.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  filterCategory === cat.id
                    ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Nút đồng bộ AI, Đánh giá thói quen & Thêm mục */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowLifestyleModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800 rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'AI Habit Check' : 'AI Đánh giá thói quen'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSyncAi()}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>
              {syncing
                ? lang === 'en'
                  ? 'Syncing...'
                  : 'Đang đồng bộ...'
                : lang === 'en'
                ? 'Sync from AI'
                : 'Đồng bộ từ AI'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'Add Habit' : 'Thêm mục'}</span>
          </button>
        </div>
      </div>

      {/* ─── MAIN HABIT CONTENT ─── */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/70 dark:border-slate-800 card-clinical">
          <RefreshCw className="w-7 h-7 animate-spin text-teal-600 mb-2" />
          <p className="text-xs font-medium">Đang tải ma trận thói quen...</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-10 text-center max-w-lg mx-auto card-clinical">
          <div className="w-12 h-12 mx-auto mb-3 bg-teal-50 dark:bg-teal-950/50 rounded-2xl flex items-center justify-center text-teal-600 dark:text-teal-400">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
            Chưa có thói quen nào trong tuần này
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 leading-relaxed">
            Nhấn <strong>"Đồng bộ từ AI"</strong> ở trang Tổng quan để tự động chia lịch ăn uống & tập luyện theo ngày, hoặc tự thêm mục thói quen mới.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowLifestyleModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>AI Đánh giá thói quen</span>
            </button>
            <button
              type="button"
              onClick={() => handleSyncAi()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800 rounded-xl text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Đồng bộ từ AI</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tự thêm mục</span>
            </button>
          </div>
        </div>
      ) : viewMode === 'matrix' ? (
        /* ─── HABIT MATRIX VIEW (MOCKUP 2 DEFAULT) ─── */
        <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl card-clinical overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="text-left py-3.5 px-5 text-xs font-bold text-slate-700 dark:text-slate-200 w-[36%]">
                    Thói quen
                  </th>
                  {weekData.weekDates.map((dateStr, idx) => {
                    const isToday = dateStr === todayStr;
                    const dayNum = dateStr.split('-')[2];
                    const colMeta = DAY_COLUMNS[idx];
                    return (
                      <th
                        key={dateStr}
                        className={`py-3 px-2 text-center text-xs font-bold ${
                          isToday
                            ? 'bg-teal-50/80 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {isToday ? (
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-teal-600 text-white text-[11px] font-bold shadow-2xs">
                            Hôm nay
                          </span>
                        ) : (
                          <span>
                            {colMeta?.short} ({dayNum})
                          </span>
                        )}
                      </th>
                    );
                  })}
                  <th className="py-3.5 px-4 text-center text-xs font-bold text-slate-700 dark:text-slate-200 w-24">
                    Chuỗi tuần
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredItems.map((item) => {
                  const categoryLabel =
                    item.category === 'diet'
                      ? 'Ăn uống'
                      : item.category === 'lifestyle'
                      ? 'Sinh hoạt'
                      : 'Tập luyện';
                  const categoryBadgeCls =
                    item.category === 'diet'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : item.category === 'lifestyle'
                      ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300';
                  const scheduleLabel = formatTargetDaysLabel(item.targetDays);

                  let scheduledCount = 0;
                  let doneCount = 0;
                  weekData.weekDates.forEach((d) => {
                    if (isItemScheduledForDate(item, d)) {
                      scheduledCount += 1;
                      const log = weekData.logs.find((l) => l.date === d);
                      if (log?.completedItemIds?.includes(item.id)) doneCount += 1;
                    }
                  });
                  const rowComplete = scheduledCount > 0 && doneCount === scheduledCount;

                  return (
                    <tr
                      key={item.id}
                      className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      {/* Cột trái: Tên thói quen + nhãn */}
                      <td className="py-3.5 px-5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="text-xs sm:text-[13px] font-bold text-slate-800 dark:text-slate-100"
                                title={item.detail || item.title}
                              >
                                {item.title}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${categoryBadgeCls}`}
                              >
                                {categoryLabel}
                                {scheduleLabel ? ` • ${scheduleLabel}` : ''}
                              </span>
                            </div>
                            {item.detail && (
                              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 line-clamp-1">
                                {item.detail}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all cursor-pointer shrink-0"
                            title="Xóa mục này"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>

                      {/* 7 Cột ngày T2 -> CN */}
                      {weekData.weekDates.map((dateStr) => {
                        const isToday = dateStr === todayStr;
                        const scheduled = isItemScheduledForDate(item, dateStr);
                        const log = weekData.logs.find((l) => l.date === dateStr);
                        const done = Boolean(log?.completedItemIds?.includes(item.id));

                        return (
                          <td
                            key={dateStr}
                            className={`py-3 px-2 text-center ${
                              isToday ? 'bg-teal-50/40 dark:bg-teal-950/20' : ''
                            }`}
                          >
                            {!scheduled ? (
                              <span className="text-slate-300 dark:text-slate-700 font-bold text-sm select-none">
                                —
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleToggle(dateStr, item.id, done)}
                                aria-label={`Tick ${item.title} ngày ${dateStr}`}
                                className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-all cursor-pointer ${
                                  done
                                    ? 'bg-teal-600 text-white shadow-xs hover:bg-teal-700 scale-105'
                                    : isToday
                                    ? 'border-2 border-teal-400 bg-white dark:bg-slate-900 hover:bg-teal-50'
                                    : 'border-2 border-slate-200 dark:border-slate-700 hover:border-teal-400 bg-white dark:bg-slate-900'
                                }`}
                              >
                                {done && <Check className="w-4 h-4 stroke-[3]" />}
                              </button>
                            )}
                          </td>
                        );
                      })}

                      {/* Cột phải: Chuỗi tuần */}
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center justify-center min-w-[44px] px-2 py-0.5 rounded-full text-xs font-extrabold ${
                            rowComplete
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {doneCount}/{scheduledCount}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* ─── TODAY FOCUS VIEW ─── */
        <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-6 card-clinical space-y-5">
          <div className="flex flex-wrap items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-3">
            <div>
              <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-0.5 rounded-full uppercase">
                Hôm nay • {new Date(todayStr).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' })}
              </span>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-1.5">
                Danh sách mục tiêu cần thực hiện
              </h3>
            </div>
            <div className="text-xs font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 px-3.5 py-2 rounded-xl">
              {todayStats.completed}/{todayStats.total} hoàn thành ({todayStats.percentage}%)
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {todayStats.scheduledItems.map((item) => {
              const done = todayStats.completedIds.includes(item.id);
              const categoryLabel =
                item.category === 'diet'
                  ? 'Ăn uống'
                  : item.category === 'lifestyle'
                  ? 'Sinh hoạt'
                  : 'Tập luyện';
              const categoryBadgeCls =
                item.category === 'diet'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : item.category === 'lifestyle'
                  ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300';
              return (
                <div
                  key={item.id}
                  onClick={() => handleToggle(todayStr, item.id, done)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${
                    done
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800'
                      : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700 hover:border-teal-400'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {done ? (
                      <CheckCircle2 className="w-5 h-5 text-teal-600" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h5 className={`text-sm font-bold ${done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                        {item.title}
                      </h5>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${categoryBadgeCls}`}>
                        {categoryLabel}
                      </span>
                    </div>
                    {item.detail && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{item.detail}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ─── BOTTOM 2-COLUMN INSIGHTS ROW (MOCKUP 2) ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Trái: Đối chiếu Thói quen & Sức khỏe */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5 card-clinical flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>Đối chiếu Thói quen & Sức khỏe</span>
            </h4>
            <div className="p-3 rounded-xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-100 dark:border-teal-900/50 text-xs">
              <p className="text-slate-600 dark:text-slate-300 font-medium">
                {weekPercentage >= 80
                  ? `Duy trì xuất sắc (${weekPercentage}% mục tiêu)`
                  : `Đang đạt ${weekPercentage}% mục tiêu tuần này`}
              </p>
              <p className="text-slate-900 dark:text-white font-bold mt-1 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                <span className="truncate">{healthCorrelation.valueLabel}</span>
              </p>
            </div>
          </div>

          <div className="w-28 sm:w-36 h-20 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={healthCorrelation.waveData} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="habitHealthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0d9488" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#0d9488" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="val"
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  fill="url(#habitHealthGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Phải: Thi đua cùng Gia đình */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5 card-clinical">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>Thi đua cùng Gia đình</span>
            </h4>
            {familyProgress.familyName && (
              <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 px-2.5 py-0.5 rounded-full">
                {familyProgress.familyName}
              </span>
            )}
          </div>

          {familyProgress.members.length === 0 ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-3 text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-200 w-28 truncate">
                  Bạn • {weekPercentage}% {weekData.streak.currentStreak > 0 ? '🔥' : ''}
                </span>
                <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-teal-600 rounded-full transition-all duration-500"
                    style={{ width: `${weekPercentage}%` }}
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-400">
                Tham gia nhóm Gia đình để cùng theo dõi tiến độ thói quen với người thân.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {familyProgress.members.slice(0, 4).map((m) => (
                <div key={m.userId} className="flex items-center gap-3 text-xs">
                  <div className="w-32 sm:w-36 shrink-0 flex items-center gap-1 truncate">
                    <span className={`font-bold truncate ${m.isSelf ? 'text-teal-700 dark:text-teal-300' : 'text-slate-700 dark:text-slate-200'}`}>
                      {m.name}
                    </span>
                    <span className="text-slate-400">•</span>
                    <span className="font-extrabold text-slate-800 dark:text-slate-100">{m.percentage}%</span>
                    {m.currentStreak > 0 && <span>🔥</span>}
                  </div>
                  <div className="flex-1 h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        m.isSelf ? 'bg-teal-600' : 'bg-emerald-400'
                      }`}
                      style={{ width: `${m.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ─── MODAL THÊM MỤC MỚI (Split Studio 2 Cột — Clinical Teal) ─── */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* ─── CỘT TRÁI: CHỌN NHÓM & MẪU THÓI QUEN NHANH ─── */}
            <aside className="md:col-span-5 bg-teal-50/75 dark:bg-teal-950/30 border-b md:border-b-0 md:border-r border-teal-100 dark:border-teal-900/50 p-5 flex flex-col justify-between gap-4 overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                    1. Chọn nhóm thói quen
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="md:hidden w-7 h-7 rounded-full hover:bg-teal-100/80 flex items-center justify-center text-slate-500 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 md:grid-cols-1 gap-1.5">
                  {[
                    { id: 'diet', label: 'Ăn uống', Icon: Utensils, desc: 'Dinh dưỡng & nước uống' },
                    { id: 'workout', label: 'Tập luyện', Icon: Dumbbell, desc: 'Cardio, đi bộ & giãn cơ' },
                    { id: 'lifestyle', label: 'Sinh hoạt', Icon: Sparkles, desc: 'Giấc ngủ & thói quen tốt' },
                  ].map((cat) => {
                    const active = newItem.category === cat.id;
                    const CatIcon = cat.Icon;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setNewItem({ ...newItem, category: cat.id })}
                        className={`w-full px-3 py-2.5 rounded-2xl text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                          active
                            ? 'bg-white dark:bg-slate-800 border border-teal-400 text-teal-900 dark:text-teal-100 shadow-2xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/60 border border-transparent'
                        }`}
                      >
                        <CatIcon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-600' : 'text-slate-400'}`} />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{cat.label}</div>
                          <div className="hidden md:block text-[10px] text-slate-400 truncate">{cat.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Gợi ý mẫu nhanh 1 chạm theo nhóm */}
                <div className="space-y-2 pt-2 border-t border-teal-100 dark:border-teal-900/50">
                  <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 block">
                    Gợi ý chọn nhanh 1 chạm
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(newItem.category === 'diet'
                      ? [
                          { title: 'Uống đủ 2 lít nước lọc', detail: 'Chia đều 4 chai 500ml từ sáng đến tối' },
                          { title: 'Ăn sáng đủ đạm trước 9h', detail: 'Trứng, yến mạch hoặc sữa hạt' },
                          { title: 'Giảm trà sữa & đồ ngọt', detail: 'Thay bằng trà không đường hoặc nước lọc' },
                        ]
                      : newItem.category === 'workout'
                      ? [
                          { title: 'Đi bộ nhanh 30 phút', detail: 'Duy trì nhịp độ đều sau giờ làm' },
                          { title: 'Giãn cơ cổ vai gáy 10 phút', detail: 'Thực hiện sau mỗi 2 tiếng ngồi máy tính' },
                          { title: 'Cardio nhẹ 3 buổi/tuần', detail: 'Chạy bộ chậm hoặc đạp xe 25-30 phút' },
                        ]
                      : [
                          { title: 'Ngủ trước 23h00', detail: 'Ngắt điện thoại trước giờ ngủ 30 phút' },
                          { title: 'Thư giãn mắt 20-20-20', detail: 'Mỗi 20 phút nhìn xa 6m trong 20 giây' },
                          { title: 'Không ăn khuya sau 21h', detail: 'Giúp tiêu hóa nhẹ nhàng và ngủ sâu hơn' },
                        ]
                    ).map((preset) => (
                      <button
                        key={preset.title}
                        type="button"
                        onClick={() =>
                          setNewItem({
                            ...newItem,
                            title: preset.title,
                            detail: preset.detail,
                          })
                        }
                        className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-teal-200/80 dark:border-teal-800 text-[11px] font-semibold text-teal-800 dark:text-teal-200 hover:bg-teal-100/60 cursor-pointer transition-colors"
                      >
                        + {preset.title}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </aside>

            {/* ─── CỘT PHẢI: THIẾT LẬP MỤC TIÊU & LỊCH TUẦN ─── */}
            <form onSubmit={handleAddItem} className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4 overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                      Thêm thói quen vào Bảng tuần
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Thiết lập mục tiêu nhỏ dễ duy trì mỗi ngày
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="hidden md:flex w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                      Tên thói quen ngắn gọn *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ví dụ: Uống đủ 2L nước, Đi bộ 30 phút..."
                      value={newItem.title}
                      onChange={(e) => setNewItem({ ...newItem, title: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                      Hướng dẫn thực hiện (tùy chọn)
                    </label>
                    <input
                      type="text"
                      placeholder="Ví dụ: Giảm muối < 5g/ngày, uống 2L nước..."
                      value={newItem.detail}
                      onChange={(e) => setNewItem({ ...newItem, detail: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    Lịch thực hiện trong tuần
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {SCHEDULE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setNewItem({ ...newItem, targetDays: preset.days })}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {DAY_COLUMNS.map((col) => {
                      const active = newItem.targetDays.length === 0 || newItem.targetDays.includes(col.dow);
                      return (
                        <button
                          key={col.dow}
                          type="button"
                          onClick={() => toggleDayInForm(col.dow)}
                          className={`py-2 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'bg-white dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {col.short}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    {newItem.targetDays.length === 0
                      ? 'Đang áp dụng cho tất cả các ngày trong tuần.'
                      : `Áp dụng vào: ${formatTargetDaysLabel(newItem.targetDays)}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white rounded-xl shadow-md shadow-teal-600/20 cursor-pointer"
                >
                  Lưu vào Bảng tuần
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal AI Đánh giá thói quen ăn uống, sinh hoạt & tập luyện */}
      <LifestyleEvaluatorModal
        isOpen={showLifestyleModal}
        onClose={() => setShowLifestyleModal(false)}
        weekStart={weekData.weekStart || currentDate}
        existingItems={planItems}
        onAppliedToBoard={(addedCount) => {
          setActionMessage(
            addedCount > 0
              ? `Đã thêm ${addedCount} giải pháp cải thiện từ AI vào Bảng tuần.`
              : 'Các giải pháp được chọn đã có sẵn trong Bảng tuần của bạn.'
          );
          fetchAllBoardData(currentDate);
        }}
      />
    </div>
  );
}
