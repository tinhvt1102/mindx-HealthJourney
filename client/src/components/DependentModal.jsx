import React, { useState, useMemo } from 'react';
import { X, UserPlus, Loader2, AlertCircle, HeartHandshake } from 'lucide-react';
import { familyService } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const RELATIONSHIP_OPTIONS = [
  'Bà nội',
  'Ông nội',
  'Bà ngoại',
  'Ông ngoại',
  'Mẹ',
  'Bố',
  'Con nhỏ',
  'Người thân khác',
];

/**
 * Modal thêm Hồ sơ Phụ thuộc (Split Studio 2 Cột — Clinical Teal)
 */
export default function DependentModal({ isOpen, onClose, familyId, familyName, onSuccess }) {
  const { lang } = useLanguage();
  const [fullName, setFullName] = useState('');
  const [relationship, setRelationship] = useState('Bà nội');
  const [gender, setGender] = useState('FEMALE');
  const [birthDate, setBirthDate] = useState('');
  const [heightCm, setHeightCm] = useState('160');
  const [weightKg, setWeightKg] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const previewBmi = useMemo(() => {
    const w = parseFloat(weightKg);
    const h = parseFloat(heightCm) / 100;
    if (w > 0 && h > 0) return (w / (h * h)).toFixed(1);
    return null;
  }, [heightCm, weightKg]);

  if (!isOpen) return null;

  const resetForm = () => {
    setFullName('');
    setRelationship('Bà nội');
    setGender('FEMALE');
    setBirthDate('');
    setHeightCm('160');
    setWeightKg('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || fullName.trim().length < 2) {
      setError(
        lang === 'en'
          ? 'Please enter full name (at least 2 characters).'
          : 'Vui lòng nhập họ tên người thân (ít nhất 2 ký tự).'
      );
      return;
    }

    try {
      setLoading(true);
      setError('');
      const payload = {
        fullName: fullName.trim(),
        relationship,
        gender,
        birthDate: birthDate || undefined,
        heightCm: heightCm ? Number(heightCm) : 165,
        weightKg: weightKg ? Number(weightKg) : undefined,
      };

      const res = await familyService.createDependent(familyId, payload);
      if (res?.success) {
        resetForm();
        if (onSuccess) onSuccess(res.dependent);
        onClose();
      }
    } catch (err) {
      console.error('Lỗi tạo hồ sơ phụ thuộc:', err);
      setError(
        err.response?.data?.message ||
          (lang === 'en' ? 'Could not create dependent profile.' : 'Không thể tạo hồ sơ phụ thuộc. Vui lòng thử lại.')
      );
    } finally {
      setLoading(false);
    }
  };

  const displayPreviewName = fullName.trim() || (lang === 'en' ? 'Dependent Profile' : 'Hồ sơ người thân');
  const genderLabel = gender === 'FEMALE' ? (lang === 'en' ? 'Female' : 'Nữ') : gender === 'MALE' ? (lang === 'en' ? 'Male' : 'Nam') : lang === 'en' ? 'Other' : 'Khác';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-12 max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ─── CỘT TRÁI: THẺ XEM TRƯỚC HỒ SƠ ─── */}
        <aside className="md:col-span-4 bg-teal-50/75 dark:bg-teal-950/30 border-b md:border-b-0 md:border-r border-teal-100 dark:border-teal-900/50 p-5 flex flex-col justify-between gap-4">
          <div className="flex md:flex-col items-center md:text-center gap-3 pt-1">
            <div className="w-16 h-16 rounded-2xl bg-teal-600 text-white text-2xl font-extrabold flex items-center justify-center shadow-sm shrink-0">
              {displayPreviewName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate max-w-[180px]">
                {displayPreviewName}
              </div>
              <div className="mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-[11px] font-bold text-teal-700 dark:text-teal-300">
                {relationship} • {genderLabel}
              </div>
            </div>
          </div>

          <div className="hidden md:block p-3.5 rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-teal-100 dark:border-teal-900/60 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            <span className="font-bold text-teal-700 dark:text-teal-300 flex items-center gap-1.5">
              <HeartHandshake className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Caregiver Managed' : 'Hồ sơ quản lý hộ'}
            </span>
            <p>
              {lang === 'en'
                ? 'For grandparents or children without their own smartphone/account. You can log vitals and customize their avatar later.'
                : 'Dành cho ông bà hoặc trẻ nhỏ chưa dùng tài khoản riêng. Bạn có thể ghi hộ chỉ số và đổi ảnh đại diện bất kỳ lúc nào.'}
            </p>
          </div>
        </aside>

        {/* ─── CỘT PHẢI: FORM NHẬP THÔNG TIN ─── */}
        <form onSubmit={handleSubmit} className="md:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4 overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                  {lang === 'en' ? 'Add Dependent Profile' : 'Thêm Hồ sơ Phụ thuộc'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'en' ? `Family: ${familyName || 'Family Group'}` : `Nhóm: ${familyName || 'Gia đình'}`}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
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

            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                {lang === 'en' ? 'Full Name *' : 'Họ và tên *'}
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={lang === 'en' ? 'e.g. Grandma Nguyen Thi Hoa' : 'Ví dụ: Bà Nguyễn Thị Hoa'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                {lang === 'en' ? 'Relationship' : 'Mối quan hệ'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {RELATIONSHIP_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setRelationship(opt)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      relationship === opt
                        ? 'bg-teal-600 text-white shadow-2xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="sm:col-span-1">
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  {lang === 'en' ? 'Gender' : 'Giới tính'}
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-teal-500"
                >
                  <option value="FEMALE">{lang === 'en' ? 'Female' : 'Nữ'}</option>
                  <option value="MALE">{lang === 'en' ? 'Male' : 'Nam'}</option>
                  <option value="OTHER">{lang === 'en' ? 'Other' : 'Khác'}</option>
                </select>
              </div>

              <div className="sm:col-span-1">
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  {lang === 'en' ? 'Birth Date' : 'Ngày sinh'}
                </label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  max={new Date().toISOString().split('T')[0]}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  {lang === 'en' ? 'Height (cm)' : 'Cao (cm)'}
                </label>
                <input
                  type="number"
                  min="50"
                  max="250"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="160"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  {lang === 'en' ? 'Weight (kg)' : 'Nặng (kg)'}
                </label>
                <input
                  type="number"
                  min="10"
                  max="300"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="55"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:border-teal-500"
                />
              </div>
            </div>

            {previewBmi && (
              <div className="px-3 py-2 rounded-xl bg-teal-50/75 dark:bg-teal-950/35 border border-teal-200/80 dark:border-teal-800 text-xs flex items-center justify-between text-teal-800 dark:text-teal-200">
                <span>{lang === 'en' ? 'Estimated BMI:' : 'Chỉ số BMI ước tính:'}</span>
                <strong className="tabular-nums">{previewBmi} kg/m²</strong>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {lang === 'en' ? 'Cancel' : 'Hủy'}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-md shadow-teal-600/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{lang === 'en' ? 'Saving...' : 'Đang lưu...'}</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>{lang === 'en' ? 'Create Profile' : 'Tạo hồ sơ người thân'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
