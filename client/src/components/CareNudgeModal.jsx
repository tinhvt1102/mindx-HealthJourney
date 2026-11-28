import React, { useState, useEffect } from 'react';
import {
  X,
  BellRing,
  Activity,
  Pill,
  HeartHandshake,
  Send,
  Loader2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { familyService } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const NUDGE_PRESETS = [
  {
    id: 'MEASUREMENT',
    labelVi: 'Nhắc đo chỉ số',
    labelEn: 'Log Health Metrics',
    icon: Activity,
    defaultVi: 'Hôm nay đừng quên nghỉ ngơi 5 phút rồi đo chỉ số sức khỏe và ghi lên HealthJourney nhé!',
    defaultEn: "Don't forget to rest 5 minutes and log today's health vitals on HealthJourney!",
    chipsVi: ['Nhớ đo huyết áp nhé', 'Kiểm tra đường huyết hôm nay nhé'],
    chipsEn: ['Remember to check blood pressure', 'Check blood sugar today'],
  },
  {
    id: 'MEDICATION',
    labelVi: 'Nhắc uống thuốc',
    labelEn: 'Medication Reminder',
    icon: Pill,
    defaultVi: 'Đến giờ uống thuốc rồi nhé! Nhớ uống đúng liều và uống đủ nước nha.',
    defaultEn: 'Time for your medication! Take the right dose with plenty of water.',
    chipsVi: ['Uống thuốc sau ăn nhé', 'Đừng quên liều buổi tối nha'],
    chipsEn: ['Take medicine after meal', "Don't miss tonight's dose"],
  },
  {
    id: 'CUSTOM',
    labelVi: 'Lời nhắn quan tâm',
    labelEn: 'Warm Care Note',
    icon: HeartHandshake,
    defaultVi: 'Chúc một ngày nhiều năng lượng! Nhớ uống đủ nước và đi bộ nhẹ nhàng nhé.',
    defaultEn: 'Wishing you an energetic day! Stay hydrated and take a light walk.',
    chipsVi: ['Uống đủ 2L nước hôm nay nhé', 'Ngủ sớm giữ sức khỏe nha'],
    chipsEn: ['Drink 2L water today', 'Get some early rest'],
  },
];

/**
 * Modal gửi lời nhắc yêu thương (Split Studio 2 Cột — Clinical Teal)
 */
export default function CareNudgeModal({ isOpen, onClose, familyId, targetMember, onSuccess }) {
  const { lang } = useLanguage();
  const [category, setCategory] = useState('MEASUREMENT');
  const [message, setMessage] = useState(NUDGE_PRESETS[0].defaultVi);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setCategory('MEASUREMENT');
      setMessage(lang === 'en' ? NUDGE_PRESETS[0].defaultEn : NUDGE_PRESETS[0].defaultVi);
      setError('');
    }
  }, [isOpen, targetMember, lang]);

  if (!isOpen || !targetMember) return null;

  const targetUser = targetMember.userId || targetMember;
  const targetId = targetUser._id || targetUser.id;
  const targetName =
    targetMember.nickname ||
    targetUser.fullName ||
    targetUser.name ||
    targetUser.email ||
    (lang === 'en' ? 'Family Member' : 'Người thân');
  const avatarUrl = targetUser.avatar || targetUser.avatarUrl;
  const activePreset = NUDGE_PRESETS.find((p) => p.id === category) || NUDGE_PRESETS[0];
  const quickChips = lang === 'en' ? activePreset.chipsEn : activePreset.chipsVi;

  const handleSelectCategory = (preset) => {
    setCategory(preset.id);
    setMessage(lang === 'en' ? preset.defaultEn : preset.defaultVi);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError('');
      const res = await familyService.nudgeMember(familyId, targetId, {
        category,
        message: message.trim(),
      });
      if (res?.success) {
        if (onSuccess) onSuccess(res.message || `Đã gửi lời nhắc tới ${targetName}`);
        onClose();
      }
    } catch (err) {
      console.error('Lỗi gửi lời nhắc:', err);
      setError(
        err.response?.data?.message ||
          (lang === 'en' ? 'Could not send reminder. Please try again.' : 'Không thể gửi lời nhắc. Vui lòng thử lại.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ─── CỘT TRÁI: THÔNG TIN NGƯỜI NHẬN & CHỦ ĐỀ ─── */}
        <aside className="md:col-span-5 bg-teal-50/75 dark:bg-teal-950/30 border-b md:border-b-0 md:border-r border-teal-100 dark:border-teal-900/50 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-teal-200/80 dark:border-teal-800 flex-1">
                <div className="w-10 h-10 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center overflow-hidden shrink-0">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={targetName} className="w-full h-full object-cover" />
                  ) : (
                    targetName.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    {targetName}
                  </div>
                  <div className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 truncate">
                    {lang === 'en' ? 'Family Member' : 'Người thân trong nhóm'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="md:hidden w-7 h-7 rounded-full hover:bg-teal-100/80 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-teal-800 dark:text-teal-300 block px-1">
                {lang === 'en' ? 'Reminder Topic' : 'Chủ đề nhắc nhở'}
              </span>
              {NUDGE_PRESETS.map((preset) => {
                const Icon = preset.icon;
                const active = category === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectCategory(preset)}
                    className={`w-full px-3 py-2.5 rounded-2xl text-left text-xs font-bold flex items-center gap-2.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-800 border border-teal-400 text-teal-800 dark:text-teal-200 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-600' : 'text-slate-400'}`} />
                    <span>{lang === 'en' ? preset.labelEn : preset.labelVi}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="hidden md:block p-3 rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-teal-100 dark:border-teal-900/60 text-[11px] text-slate-600 dark:text-slate-300">
            <span className="font-bold text-teal-700 dark:text-teal-300 flex items-center gap-1 mb-0.5">
              <BellRing className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Instant Notification' : 'Thông báo tức thì'}
            </span>
            {lang === 'en'
              ? 'Your family member will receive this caring reminder directly in their notification bell.'
              : 'Lời nhắc sẽ xuất hiện ngay tại chuông thông báo trên HealthJourney của người thân.'}
          </div>
        </aside>

        {/* ─── CỘT PHẢI: SOẠN LỜI NHẮN ─── */}
        <form onSubmit={handleSubmit} className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                  {lang === 'en' ? 'Send Caring Reminder' : 'Gửi Lời Nhắc Yêu Thương'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'en' ? `Personalize a message for ${targetName}` : `Nhắn gửi nhẹ nhàng tới ${targetName}`}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="hidden md:flex w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-2">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                {lang === 'en' ? 'Quick Warm Chips' : 'Chọn nhanh lời nhắn ấm áp'}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {quickChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setMessage(chip)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      message === chip
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {lang === 'en' ? 'Message Content' : 'Nội dung lời nhắn'}
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">{message.length}/300</span>
              </div>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={300}
                placeholder={lang === 'en' ? 'Write a caring message...' : 'Nhập lời nhắn quan tâm tới người thân...'}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 resize-none"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {lang === 'en' ? 'Cancel' : 'Hủy bỏ'}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-md shadow-teal-600/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{lang === 'en' ? 'Sending...' : 'Đang gửi...'}</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Send Reminder' : 'Gửi lời nhắc ngay'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
