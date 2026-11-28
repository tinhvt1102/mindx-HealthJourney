import React, { useState, useEffect } from 'react';
import { 
  Pill, 
  Activity, 
  CheckCircle2, 
  Circle, 
  Plus, 
  Clock, 
  Trash2, 
  CalendarCheck, 
  Sparkles,
  X,
  AlertCircle
} from 'lucide-react';
import { reminderService } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const REMINDER_TEMPLATES = [
  {
    type: 'MEDICATION',
    title: 'Uống thuốc huyết áp sáng',
    time: '07:00',
    dosage: '1 viên sau ăn',
  },
  {
    type: 'MEASUREMENT',
    title: 'Đo huyết áp & nhịp tim',
    time: '07:30',
    dosage: 'Nghỉ ngơi 5 phút trước đo',
  },
  {
    type: 'MEASUREMENT',
    title: 'Đo đường huyết lúc đói',
    time: '06:30',
    dosage: 'Trước bữa ăn sáng',
  },
  {
    type: 'MEDICATION',
    title: 'Bổ sung vitamin / khoáng chất',
    time: '12:00',
    dosage: '1 viên sau ăn trưa',
  },
];

const QUICK_TIMES = [
  { label: '07:00', sub: 'Sáng' },
  { label: '12:00', sub: 'Trưa' },
  { label: '18:00', sub: 'Chiều' },
  { label: '21:00', sub: 'Tối' },
];

const DOSAGE_CHIPS = ['1 viên sau ăn', '1 viên trước ăn', 'Đo khi nghỉ 5p', 'Uống với nước ấm'];

