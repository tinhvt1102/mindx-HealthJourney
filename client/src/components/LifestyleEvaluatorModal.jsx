import React, { useState } from 'react';
import {
  Sparkles,
  X,
  Utensils,
  Moon,
  Dumbbell,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  ShieldAlert,
  Check,
} from 'lucide-react';
import { aiService, habitService } from '../services/api';

const HABIT_GROUPS = [
  {
    key: 'dietHabit',
    label: 'Thói quen Ăn uống',
    icon: Utensils,
    placeholder: 'VD: Hay bỏ bữa sáng, thích uống trà sữa chiều, ăn khuya sau 22h, uống ít nước...',
    quickTags: [
      'Hay bỏ bữa sáng',
      'Thích trà sữa / đồ ngọt',
      'Ăn khuya sau 22h',
      'Uống dưới 1L nước/ngày',
      'Hay ăn đồ chiên rán',
      'Ăn đủ rau xanh & 2L nước',
    ],
  },
  {
    key: 'lifestyleHabit',
    label: 'Sinh hoạt & Giấc ngủ',
    icon: Moon,
    placeholder: 'VD: Ngủ muộn sau 1h sáng, dùng điện thoại trước khi ngủ, hay căng thẳng...',
    quickTags: [
      'Ngủ muộn sau 24h',
      'Ngủ dưới 6 tiếng',
      'Dùng điện thoại trước khi ngủ',
      'Hay căng thẳng / áp lực',
      'Ngủ sớm trước 23h',
    ],
  },
  {
    key: 'workoutHabit',
    label: 'Luyện tập & Vận động',
    icon: Dumbbell,
    placeholder: 'VD: Ngồi làm việc 9 tiếng, hầu như không tập thể dục, hay mỏi cổ vai gáy...',
    quickTags: [
      'Ngồi làm việc 9 tiếng',
      'Hầu như không tập thể dục',
      'Hay mỏi cổ vai gáy',
      'Đi bộ 30 phút/ngày',
      'Chạy bộ / Gym 3 buổi/tuần',
    ],
  },
];

const STATUS_STYLES = {
  GOOD: {
    label: 'Khá ổn & Tích cực',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    scoreClass: 'text-emerald-600 dark:text-emerald-400',
  },
  WARNING: {
    label: 'Cần điều chỉnh nhẹ',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    scoreClass: 'text-amber-600 dark:text-amber-400',
  },
  NEEDS_IMPROVEMENT: {
    label: 'Chưa ổn — Cần cải thiện',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    scoreClass: 'text-rose-600 dark:text-rose-400',
  },
};

const CATEGORY_LABEL = {
  diet: 'Ăn uống',
  workout: 'Tập luyện',
  lifestyle: 'Sinh hoạt',
};

/**
 * Modal AI Đánh giá Thói quen Ăn uống, Sinh hoạt & Luyện tập (Không cần đo chỉ số y tế)
 */
