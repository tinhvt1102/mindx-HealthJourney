import React, { useState, useRef } from 'react';
import {
  X,
  Camera,
  Loader2,
  CheckCircle2,
  AlertCircle,
  User,
  Mail,
  Ruler,
  FileText,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import { authService } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

export default function ProfileModal({ user, onClose, onUserUpdated }) {
  const { lang } = useLanguage();
  const [formData, setFormData] = useState({
    name: user?.name || user?.fullName || '',
    bio: user?.bio || '',
    heightCm: user?.heightCm || '',
    gender: user?.gender ? user.gender.toLowerCase() : 'other',
  });

  const [avatarPreview, setAvatarPreview] = useState(user?.avatar || user?.avatarUrl || '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const fileInputRef = useRef(null);

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setMessage({
        type: 'error',
        text: lang === 'en' ? 'Maximum image size is 5MB.' : 'Kích thước ảnh tối đa là 5MB.',
      });
      return;
    }

    const localUrl = URL.createObjectURL(file);
    setAvatarPreview(localUrl);

    try {
      setUploadingAvatar(true);
      setMessage({ type: '', text: '' });

      const res = await authService.uploadAvatar(file);
      if (res.success) {
        setAvatarPreview(res.avatarUrl);
        setMessage({
          type: 'success',
          text: lang === 'en' ? 'Avatar updated successfully!' : 'Cập nhật ảnh đại diện thành công!',
        });
        if (onUserUpdated && res.user) {
          onUserUpdated(res.user);
        }
      }
    } catch (err) {
      const errMsg =
        err.response?.data?.message ||
        (lang === 'en' ? 'Could not update avatar.' : 'Lỗi khi cập nhật ảnh đại diện.');
      setMessage({ type: 'error', text: errMsg });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      setMessage({ type: '', text: '' });

      const res = await authService.updateProfile({
        name: formData.name,
        fullName: formData.name,
        bio: formData.bio,
        heightCm: formData.heightCm ? Number(formData.heightCm) : undefined,
        gender: formData.gender,
      });

      if (res.success) {
        setMessage({
          type: 'success',
          text: lang === 'en' ? 'Profile updated!' : 'Cập nhật hồ sơ thành công!',
        });
        if (onUserUpdated && res.user) {
          onUserUpdated(res.user);
        }
        setTimeout(() => {
          onClose();
        }, 1000);
      }
    } catch (err) {
      const errMsg =
        err.response?.data?.message ||
        (lang === 'en' ? 'Failed to update profile.' : 'Lỗi cập nhật hồ sơ cá nhân.');
      setMessage({ type: 'error', text: errMsg });
    } finally {
      setSavingProfile(false);
    }
  };

  const displayName = formData.name || user?.email || 'U';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-12 max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ─── CỘT TRÁI: AVATAR ĐẠI DIỆN & TRẠNG THÁI TÀI KHOẢN ─── */}
        <aside className="md:col-span-4 bg-teal-50/75 dark:bg-teal-950/30 border-b md:border-b-0 md:border-r border-teal-100 dark:border-teal-900/50 p-5 flex flex-col items-center justify-center gap-3.5 text-center">
          <div className="relative group">
            <div className="w-24 h-24 rounded-3xl bg-teal-600 text-white border-4 border-white dark:border-slate-800 shadow-md overflow-hidden flex items-center justify-center font-extrabold text-3xl">
              {avatarPreview ? (
                <img src={avatarPreview} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                displayName.charAt(0).toUpperCase()
              )}
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              className="absolute inset-0 bg-slate-900/50 text-white rounded-3xl flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer disabled:cursor-not-allowed"
              title={lang === 'en' ? 'Change avatar' : 'Thay đổi ảnh đại diện'}
            >
              {uploadingAvatar ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <Camera className="w-5 h-5 mb-0.5" />
                  <span className="text-[10px] font-bold">{lang === 'en' ? 'Change' : 'Đổi ảnh'}</span>
                </>
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              className="hidden"
            />
          </div>

          <div className="min-w-0 w-full">
            <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{displayName}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{user?.email}</div>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingAvatar}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 hover:bg-teal-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            {uploadingAvatar ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{lang === 'en' ? 'Uploading...' : 'Đang tải...'}</span>
              </>
            ) : (
              <>
                <UploadCloud className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'Change Avatar' : 'Đổi ảnh đại diện'}</span>
              </>
            )}
          </button>

          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <ShieldCheck className="w-3 h-3" />
            {lang === 'en' ? 'Verified Account' : 'Đã xác thực OTP'}
          </span>
        </aside>

        {/* ─── CỘT PHẢI: THÔNG TIN CÁ NHÂN ─── */}
        <form onSubmit={handleSubmit} className="md:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4 overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                  {lang === 'en' ? 'Update Personal Profile' : 'Cập nhật Hồ sơ Cá nhân'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'en'
                    ? 'Helps AI personalize your BMI and health suggestions'
                    : 'Thông tin giúp AI cá nhân hóa chỉ số BMI và gợi ý sức khỏe'}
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

            {message.text && (
              <div
                className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                  message.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                    : 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                }`}
              >
                {message.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{message.text}</span>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                {lang === 'en' ? 'Full Name' : 'Họ và tên'}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder={lang === 'en' ? 'e.g. Minh Quan' : 'VD: Đoàn Minh Quân'}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Ruler className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Height (cm)' : 'Chiều cao (cm)'}</span>
                </label>
                <input
                  type="number"
                  min="50"
                  max="250"
                  value={formData.heightCm}
                  onChange={(e) => setFormData({ ...formData, heightCm: e.target.value })}
                  placeholder="170"
                  className="w-full bg-transparent text-xl font-extrabold text-slate-900 dark:text-white mt-1 outline-none tabular-nums"
                />
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  {lang === 'en' ? 'Gender' : 'Giới tính'}
                </label>
                <select
                  value={formData.gender}
                  onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                  className="w-full bg-transparent text-sm font-bold text-slate-900 dark:text-white mt-2 outline-none cursor-pointer"
                >
                  <option value="male">{lang === 'en' ? 'Male' : 'Nam'}</option>
                  <option value="female">{lang === 'en' ? 'Female' : 'Nữ'}</option>
                  <option value="other">{lang === 'en' ? 'Other' : 'Khác'}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                {lang === 'en' ? 'Account Email' : 'Email tài khoản'}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="w-full pl-10 pr-3.5 py-2 bg-slate-100 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 rounded-xl text-xs cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                <span>{lang === 'en' ? 'Health Bio / Notes' : 'Ghi chú sức khỏe'}</span>
              </label>
              <textarea
                rows={2}
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                placeholder={
                  lang === 'en'
                    ? 'e.g. Tracking blood pressure & morning walks...'
                    : 'VD: Tiền sử gia đình huyết áp cao, đang theo dõi định kỳ...'
                }
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 resize-none"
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
              disabled={savingProfile || uploadingAvatar}
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-md shadow-teal-600/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{lang === 'en' ? 'Save Changes' : 'Lưu thay đổi'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
