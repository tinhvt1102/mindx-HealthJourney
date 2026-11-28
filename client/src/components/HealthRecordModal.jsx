import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Activity,
  Heart,
  Droplet,
  Scale,
  Thermometer,
  Wind,
  Calendar,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Clock,
} from 'lucide-react';
import { healthRecordService } from '../services/api';
import { evaluateMedicalThreshold } from '../utils/healthThresholds';

const METRIC_CONFIGS = {
  BLOOD_PRESSURE: {
    label: 'Huyết áp',
    unit: 'mmHg',
    icon: Activity,
    color: 'text-rose-600',
    bgColor: 'bg-rose-50',
    tip: 'Ngồi nghỉ yên tĩnh 5 phút, giữ tay ngang tầm tim trước khi đo để kết quả chính xác nhất.',
    healthyHint: 'Ngưỡng đẹp: < 120/80 mmHg',
    sysHint: 'Ngưỡng đẹp: < 120',
    diaHint: 'Ngưỡng đẹp: < 80',
  },
  HEART_RATE: {
    label: 'Nhịp tim',
    unit: 'bpm',
    icon: Heart,
    color: 'text-red-500',
    bgColor: 'bg-red-50',
    tip: 'Đo khi cơ thể đang nghỉ ngơi hoàn toàn, tránh dùng cà phê trước đó 30 phút.',
    healthyHint: 'Người trưởng thành nghỉ ngơi: 60 – 100 bpm',
  },
  BLOOD_SUGAR: {
    label: 'Đường huyết',
    unit: 'mg/dL',
    icon: Droplet,
    color: 'text-amber-600',
    bgColor: 'bg-amber-50',
    tip: 'Nên ghi chú rõ lúc đo là trước ăn hay sau ăn 2 tiếng để tiện theo dõi xu hướng.',
    healthyHint: 'Đói: 70 – 99 mg/dL • Sau ăn 2h: < 140 mg/dL',
  },
  WEIGHT: {
    label: 'Cân nặng',
    unit: 'kg',
    icon: Scale,
    color: 'text-teal-600',
    bgColor: 'bg-teal-50',
    tip: 'Nên cân vào một khung giờ cố định (lý tưởng nhất là buổi sáng sau khi thức dậy).',
    healthyHint: 'Tự động tính BMI theo chiều cao hồ sơ của bạn',
  },
  TEMPERATURE: {
    label: 'Thân nhiệt',
    unit: '°C',
    icon: Thermometer,
    color: 'text-orange-500',
    bgColor: 'bg-orange-50',
    tip: 'Nhiệt độ cơ thể bình thường dao động quanh mức 36.1°C – 37.2°C.',
    healthyHint: 'Ngưỡng bình thường: 36.1 – 37.2 °C',
  },
  SPO2: {
    label: 'SpO2',
    unit: '%',
    icon: Wind,
    color: 'text-sky-600',
    bgColor: 'bg-sky-50',
    tip: 'Giữ ngón tay ấm, không sơn móng và giữ yên bàn tay trong lúc máy đọc SpO2.',
    healthyHint: 'Mức khỏe mạnh: 95% – 100%',
  },
};

const CONDITION_TAGS = [
  'Sáng ngủ dậy',
  'Sau nghỉ ngơi',
  'Trước ăn',
  'Sau ăn 2h',
  'Sau vận động',
  'Hơi căng thẳng',
];

const formatRecordValueShort = (type, record) => {
  if (!record) return 'Chưa có';
  if (type === 'BLOOD_PRESSURE') {
    return `${record.systolic}/${record.diastolic}`;
  }
  const unit = METRIC_CONFIGS[type]?.unit || '';
  return `${record.value} ${unit}`.trim();
};

/**
 * Modal ghi nhật ký và chỉnh sửa chỉ số sức khỏe (Split Studio 2 Cột — Clinical Teal)
 */