export default function LifestyleEvaluatorModal({
  isOpen,
  onClose,
  weekStart,
  existingItems = [],
  onAppliedToBoard,
}) {
  const [inputs, setInputs] = useState({
    dietHabit: '',
    lifestyleHabit: '',
    workoutHabit: '',
  });
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [selectedSolutionIndexes, setSelectedSolutionIndexes] = useState([]);

  if (!isOpen) return null;

  const handleToggleTag = (fieldKey, tag) => {
    setInputs((prev) => {
      const current = prev[fieldKey];
      if (current.toLowerCase().includes(tag.toLowerCase())) {
        const cleaned = current
          .split(',')
          .map((s) => s.trim())
          .filter((s) => s && s.toLowerCase() !== tag.toLowerCase())
          .join(', ');
        return { ...prev, [fieldKey]: cleaned };
      }
      const next = current.trim() ? `${current.trim()}, ${tag}` : tag;
      return { ...prev, [fieldKey]: next };
    });
  };

  const handleEvaluate = async (e) => {
    e.preventDefault();
    setError('');
    if (!inputs.dietHabit.trim() && !inputs.lifestyleHabit.trim() && !inputs.workoutHabit.trim()) {
      setError('Hãy chọn nhanh hoặc nhập ít nhất 1 thói quen để AI phân tích.');
      return;
    }

    try {
      setLoading(true);
      const res = await aiService.evaluateHabits(inputs);
      if (res?.success && res?.data) {
        setResult(res.data);
        setSelectedSolutionIndexes((res.data.solutions || []).map((_, idx) => idx));
      } else {
        setError(res?.message || 'Không thể đánh giá thói quen lúc này.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể kết nối máy chủ để đánh giá thói quen.');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelectSolution = (idx) => {
    setSelectedSolutionIndexes((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const handleApplyToBoard = async () => {
    if (!result?.solutions?.length || selectedSolutionIndexes.length === 0) return;

    try {
      setApplying(true);
      const chosen = result.solutions.filter((_, idx) => selectedSolutionIndexes.includes(idx));
      const existingTitleSet = new Set(existingItems.map((i) => i.title.toLowerCase().trim()));

      const newHabitItems = chosen
        .filter((s) => s.title && !existingTitleSet.has(s.title.toLowerCase().trim()))
        .map((s, idx) => ({
          id: `eval_${s.category}_${Date.now()}_${idx}`,
          category: s.category || 'lifestyle',
          title: s.title,
          detail: s.detail || '',
          targetDays: Array.isArray(s.targetDays) ? s.targetDays : [],
          order: existingItems.length + idx,
        }));

      const mergedItems = [...existingItems, ...newHabitItems];
      const targetWeekStart = weekStart || new Date().toISOString().split('T')[0];

      const res = await habitService.savePlan({
        weekStart: targetWeekStart,
        items: mergedItems,
      });

      if (res?.success) {
        if (onAppliedToBoard) onAppliedToBoard(newHabitItems.length);
        onClose();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể thêm giải pháp vào Bảng tuần.');
    } finally {
      setApplying(false);
    }
  };

  const statusMeta = result ? STATUS_STYLES[result.overallStatus] || STATUS_STYLES.WARNING : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  AI Đánh giá Lối sống & Thói quen
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200/70">
                  Không cần đo chỉ số
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Nhập thói quen ăn uống, sinh hoạt, tập luyện để AI kiểm tra & đề xuất giải pháp cải thiện
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!result ? (
            <form id="lifestyle-eval-form" onSubmit={handleEvaluate} className="space-y-5">
              {HABIT_GROUPS.map((grp) => {
                const Icon = grp.icon;
                const currentVal = inputs[grp.key];
                return (
                  <div
                    key={grp.key}
                    className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2.5"
                  >
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                      <Icon className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                      <span>{grp.label}</span>
                    </label>

                    <div className="flex flex-wrap gap-1.5">
                      {grp.quickTags.map((tag) => {
                        const selected = currentVal.toLowerCase().includes(tag.toLowerCase());
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleToggleTag(grp.key, tag)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                              selected
                                ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-400'
                            }`}
                          >
                            {selected ? `✓ ${tag}` : `+ ${tag}`}
                          </button>
                        );
                      })}
                    </div>

                    <textarea
                      rows={2}
                      value={currentVal}
                      onChange={(e) => setInputs((prev) => ({ ...prev, [grp.key]: e.target.value }))}
                      placeholder={grp.placeholder}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                    />
                  </div>
                );
              })}
            </form>
          ) : (
            /* ─── KẾT QUẢ PHÂN TÍCH AI ─── */
            <div className="space-y-5">
              {/* Tổng quan & Điểm */}
              <div className="p-4 rounded-2xl border border-teal-200/80 dark:border-teal-900/60 bg-gradient-to-r from-teal-50/80 to-emerald-50/40 dark:from-slate-800 dark:to-teal-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusMeta.badgeClass}`}>
                    {result.overallStatus === 'GOOD' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    )}
                    <span>{statusMeta.label}</span>
                  </span>
                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
                    {result.summary}
                  </p>
                </div>

                <div className="shrink-0 bg-white dark:bg-slate-900 px-4 py-2.5 rounded-2xl border border-teal-100 dark:border-slate-700 text-center">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Điểm lối sống</span>
                  <span className={`text-2xl font-black ${statusMeta.scoreClass}`}>
                    {result.lifestyleScore}
                    <span className="text-xs font-semibold text-slate-400">/100</span>
                  </span>
                </div>
              </div>

              {/* Những điểm chưa ổn */}
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Vấn đề cần lưu ý ({result.issues?.length || 0})
                </h4>
                {!result.issues || result.issues.length === 0 ? (
                  <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Chưa phát hiện thói quen có hại đáng kể nào! Hãy tiếp tục phát huy nhé.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {result.issues.map((issue, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 flex items-start gap-2.5"
                      >
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">{issue.title}</p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                            {issue.reason}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Giải pháp cải thiện & Tick chọn đưa vào Bảng tuần */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Giải pháp cải thiện đề xuất ({result.solutions?.length || 0})
                  </h4>
                  <span className="text-[11px] text-teal-600 dark:text-teal-400 font-semibold">
                    Chọn mục để thêm vào Bảng tuần
                  </span>
                </div>

                <div className="space-y-2">
                  {(result.solutions || []).map((sol, idx) => {
                    const checked = selectedSolutionIndexes.includes(idx);
                    return (
                      <div
                        key={idx}
                        onClick={() => toggleSelectSolution(idx)}
                        className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3 ${
                          checked
                            ? 'bg-teal-50/60 dark:bg-teal-950/30 border-teal-300 dark:border-teal-800'
                            : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 opacity-75'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 border transition-colors ${
                            checked
                              ? 'bg-teal-600 border-teal-600 text-white'
                              : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {sol.title}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800">
                              {CATEGORY_LABEL[sol.category] || 'Sinh hoạt'}
                            </span>
                          </div>
                          {sol.detail && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                              {sol.detail}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Disclaimer */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span>{result.disclaimer}</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900">
          {!result ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                form="lifestyle-eval-form"
                disabled={loading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm shadow-teal-600/20 disabled:opacity-60 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{loading ? 'AI đang phân tích...' : 'Phân tích & Đánh giá ngay'}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setResult(null)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Nhập lại thói quen</span>
              </button>
              <button
                type="button"
                disabled={applying || selectedSolutionIndexes.length === 0}
                onClick={handleApplyToBoard}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm shadow-teal-600/20 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {applying
                    ? 'Đang thêm...'
                    : `Thêm ${selectedSolutionIndexes.length} giải pháp vào Bảng tuần`}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