export default function RemindersWidget({ onRecordLogged }) {
  const { lang } = useLanguage();
  const [reminders, setReminders] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    type: 'MEDICATION',
    metricType: 'BLOOD_PRESSURE',
    time: '08:00',
    dosage: '',
    notes: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [remindersRes, statsRes] = await Promise.all([
        reminderService.getAll(),
        reminderService.getStats(),
      ]);
      if (remindersRes?.data) setReminders(remindersRes.data);
      if (statsRes?.data) setStats(statsRes.data);
    } catch (err) {
      console.error('Lỗi tải lịch nhắc:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggle = async (id) => {
    try {
      const res = await reminderService.toggle(id);
      if (res?.success) {
        setReminders((prev) =>
          prev.map((r) =>
            r._id === id ? { ...r, isCompletedToday: res.data.isCompletedToday } : r
          )
        );
        // Cập nhật lại stats
        const sRes = await reminderService.getStats();
        if (sRes?.data) setStats(sRes.data);
      }
    } catch (err) {
      console.error('Lỗi toggle lịch nhắc:', err);
    }
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Bạn có chắc chắn muốn xóa lịch nhắc này không?')) return;
    try {
      await reminderService.delete(id);
      setReminders((prev) => prev.filter((r) => r._id !== id));
      const sRes = await reminderService.getStats();
      if (sRes?.data) setStats(sRes.data);
    } catch (err) {
      console.error('Lỗi xóa lịch nhắc:', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setError('Vui lòng nhập tên thuốc hoặc chỉ số cần đo');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await reminderService.create(formData);
      setIsModalOpen(false);
      setFormData({
        title: '',
        type: 'MEDICATION',
        metricType: 'BLOOD_PRESSURE',
        time: '08:00',
        dosage: '',
        notes: '',
      });
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Có lỗi xảy ra khi tạo lịch nhắc');
    } finally {
      setSubmitting(false);
    }
  };

  const completedTodayCount = reminders.filter((r) => r.isCompletedToday).length;
  const progressPercent =
    reminders.length > 0 ? Math.round((completedTodayCount / reminders.length) * 100) : 0;

  return (
    <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 shadow-sm border border-slate-200/80 dark:border-slate-700">
      {/* Header Widget */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 flex items-center justify-center">
            <CalendarCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
              Lịch nhắc thuốc & Đo chỉ số
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kế hoạch tuân thủ điều trị hàng ngày
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:hover:bg-teal-900/50 dark:text-teal-300 text-xs font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Thêm nhắc nhở
        </button>
      </div>

      {/* Progress & Compliance Rate */}
      <div className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-4 mb-4 border border-slate-100 dark:border-slate-700/60">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            Tiến độ hôm nay: {completedTodayCount}/{reminders.length} hoàn thành
          </span>
          <span className="font-bold text-teal-600 dark:text-teal-400">
            {progressPercent}%
          </span>
        </div>
        <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-linear-to-r from-teal-500 to-emerald-500 transition-all duration-300 rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {stats && (
          <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Tỷ lệ tuân thủ 7 ngày qua:</span>
            <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" />
              {stats.complianceRate}% ({stats.completedWeekTasks}/{stats.expectedWeekTasks} lần)
            </span>
          </div>
        )}
      </div>

      {/* Danh sách công việc hôm nay */}
      <div className="space-y-2.5">
        {loading ? (
          <p className="text-center py-6 text-xs text-slate-400">Đang tải lịch nhắc...</p>
        ) : reminders.length === 0 ? (
          <div className="text-center py-8 text-slate-400 dark:text-slate-500">
            <Pill className="w-8 h-8 mx-auto mb-2 opacity-40 stroke-1" />
            <p className="text-xs">Bạn chưa có lịch nhắc nào. Hãy thêm để không bị quên!</p>
          </div>
        ) : (
          reminders.map((r) => {
            const isMed = r.type === 'MEDICATION';
            return (
              <div
                key={r._id}
                onClick={() => handleToggle(r._id)}
                className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                  r.isCompletedToday
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/50 opacity-80'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-teal-300 shadow-2xs'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    className="shrink-0 transition-transform active:scale-90"
                  >
                    {r.isCompletedToday ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 fill-emerald-100 dark:fill-emerald-950" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600 hover:text-teal-500" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold leading-tight truncate ${
                        r.isCompletedToday
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {r.title}
                    </p>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-0.5 font-medium">
                        <Clock className="w-3 h-3 text-teal-600" />
                        {r.time}
                      </span>
                      {r.dosage && <span>• {r.dosage}</span>}
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] font-semibold ${
                          isMed
                            ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                            : 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400'
                        }`}
                      >
                        {isMed ? 'Thuốc' : 'Đo chỉ số'}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => handleDelete(r._id, e)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                  title="Xóa lịch nhắc"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Modal Thêm Lịch Nhắc (Split Studio 2 Cột — Clinical Teal) */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-12 max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* ─── CỘT TRÁI: CHỌN LOẠI & MẪU NHẮC NHANH ─── */}
            <aside className="md:col-span-5 bg-teal-50/75 dark:bg-teal-950/30 border-b md:border-b-0 md:border-r border-teal-100 dark:border-teal-900/50 p-5 flex flex-col justify-between gap-4 overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                    {lang === 'en' ? 'Reminder Type' : 'Loại nhắc nhở'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="md:hidden w-7 h-7 rounded-full hover:bg-teal-100/80 flex items-center justify-center text-slate-500 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-1 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, type: 'MEDICATION' })}
                    className={`w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold flex items-center gap-2.5 transition-all cursor-pointer ${
                      formData.type === 'MEDICATION'
                        ? 'bg-white dark:bg-slate-800 border border-teal-400 text-teal-800 dark:text-teal-200 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    <Pill className="w-4 h-4 text-teal-600 shrink-0" />
                    <span>{lang === 'en' ? 'Daily Medication' : 'Uống thuốc định kỳ'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, type: 'MEASUREMENT' })}
                    className={`w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold flex items-center gap-2.5 transition-all cursor-pointer ${
                      formData.type === 'MEASUREMENT'
                        ? 'bg-white dark:bg-slate-800 border border-teal-400 text-teal-800 dark:text-teal-200 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    <Activity className="w-4 h-4 text-teal-600 shrink-0" />
                    <span>{lang === 'en' ? 'Measure Health Metric' : 'Đo chỉ số sức khỏe'}</span>
                  </button>
                </div>

                <div className="space-y-2 pt-2 border-t border-teal-100 dark:border-teal-900/50">
                  <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    {lang === 'en' ? '1-Tap Templates' : 'Mẫu nhắc có sẵn'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {REMINDER_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.title}
                        type="button"
                        onClick={() =>
                          setFormData({
                            ...formData,
                            type: tpl.type,
                            title: tpl.title,
                            time: tpl.time,
                            dosage: tpl.dosage,
                          })
                        }
                        className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-teal-200/80 dark:border-teal-800 text-[11px] font-semibold text-teal-800 dark:text-teal-200 hover:bg-teal-100/60 cursor-pointer transition-colors"
                      >
                        + {tpl.title}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="hidden md:block p-3 rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-teal-100 dark:border-teal-900/60 text-[11px] text-slate-600 dark:text-slate-300">
                <strong className="text-teal-700 dark:text-teal-300 block mb-0.5">
                  {lang === 'en' ? 'Daily Adherence' : 'Theo dõi tuân thủ'}
                </strong>
                {lang === 'en'
                  ? 'Check off your reminders right on the Overview dashboard.'
                  : 'Mục nhắc sẽ hiển thị ngay trên trang Tổng quan để bạn tick hoàn thành mỗi ngày.'}
              </div>
            </aside>

            {/* ─── CỘT PHẢI: THIẾT LẬP LỊCH NHẮC ─── */}
            <form onSubmit={handleSubmit} className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4 overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                      {lang === 'en' ? 'Create New Reminder' : 'Tạo Lịch Nhắc Mới'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {lang === 'en'
                        ? 'Stay on track with meds & daily measurements'
                        : 'Nhắc đúng giờ mỗi ngày để không bỏ lỡ liều'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="hidden md:flex w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    {formData.type === 'MEDICATION'
                      ? lang === 'en'
                        ? 'Medication Name & Dose *'
                        : 'Tên thuốc & Hàm lượng *'
                      : lang === 'en'
                      ? 'Measurement Name *'
                      : 'Tên chỉ số cần đo *'}
                  </label>
                  <input
                    type="text"
                    placeholder={
                      formData.type === 'MEDICATION'
                        ? 'Ví dụ: Amlodipine 5mg, Vitamin D3...'
                        : 'Ví dụ: Đo huyết áp buổi sáng...'
                    }
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                    required
                  />
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      {lang === 'en' ? 'Quick Time Select' : 'Chọn nhanh khung giờ'}
                    </span>
                    <input
                      type="time"
                      value={formData.time}
                      onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-extrabold text-teal-700 dark:text-teal-300 outline-none"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {QUICK_TIMES.map((qt) => {
                      const active = formData.time === qt.label;
                      return (
                        <button
                          key={qt.label}
                          type="button"
                          onClick={() => setFormData({ ...formData, time: qt.label })}
                          className={`py-2 px-1.5 rounded-xl text-center text-xs font-bold border transition-all cursor-pointer ${
                            active
                              ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-400'
                          }`}
                        >
                          <div>{qt.label}</div>
                          <div className={`text-[10px] ${active ? 'text-teal-100' : 'text-slate-400'}`}>{qt.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    {lang === 'en' ? 'Dosage / Instructions' : 'Liều lượng / Cách dùng'}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {DOSAGE_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setFormData({ ...formData, dosage: chip })}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-all ${
                          formData.dosage === chip
                            ? 'bg-teal-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        {formData.dosage === chip ? `✓ ${chip}` : `+ ${chip}`}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    placeholder="Ví dụ: 1 viên sau ăn sáng"
                    value={formData.dosage}
                    onChange={(e) => setFormData({ ...formData, dosage: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {lang === 'en' ? 'Cancel' : 'Hủy bỏ'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-md shadow-teal-600/20 disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? lang === 'en'
                      ? 'Saving...'
                      : 'Đang tạo...'
                    : lang === 'en'
                    ? 'Save Reminder'
                    : 'Lưu lịch nhắc'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
