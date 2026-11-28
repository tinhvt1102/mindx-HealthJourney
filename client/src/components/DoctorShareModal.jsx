import React, { useState, useEffect, useRef } from 'react';
import {
  Share2,
  Lock,
  Clock,
  Copy,
  Check,
  Trash2,
  X,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  Stethoscope,
  Shuffle,
  Calendar,
} from 'lucide-react';
import { doctorShareService } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const DOCTOR_NOTE_PRESETS = {
  vi: [
    'Xem huyết áp 30 ngày',
    'Đánh giá sau đổi thuốc',
    'Theo dõi đường huyết',
    'Kiểm tra nhịp tim gần đây',
  ],
  en: [
    'Review 30-day blood pressure',
    'Post-medication check',
    'Blood glucose trends',
    'Recent heart rate review',
  ],
};

export default function DoctorShareModal({ isOpen, onClose }) {
  const { lang } = useLanguage();
  const [pinDigits, setPinDigits] = useState(['', '', '', '']);
  const [durationHours, setDurationHours] = useState(24);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [createdResult, setCreatedResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const [myLinks, setMyLinks] = useState([]);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const pinInputRefs = useRef([]);

  const fetchMyLinks = async () => {
    try {
      setLoadingLinks(true);
      const res = await doctorShareService.getMyLinks();
      if (res?.data) {
        setMyLinks(res.data);
      }
    } catch (err) {
      console.error('Lỗi lấy danh sách link:', err);
    } finally {
      setLoadingLinks(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchMyLinks();
      setCreatedResult(null);
      setError('');
      setPinDigits(['', '', '', '']);
      setNotes('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const pin = pinDigits.join('');

  const handlePinBoxChange = (idx, rawVal) => {
    const clean = rawVal.replace(/\D/g, '');
    if (!clean) {
      setPinDigits((prev) => {
        const next = [...prev];
        next[idx] = '';
        return next;
      });
      return;
    }

    if (clean.length > 1) {
      const slice = clean.slice(0, 4).split('');
      setPinDigits([slice[0] || '', slice[1] || '', slice[2] || '', slice[3] || '']);
      const focusIdx = Math.min(slice.length, 3);
      pinInputRefs.current[focusIdx]?.focus();
      return;
    }

    setPinDigits((prev) => {
      const next = [...prev];
      next[idx] = clean;
      return next;
    });
    if (idx < 3) {
      pinInputRefs.current[idx + 1]?.focus();
    }
  };

  const handlePinKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !pinDigits[idx] && idx > 0) {
      pinInputRefs.current[idx - 1]?.focus();
    }
  };

  const handleRandomPin = () => {
    const digits = Array.from({ length: 4 }, () => String(Math.floor(Math.random() * 10)));
    setPinDigits(digits);
    setError('');
  };

  const handleApplyNotePreset = (preset) => {
    setNotes((prev) => {
      if (!prev.trim()) return preset;
      if (prev.toLowerCase().includes(preset.toLowerCase())) return prev;
      return `${prev.trim()} • ${preset}`;
    });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin)) {
      setError(lang === 'en' ? 'Security PIN must be exactly 4 digits.' : 'Mã PIN bảo mật phải gồm đúng 4 chữ số.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      const res = await doctorShareService.createLink({
        pin,
        durationHours,
        notes,
      });
      if (res?.data) {
        setCreatedResult({
          ...res.data,
          plainPin: pin,
        });
        fetchMyLinks();
      }
    } catch (err) {
      setError(err.response?.data?.message || (lang === 'en' ? 'Could not create doctor share link.' : 'Có lỗi xảy ra khi tạo link chia sẻ.'));
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRevoke = async (token) => {
    const msg = lang === 'en' ? 'Revoke this shared link immediately?' : 'Bạn có chắc chắn muốn thu hồi link chia sẻ này không?';
    if (!window.confirm(msg)) return;
    try {
      await doctorShareService.revokeLink(token);
      fetchMyLinks();
      if (createdResult?.token === token) {
        setCreatedResult(null);
      }
    } catch (err) {
      console.error('Lỗi thu hồi link:', err);
    }
  };

  const presets = DOCTOR_NOTE_PRESETS[lang] || DOCTOR_NOTE_PRESETS.vi;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-12 max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ─── CỘT TRÁI: QUẢN LÝ LIÊN KẾT ĐÃ TẠO & BẢO MẬT ─── */}
        <aside className="md:col-span-5 bg-teal-50/75 dark:bg-teal-950/30 border-b md:border-b-0 md:border-r border-teal-100 dark:border-teal-900/50 p-5 flex flex-col justify-between gap-4 overflow-y-auto">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs shrink-0">
                  <Stethoscope className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                    {lang === 'en' ? `Shared Links (${myLinks.length})` : `Liên kết đã tạo (${myLinks.length})`}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'en' ? 'Revoke access anytime' : 'Quản lý & thu hồi bất kỳ lúc nào'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="md:hidden w-7 h-7 rounded-full hover:bg-teal-100/80 flex items-center justify-center text-slate-500 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingLinks ? (
              <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-900/60 border border-teal-100 dark:border-slate-800 text-xs text-slate-400 text-center">
                {lang === 'en' ? 'Loading links...' : 'Đang tải liên kết...'}
              </div>
            ) : myLinks.length === 0 ? (
              <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-900/60 border border-teal-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-center leading-relaxed">
                {lang === 'en'
                  ? 'No shared links created yet. Set a 4-digit PIN on the right to generate one.'
                  : 'Chưa có liên kết chia sẻ nào. Hãy đặt mã PIN 4 số ở bên phải để tạo link.'}
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {myLinks.map((link) => {
                  const isExpired = new Date(link.expiresAt) < new Date() || !link.isActive;
                  const shareUrl = `${window.location.origin}/shared-report/${link.token}`;

                  return (
                    <div
                      key={link._id}
                      className={`p-3 rounded-2xl border text-xs transition-all flex items-center justify-between gap-2 ${
                        isExpired
                          ? 'bg-white/60 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-800 opacity-70'
                          : 'bg-white dark:bg-slate-900 border-teal-200 dark:border-teal-800 shadow-2xs'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isExpired
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                                : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {isExpired
                              ? lang === 'en'
                                ? 'Closed'
                                : 'Hết hạn'
                              : lang === 'en'
                              ? 'Active'
                              : 'Đang mở'}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            • {link.viewsCount} {lang === 'en' ? 'views' : 'lượt xem'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 truncate">
                          {lang === 'en' ? 'Expires: ' : 'Hạn: '}
                          {new Date(link.expiresAt).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}
                        </p>
                      </div>

                      {!isExpired && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopy(shareUrl)}
                            className="p-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 hover:bg-teal-100 cursor-pointer"
                            title="Copy Link"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRevoke(link.token)}
                            className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                            title={lang === 'en' ? 'Revoke' : 'Thu hồi'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-teal-100 dark:border-teal-900/60 space-y-1">
            <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              {lang === 'en' ? 'PIN Protected Access' : 'Bảo mật 2 lớp (PIN)'}
            </span>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {lang === 'en'
                ? 'Doctors must enter the exact 4-digit PIN to view your 30-day charts and history.'
                : 'Bác sĩ mở liên kết bắt buộc nhập đúng mã PIN 4 số mới xem được chỉ số 30 ngày gần nhất.'}
            </p>
          </div>
        </aside>

        {/* ─── CỘT PHẢI: KHỞI TẠO LINK MỚI ─── */}
        <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4 overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                  {lang === 'en' ? 'Share Profile with Doctor' : 'Chia sẻ Hồ sơ cho Bác sĩ'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'en'
                    ? 'Generate a temporary read-only report link with PIN'
                    : 'Cấp quyền xem nhanh chỉ số & biểu đồ tạm thời'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="hidden md:flex w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                aria-label="Đóng"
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

            {createdResult ? (
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800 space-y-3">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-sm">
                  <ShieldCheck className="w-5 h-5 shrink-0" />
                  <span>
                    {lang === 'en' ? 'Doctor report link created!' : 'Đã tạo liên kết cho Bác sĩ thành công!'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/80 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    {lang === 'en' ? 'Report URL' : 'Đường dẫn báo cáo'}
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    <a
                      href={createdResult.shareUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-mono text-teal-600 dark:text-teal-400 truncate hover:underline flex items-center gap-1"
                    >
                      {createdResult.shareUrl}
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy(createdResult.shareUrl)}
                      className="px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? (lang === 'en' ? 'Copied' : 'Đã copy') : 'Copy'}
                    </button>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-500">{lang === 'en' ? 'Security PIN:' : 'Mã PIN bảo mật:'}</span>
                    <span className="font-mono text-base font-extrabold text-rose-600 dark:text-rose-400 tracking-[0.25em]">
                      {createdResult.plainPin}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCreatedResult(null);
                    setPinDigits(['', '', '', '']);
                  }}
                  className="text-xs text-teal-700 dark:text-teal-300 font-bold hover:underline cursor-pointer"
                >
                  {lang === 'en' ? '+ Create another link' : '+ Tạo thêm liên kết khác'}
                </button>
              </div>
            ) : (
              <form id="doctor-share-form" onSubmit={handleCreate} className="space-y-4">
                {/* 4 ô PIN rời + Tạo ngẫu nhiên */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      {lang === 'en' ? '4-Digit Security PIN' : 'Đặt mã PIN 4 chữ số'}
                    </label>
                    <button
                      type="button"
                      onClick={handleRandomPin}
                      className="inline-flex items-center gap-1 text-xs font-bold text-teal-600 dark:text-teal-400 hover:text-teal-700 cursor-pointer"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>{lang === 'en' ? 'Random PIN' : 'Tạo ngẫu nhiên'}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2.5">
                    {[0, 1, 2, 3].map((idx) => (
                      <input
                        key={idx}
                        ref={(el) => {
                          pinInputRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinDigits[idx]}
                        onChange={(e) => handlePinBoxChange(idx, e.target.value)}
                        onKeyDown={(e) => handlePinKeyDown(idx, e)}
                        placeholder="•"
                        className="h-12 text-center text-xl font-extrabold rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 focus:border-teal-500 text-slate-900 dark:text-white outline-none tabular-nums transition-colors"
                      />
                    ))}
                  </div>
                </div>

                {/* Thời hạn dạng thẻ mô tả */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {lang === 'en' ? 'Validity Duration' : 'Thời hạn hiệu lực'}
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDurationHours(24)}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        durationHours === 24
                          ? 'border-teal-500 bg-teal-50/75 dark:bg-teal-950/40 ring-1 ring-teal-500/30'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-extrabold text-teal-800 dark:text-teal-200 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{lang === 'en' ? '24 Hours' : '24 Giờ (1 ngày)'}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {lang === 'en' ? 'Ideal for same-day visits' : 'Phù hợp buổi khám trong ngày'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDurationHours(168)}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        durationHours === 168
                          ? 'border-teal-500 bg-teal-50/75 dark:bg-teal-950/40 ring-1 ring-teal-500/30'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-extrabold text-teal-800 dark:text-teal-200 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{lang === 'en' ? '7 Days (1 week)' : '7 Ngày (1 tuần)'}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {lang === 'en' ? 'Follow-up after new meds' : 'Theo dõi sau điều chỉnh đơn thuốc'}
                      </div>
                    </button>
                  </div>
                </div>

                {/* Ghi chú gửi Bác sĩ + Tag gợi ý */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {lang === 'en' ? 'Note for Doctor (Optional)' : 'Ghi chú gửi Bác sĩ (Tùy chọn)'}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {presets.map((tag) => {
                      const active = notes.toLowerCase().includes(tag.toLowerCase());
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => handleApplyNotePreset(tag)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                            active
                              ? 'bg-teal-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                          }`}
                        >
                          {active ? `✓ ${tag}` : `+ ${tag}`}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    placeholder={
                      lang === 'en'
                        ? 'e.g. Please review my 30-day blood pressure trend...'
                        : 'Ví dụ: Kính nhờ Bác sĩ xem giúp biểu đồ huyết áp 30 ngày qua...'
                    }
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                  />
                </div>
              </form>
            )}
          </div>

          {!createdResult && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {lang === 'en' ? 'Close' : 'Đóng'}
              </button>
              <button
                type="submit"
                form="doctor-share-form"
                disabled={loading || pin.length !== 4}
                className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-md shadow-teal-600/20 flex items-center gap-1.5 disabled:opacity-50 transition-all cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>
                  {loading
                    ? lang === 'en'
                      ? 'Creating...'
                      : 'Đang tạo...'
                    : lang === 'en'
                    ? 'Create Secure Link'
                    : 'Tạo liên kết bảo mật'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