export default function HealthRecordModal({
  isOpen,
  onClose,
  onSuccess,
  recordToEdit = null,
  initialType = 'BLOOD_PRESSURE',
  currentUserHeight = null,
  targetMember = null,
}) {
  const [type, setType] = useState(initialType);
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [value, setValue] = useState('');
  const [recordedAt, setRecordedAt] = useState('');
  const [selectedConditions, setSelectedConditions] = useState([]);
  const [note, setNote] = useState('');

  const [recentRecords, setRecentRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [previewBmi, setPreviewBmi] = useState(null);

  // Khởi tạo dữ liệu form và tải bản ghi gần nhất khi mở modal
  useEffect(() => {
    if (!isOpen) return;

    setErrors({});
    setSelectedConditions([]);

    if (recordToEdit) {
      setType(recordToEdit.type);
      if (recordToEdit.type === 'BLOOD_PRESSURE') {
        setSystolic(recordToEdit.systolic ?? '');
        setDiastolic(recordToEdit.diastolic ?? '');
        setValue('');
      } else {
        setValue(recordToEdit.value ?? '');
        setSystolic('');
        setDiastolic('');
      }
      const dateObj = recordToEdit.recordedAt ? new Date(recordToEdit.recordedAt) : new Date();
      const localIso = new Date(dateObj.getTime() - dateObj.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      setRecordedAt(localIso);
      setNote(recordToEdit.note || '');
    } else {
      setType(initialType || 'BLOOD_PRESSURE');
      setSystolic('');
      setDiastolic('');
      setValue('');
      const now = new Date();
      const localIso = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      setRecordedAt(localIso);
      setNote('');
    }

    let mounted = true;
    const params = { days: 30 };
    if (targetMember?._id || targetMember?.id) {
      params.targetUserId = targetMember._id || targetMember.id;
    }

    healthRecordService
      .getAll(params)
      .then((res) => {
        if (!mounted) return;
        const list = res?.data || res?.records || (Array.isArray(res) ? res : []);
        setRecentRecords(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (mounted) setRecentRecords([]);
      });

    return () => {
      mounted = false;
    };
  }, [isOpen, recordToEdit, initialType, targetMember]);

  // Tự động tính BMI xem trước khi người dùng nhập cân nặng
  useEffect(() => {
    const effectiveHeight = targetMember?.heightCm || currentUserHeight;
    if (type === 'WEIGHT' && value && effectiveHeight) {
      const w = parseFloat(value);
      const hMeters = parseFloat(effectiveHeight) / 100;
      if (w > 0 && hMeters > 0) {
        setPreviewBmi((w / (hMeters * hMeters)).toFixed(1));
      } else {
        setPreviewBmi(null);
      }
    } else {
      setPreviewBmi(null);
    }
  }, [type, value, currentUserHeight, targetMember]);

  // Bản ghi gần nhất & trung bình theo từng loại chỉ số
  const statsByMetric = useMemo(() => {
    const map = {};
    const sorted = [...recentRecords].sort(
      (a, b) => new Date(b.recordedAt || b.createdAt) - new Date(a.recordedAt || a.createdAt)
    );

    Object.keys(METRIC_CONFIGS).forEach((key) => {
      const items = sorted.filter((r) => r.type === key);
      const latest = items[0] || null;
      let avgText = null;

      if (items.length > 0) {
        if (key === 'BLOOD_PRESSURE') {
          const valid = items.filter((r) => r.systolic && r.diastolic);
          if (valid.length > 0) {
            const avgSys = Math.round(valid.reduce((s, r) => s + Number(r.systolic), 0) / valid.length);
            const avgDia = Math.round(valid.reduce((s, r) => s + Number(r.diastolic), 0) / valid.length);
            avgText = `${avgSys}/${avgDia} mmHg`;
          }
        } else {
          const valid = items.filter((r) => r.value != null);
          if (valid.length > 0) {
            const avg = valid.reduce((s, r) => s + Number(r.value), 0) / valid.length;
            const decimals = key === 'TEMPERATURE' || key === 'WEIGHT' ? 1 : 0;
            avgText = `${avg.toFixed(decimals)} ${METRIC_CONFIGS[key].unit}`;
          }
        }
      }

      map[key] = { latest, avgText, count: items.length };
    });

    return map;
  }, [recentRecords]);

  // Đánh giá ngưỡng tức thì khi người dùng đang gõ
  const liveEvaluation = useMemo(() => {
    if (type === 'BLOOD_PRESSURE') {
      const sys = parseFloat(systolic);
      const dia = parseFloat(diastolic);
      if (!systolic || !diastolic || isNaN(sys) || isNaN(dia)) return null;
      return evaluateMedicalThreshold('BLOOD_PRESSURE', { systolic: sys, diastolic: dia });
    }
    const num = parseFloat(value);
    if (!value || isNaN(num)) return null;
    return evaluateMedicalThreshold(type, { value: num });
  }, [type, systolic, diastolic, value]);

  if (!isOpen) return null;

  const toggleConditionTag = (tag) => {
    setSelectedConditions((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const validateForm = () => {
    const errs = {};

    if (type === 'BLOOD_PRESSURE') {
      const sys = parseFloat(systolic);
      const dia = parseFloat(diastolic);

      if (!systolic || isNaN(sys)) {
        errs.systolic = 'Vui lòng nhập tâm thu';
      } else if (sys < 60 || sys > 260) {
        errs.systolic = 'Tâm thu hợp lệ từ 60 - 260 mmHg';
      }

      if (!diastolic || isNaN(dia)) {
        errs.diastolic = 'Vui lòng nhập tâm trương';
      } else if (dia < 40 || dia > 160) {
        errs.diastolic = 'Tâm trương hợp lệ từ 40 - 160 mmHg';
      }

      if (!errs.systolic && !errs.diastolic && sys <= dia) {
        errs.diastolic = 'Tâm thu phải lớn hơn tâm trương';
      }
    } else {
      const numVal = parseFloat(value);
      if (!value || isNaN(numVal)) {
        errs.value = 'Vui lòng nhập giá trị chỉ số';
      } else {
        if (type === 'HEART_RATE' && (numVal < 30 || numVal > 220)) {
          errs.value = 'Nhịp tim sinh lý từ 30 đến 220 bpm';
        } else if (type === 'BLOOD_SUGAR' && (numVal < 20 || numVal > 600)) {
          errs.value = 'Đường huyết từ 20 đến 600 mg/dL';
        } else if (type === 'WEIGHT' && (numVal < 10 || numVal > 300)) {
          errs.value = 'Cân nặng hợp lệ từ 10 đến 300 kg';
        } else if (type === 'TEMPERATURE' && (numVal < 34 || numVal > 43)) {
          errs.value = 'Thân nhiệt từ 34 đến 43 °C';
        } else if (type === 'SPO2' && (numVal < 50 || numVal > 100)) {
          errs.value = 'SpO2 từ 50% đến 100%';
        }
      }
    }

    if (recordedAt && new Date(recordedAt) > new Date()) {
      errs.recordedAt = 'Thời gian đo không thể ở tương lai';
    }

    const composedNote = [...selectedConditions, note.trim()].filter(Boolean).join(' • ');
    if (composedNote.length > 500) {
      errs.note = 'Ghi chú tối đa 500 ký tự';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    setErrors({});

    try {
      const composedNote = [...selectedConditions, note.trim()].filter(Boolean).join(' • ');
      const payload = {
        type,
        recordedAt: recordedAt ? new Date(recordedAt).toISOString() : new Date().toISOString(),
        note: composedNote,
        ...(targetMember && !recordToEdit ? { targetUserId: targetMember._id || targetMember.id } : {}),
      };

      if (type === 'BLOOD_PRESSURE') {
        payload.systolic = Number(systolic);
        payload.diastolic = Number(diastolic);
      } else {
        payload.value = Number(value);
      }

      let res;
      if (recordToEdit?._id || recordToEdit?.id) {
        const id = recordToEdit._id || recordToEdit.id;
        res = await healthRecordService.update(id, payload);
      } else {
        res = await healthRecordService.create(payload);
      }

      if (res?.success) {
        if (onSuccess) onSuccess(res.data);
        onClose();
      }
    } catch (err) {
      console.error('Lỗi khi lưu chỉ số:', err);
      const apiErrors = err.response?.data?.errors;
      if (apiErrors && typeof apiErrors === 'object') {
        setErrors(apiErrors);
      } else {
        setErrors({
          global: !err.response
            ? 'Không thể kết nối tới máy chủ Backend. Vui lòng kiểm tra server đã chạy chưa hoặc tải lại trang (F5).'
            : err.response?.data?.message || 'Không thể lưu chỉ số sức khỏe. Vui lòng thử lại.',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const currentConfig = METRIC_CONFIGS[type] || METRIC_CONFIGS.BLOOD_PRESSURE;
  const MetricIcon = currentConfig.icon;
  const currentStat = statsByMetric[type] || { latest: null, avgText: null };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-12 max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ─── CỘT TRÁI: CHỌN CHỈ SỐ ĐẦY ĐỦ + MẸO ĐO CHUẨN ─── */}
        <aside className="md:col-span-4 bg-teal-50/75 dark:bg-teal-950/30 border-b md:border-b-0 md:border-r border-teal-100 dark:border-teal-900/50 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
          <div>
            <div className="flex items-center justify-between px-1 mb-3">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                Chỉ số sức khỏe
              </span>
              <button
                type="button"
                onClick={onClose}
                className="md:hidden w-7 h-7 rounded-full hover:bg-teal-100/80 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-1 gap-1.5">
              {Object.entries(METRIC_CONFIGS).map(([key, item]) => {
                const Icon = item.icon;
                const isSelected = type === key;
                const disabledSwitch = Boolean(recordToEdit && !isSelected);
                const latestRec = statsByMetric[key]?.latest;

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={disabledSwitch}
                    onClick={() => {
                      setType(key);
                      setErrors({});
                    }}
                    className={`w-full px-3 py-2.5 rounded-2xl text-left transition-all flex items-center justify-between gap-2 ${
                      disabledSwitch ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      isSelected
                        ? 'bg-white dark:bg-slate-800 border border-teal-400 dark:border-teal-500 text-teal-900 dark:text-teal-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-teal-600 text-white'
                            : 'bg-white/90 dark:bg-slate-800 ' + item.color
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-xs font-bold truncate">{item.label}</span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-400 shrink-0 tabular-nums">
                      {latestRec ? formatRecordValueShort(key, latestRec) : item.unit}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mẹo đo chuẩn theo từng chỉ số */}
          <div className="hidden md:block p-3.5 rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-teal-100 dark:border-teal-900/60 space-y-1">
            <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Gợi ý đo chuẩn
            </span>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {currentConfig.tip}
            </p>
          </div>
        </aside>

        {/* ─── CỘT PHẢI: KHU VỰC NHẬP LIỆU & PHẢN HỒI TỨC THÌ ─── */}
        <form onSubmit={handleSubmit} className="md:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4 overflow-y-auto">
          <div className="space-y-4">
            {/* Top Bar */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`w-8 h-8 rounded-xl ${currentConfig.bgColor} ${currentConfig.color} inline-flex items-center justify-center md:hidden`}>
                    <MetricIcon className="w-4 h-4" />
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                    {recordToEdit ? `Chỉnh sửa ${currentConfig.label}` : currentConfig.label}
                  </h3>
                  {liveEvaluation && (
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${liveEvaluation.bgClass}`}>
                      {liveEvaluation.label}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {targetMember
                    ? `Đang ghi hộ cho: ${targetMember.fullName || targetMember.name}`
                    : currentStat.avgText
                    ? `Trung bình gần đây: ${currentStat.avgText} (${currentStat.count} lần đo)`
                    : 'Nhập số đo để kiểm tra ngưỡng đánh giá ngay'}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="hidden md:flex w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 items-center justify-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer shrink-0"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Global Error Banner */}
            {errors.global && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errors.global}</span>
              </div>
            )}

            {/* Big Split Bento Numeric Inputs */}
            {type === 'BLOOD_PRESSURE' ? (
              <div className="grid grid-cols-2 gap-3">
                <div
                  className={`p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border transition-all focus-within:bg-white dark:focus-within:bg-slate-800 ${
                    errors.systolic
                      ? 'border-rose-400'
                      : 'border-slate-200 dark:border-slate-700 focus-within:border-teal-500'
                  }`}
                >
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                    Tâm thu (mmHg) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={systolic}
                    onChange={(e) => setSystolic(e.target.value)}
                    placeholder="120"
                    className="w-full bg-transparent text-3xl font-extrabold text-slate-900 dark:text-white mt-1 outline-none tabular-nums placeholder:text-slate-300 dark:placeholder:text-slate-600"
                  />
                  {errors.systolic ? (
                    <p className="text-[11px] text-rose-600 mt-1">{errors.systolic}</p>
                  ) : (
                    <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400">
                      {currentConfig.sysHint}
                    </span>
                  )}
                </div>

                <div
                  className={`p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border transition-all focus-within:bg-white dark:focus-within:bg-slate-800 ${
                    errors.diastolic
                      ? 'border-rose-400'
                      : 'border-slate-200 dark:border-slate-700 focus-within:border-teal-500'
                  }`}
                >
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                    Tâm trương (mmHg) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={diastolic}
                    onChange={(e) => setDiastolic(e.target.value)}
                    placeholder="80"
                    className="w-full bg-transparent text-3xl font-extrabold text-slate-900 dark:text-white mt-1 outline-none tabular-nums placeholder:text-slate-300 dark:placeholder:text-slate-600"
                  />
                  {errors.diastolic ? (
                    <p className="text-[11px] text-rose-600 mt-1">{errors.diastolic}</p>
                  ) : (
                    <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400">
                      {currentConfig.diaHint}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div
                className={`p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border transition-all focus-within:bg-white dark:focus-within:bg-slate-800 ${
                  errors.value
                    ? 'border-rose-400'
                    : 'border-slate-200 dark:border-slate-700 focus-within:border-teal-500'
                }`}
              >
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Giá trị đo ({currentConfig.unit}) <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300">
                    {currentConfig.unit}
                  </span>
                </div>
                <input
                  type="number"
                  step={type === 'TEMPERATURE' || type === 'WEIGHT' ? '0.1' : '1'}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={
                    type === 'HEART_RATE'
                      ? '72'
                      : type === 'BLOOD_SUGAR'
                      ? '95'
                      : type === 'WEIGHT'
                      ? '65.0'
                      : type === 'TEMPERATURE'
                      ? '36.6'
                      : '98'
                  }
                  className="w-full bg-transparent text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white mt-1 outline-none tabular-nums placeholder:text-slate-300 dark:placeholder:text-slate-600"
                />
                {errors.value ? (
                  <p className="text-[11px] text-rose-600 mt-1">{errors.value}</p>
                ) : (
                  <p className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 mt-1">
                    {currentConfig.healthyHint}
                  </p>
                )}

                {previewBmi && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-teal-50/85 dark:bg-teal-950/40 border border-teal-200/80 dark:border-teal-800 flex items-center justify-between text-xs text-teal-900 dark:text-teal-100">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                      Chỉ số BMI ước tính:
                    </span>
                    <span className="font-extrabold text-teal-800 dark:text-teal-200">{previewBmi} kg/m²</span>
                  </div>
                )}
              </div>
            )}

            {/* Trạng thái cơ thể lúc đo */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Trạng thái cơ thể lúc đo
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CONDITION_TAGS.map((tag) => {
                  const active = selectedConditions.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleConditionTag(tag)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                        active
                          ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-transparent hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {active ? `✓ ${tag}` : `+ ${tag}`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Thời gian đo + Ghi chú ngắn */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Thời gian đo</span>
                </label>
                <div className="relative">
                  <input
                    type="datetime-local"
                    value={recordedAt}
                    onChange={(e) => setRecordedAt(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 ${
                      errors.recordedAt
                        ? 'border-rose-400 focus:ring-rose-200'
                        : 'border-slate-200 dark:border-slate-700 focus:border-teal-500 focus:ring-teal-500/20'
                    }`}
                  />
                </div>
                {errors.recordedAt && (
                  <p className="text-[11px] text-rose-600 mt-1">{errors.recordedAt}</p>
                )}
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <span>Ghi chú thêm</span>
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Thêm ghi chú chi tiết (nếu cần)..."
                  maxLength={500}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
                {errors.note && <p className="text-[11px] text-rose-600 mt-1">{errors.note}</p>}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] text-slate-400 hidden sm:inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              Lưu tức thì vào biểu đồ sức khỏe
            </span>
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-md shadow-teal-600/20 flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang lưu...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{recordToEdit ? 'Cập nhật chỉ số' : 'Lưu chỉ số'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
