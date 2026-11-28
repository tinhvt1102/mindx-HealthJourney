import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Camera,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  UserCog,
  UploadCloud,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { familyService, policyService } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const METRIC_OPTIONS = [
  { key: 'BLOOD_PRESSURE', labelVi: 'Huyết áp', labelEn: 'Blood Pressure' },
  { key: 'HEART_RATE', labelVi: 'Nhịp tim', labelEn: 'Heart Rate' },
  { key: 'BLOOD_SUGAR', labelVi: 'Đường huyết', labelEn: 'Blood Sugar' },
  { key: 'WEIGHT', labelVi: 'Cân nặng', labelEn: 'Weight' },
  { key: 'TEMPERATURE', labelVi: 'Thân nhiệt', labelEn: 'Temperature' },
  { key: 'SPO2', labelVi: 'SpO2', labelEn: 'SpO2' },
];

const RELATIONSHIP_CHIPS = ['Bà nội', 'Ông nội', 'Mẹ', 'Bố', 'Vợ/Chồng', 'Con', 'Người thân'];

/**
 * Split Studio Modal quản lý thành viên gia đình:
 * 1. Đặt tên hiển thị trong nhóm (nickname)
 * 2. Phân quyền vai trò (ADMIN/MEMBER) & Quyền xem chỉ số (SharingPolicy)
 * 3. Cập nhật ảnh đại diện thành viên
 */
export default function FamilyMemberManageModal({
  isOpen,
  onClose,
  family,
  member,
  currentUser,
  onFamilyUpdated,
  onCurrentUserUpdated,
  onNavigateToPrivacy,
}) {
  const { lang } = useLanguage();
  const fileInputRef = useRef(null);

  const userObj = member?.userId || {};
  const memberId = (userObj._id || userObj.id || member?.userId)?.toString();
  const currentUserId = (currentUser?._id || currentUser?.id)?.toString();
  const creatorId = (family?.createdBy?._id || family?.createdBy)?.toString();

  const isDependent = Boolean(userObj.isDependent || member?.role === 'DEPENDENT');
  const isSelf = memberId === currentUserId;
  const isCreator = memberId === creatorId;
  const callerMemberEntry = family?.members?.find(
    (m) => (m.userId?._id || m.userId)?.toString() === currentUserId
  );
  const isCallerAdmin = creatorId === currentUserId || callerMemberEntry?.role === 'ADMIN';
  const isCaregiver = Boolean(userObj.isDependent && userObj.managedBy?.toString() === currentUserId);
  const canEditIdentity = isCallerAdmin || isSelf || isCaregiver;

  const originalName = userObj.fullName || userObj.name || userObj.email || 'Thành viên';

  const [nickname, setNickname] = useState('');
  const [relationship, setRelationship] = useState('');
  const [role, setRole] = useState('MEMBER');
  const [avatarPreview, setAvatarPreview] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Quyền chia sẻ chỉ số sức khỏe (SharingPolicy)
  // Khi mở card của mình hoặc Dependent mình quản lý -> chỉnh danh sách viewer khác
  // Khi mở card thành viên khác -> chỉnh chỉ số MÌNH cho thành viên đó xem
  const [viewerAllowedMetrics, setViewerAllowedMetrics] = useState([]);
  const [loadingPolicy, setLoadingPolicy] = useState(false);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!isOpen || !member || !family?._id) return;

    setNickname(member.nickname || (isDependent ? originalName : ''));
    setRelationship(userObj.relationship || 'Người thân');
    setRole(member.role || 'MEMBER');
    setAvatarPreview(userObj.avatarUrl || userObj.avatar || '');
    setFeedback({ type: '', text: '' });

    // Tải quyền xem chỉ số hiện tại của thành viên này (nếu là tài khoản thật khác)
    if (!isSelf && !isDependent) {
      setLoadingPolicy(true);
      policyService
        .getPolicies(family._id)
        .then((res) => {
          if (res?.success && Array.isArray(res.policies)) {
            const match = res.policies.find((p) => p.viewerId?.toString() === memberId);
            setViewerAllowedMetrics(match?.allowedMetrics || []);
          }
        })
        .catch(() => {})
        .finally(() => setLoadingPolicy(false));
    } else {
      setViewerAllowedMetrics([]);
    }
  }, [isOpen, member, family?._id, memberId, isSelf, isDependent, originalName, userObj.relationship, userObj.avatarUrl, userObj.avatar]);

  if (!isOpen || !member || !family) return null;

  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setFeedback({
        type: 'error',
        text: lang === 'en' ? 'Maximum image size is 5MB.' : 'Kích thước ảnh tối đa là 5MB.',
      });
      return;
    }

    const localPreview = URL.createObjectURL(file);
    setAvatarPreview(localPreview);

    try {
      setUploadingAvatar(true);
      setFeedback({ type: '', text: '' });
      const res = await familyService.uploadMemberAvatar(family._id, memberId, file);
      if (res?.success) {
        setAvatarPreview(res.avatarUrl);
        setFeedback({
          type: 'success',
          text: lang === 'en' ? 'Member avatar updated!' : 'Đã cập nhật ảnh đại diện thành viên!',
        });
        if (onFamilyUpdated && res.family) {
          onFamilyUpdated(res.family);
        }
        if (isSelf && onCurrentUserUpdated && res.user) {
          onCurrentUserUpdated(res.user);
        }
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err.response?.data?.message ||
          (lang === 'en' ? 'Could not upload avatar.' : 'Không thể cập nhật ảnh đại diện.'),
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const toggleMetricPermission = (metricKey) => {
    setViewerAllowedMetrics((prev) =>
      prev.includes(metricKey) ? prev.filter((k) => k !== metricKey) : [...prev, metricKey]
    );
  };

  const handleSaveAll = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setFeedback({ type: '', text: '' });

      // 1. Lưu tên gọi trong nhóm, mối quan hệ & vai trò (nếu có quyền)
      let latestFamily = family;
      if (canEditIdentity) {
        const payload = { nickname: nickname.trim() };
        if (isCallerAdmin && !isDependent && !isCreator) {
          payload.role = role;
        }
        if (isDependent && (isCallerAdmin || isCaregiver)) {
          payload.relationship = relationship.trim() || 'Người thân';
        }
        const memberRes = await familyService.updateMember(family._id, memberId, payload);
        if (memberRes?.success && memberRes.family) {
          latestFamily = memberRes.family;
        }
      }

      // 2. Lưu quyền chia sẻ chỉ số của bạn cho thành viên này (nếu không phải tự xem / dependent)
      if (!isSelf && !isDependent) {
        await policyService.updatePolicies(family._id, {
          viewerId: memberId,
          allowedMetrics: viewerAllowedMetrics,
        });
      }

      if (onFamilyUpdated) onFamilyUpdated(latestFamily);
      setFeedback({
        type: 'success',
        text: lang === 'en' ? 'Member settings saved!' : 'Đã lưu cập nhật phân quyền & thông tin thành viên!',
      });
      setTimeout(() => {
        onClose();
      }, 800);
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err.response?.data?.message ||
          (lang === 'en' ? 'Failed to update member.' : 'Không thể lưu thay đổi cho thành viên.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const shownName = nickname.trim() || originalName;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-12 max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ─── CỘT TRÁI: ẢNH ĐẠI DIỆN & TÓM TẮT VAI TRÒ ─── */}
        <aside className="md:col-span-4 bg-teal-50/75 dark:bg-teal-950/30 border-b md:border-b-0 md:border-r border-teal-100 dark:border-teal-900/50 p-5 flex flex-col items-center justify-between gap-4 text-center">
          <div className="space-y-3 pt-1 w-full flex flex-col items-center">
            <div className="relative group">
              <div className="w-24 h-24 rounded-3xl bg-teal-600 text-white border-4 border-white dark:border-slate-800 shadow-md overflow-hidden flex items-center justify-center font-extrabold text-3xl">
                {avatarPreview ? (
                  <img src={avatarPreview} alt={shownName} className="w-full h-full object-cover" />
                ) : (
                  shownName.charAt(0).toUpperCase()
                )}
              </div>

              {canEditIdentity && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="absolute inset-0 bg-slate-900/50 text-white rounded-3xl flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  title={lang === 'en' ? 'Update Avatar' : 'Đổi ảnh đại diện'}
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
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarFileChange}
                className="hidden"
              />
            </div>

            <div className="min-w-0 w-full">
              <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{shownName}</div>
              {nickname.trim() && nickname.trim() !== originalName && (
                <div className="text-[11px] text-slate-400 truncate">
                  {lang === 'en' ? 'Account:' : 'Tên gốc:'} {originalName}
                </div>
              )}
              <div className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-[11px] font-bold text-teal-700 dark:text-teal-300">
                {role === 'ADMIN'
                  ? lang === 'en'
                    ? 'Admin'
                    : 'Trưởng nhóm'
                  : isDependent
                  ? lang === 'en'
                    ? 'Dependent'
                    : 'Phụ thuộc'
                  : lang === 'en'
                  ? 'Member'
                  : 'Thành viên'}
              </div>
            </div>

            {canEditIdentity && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-xs font-bold text-teal-700 dark:text-teal-300 hover:bg-teal-50 cursor-pointer disabled:opacity-50"
              >
                {uploadingAvatar ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="w-3.5 h-3.5" />
                )}
                <span>{lang === 'en' ? 'Update Avatar' : 'Cập nhật ảnh đại diện'}</span>
              </button>
            )}
          </div>

          <div className="hidden md:block p-3 rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-teal-100 dark:border-teal-900/60 text-[11px] text-slate-600 dark:text-slate-300 text-left">
            <span className="font-bold text-teal-700 dark:text-teal-300 flex items-center gap-1 mb-0.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              {family.name}
            </span>
            {lang === 'en'
              ? 'Custom nicknames and roles only apply inside this family group.'
              : 'Tên gọi & vai trò được áp dụng riêng trong nhóm gia đình này.'}
          </div>
        </aside>

        {/* ─── CỘT PHẢI: ĐẶT TÊN, PHÂN QUYỀN VAI TRÒ & QUYỀN XEM CHỈ SỐ ─── */}
        <form onSubmit={handleSaveAll} className="md:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4 overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight flex items-center gap-2">
                  <UserCog className="w-5 h-5 text-teal-600" />
                  <span>{lang === 'en' ? 'Manage Member & Permissions' : 'Quản lý Thành viên & Phân quyền'}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'en'
                    ? 'Set family display name, role and health data visibility'
                    : 'Đặt tên gọi trong nhóm, cập nhật ảnh, vai trò & quyền xem dữ liệu'}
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

            {feedback.text && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                    : 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {/* 1. Đặt tên thành viên trong nhóm gia đình */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  {lang === 'en' ? 'Display Name in Family' : 'Đặt tên thành viên trong nhóm'}
                </label>
                <input
                  type="text"
                  disabled={!canEditIdentity}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={60}
                  placeholder={lang === 'en' ? `e.g. Mom, Dad (${originalName})` : `Ví dụ: Bố Hùng, Mẹ Lan... (${originalName})`}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 disabled:opacity-60"
                />
              </div>

              {isDependent && (isCallerAdmin || isCaregiver) && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    {lang === 'en' ? 'Relationship' : 'Mối quan hệ'}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {RELATIONSHIP_CHIPS.map((rel) => (
                      <button
                        key={rel}
                        type="button"
                        onClick={() => setRelationship(rel)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                          relationship === rel
                            ? 'bg-teal-600 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {rel}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 2. Phân quyền vai trò nhóm (Admin chỉ sửa cho Member khác không phải creator / dependent) */}
            {!isDependent && (
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {lang === 'en' ? 'Family Group Role' : 'Phân quyền vai trò trong nhóm'}
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={!isCallerAdmin || isCreator}
                    onClick={() => setRole('ADMIN')}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      !isCallerAdmin || isCreator ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      role === 'ADMIN'
                        ? 'border-teal-500 bg-teal-50/75 dark:bg-teal-950/40 ring-1 ring-teal-500/20'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-teal-800 dark:text-teal-200">
                      {lang === 'en' ? 'Group Admin' : 'Trưởng nhóm (Admin)'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {lang === 'en' ? 'Invite, rename & manage roles' : 'Mời thành viên, đổi tên & phân quyền'}
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={!isCallerAdmin || isCreator}
                    onClick={() => setRole('MEMBER')}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      !isCallerAdmin || isCreator ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      role === 'MEMBER'
                        ? 'border-teal-500 bg-teal-50/75 dark:bg-teal-950/40 ring-1 ring-teal-500/20'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                      {lang === 'en' ? 'Member' : 'Thành viên (Member)'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {lang === 'en' ? 'View shared metrics & care nudges' : 'Xem chỉ số được chia sẻ & nhắc nhở'}
                    </div>
                  </button>
                </div>
                {isCreator && (
                  <p className="text-[11px] text-slate-400">
                    {lang === 'en'
                      ? 'The group founder always retains Admin role.'
                      : 'Người sáng lập nhóm luôn giữ quyền Trưởng nhóm.'}
                  </p>
                )}
              </div>
            )}

            {/* 3. Phân quyền chia sẻ chỉ số sức khỏe của bạn cho thành viên này */}
            {!isSelf && !isDependent ? (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                    {lang === 'en'
                      ? `Your Metrics Shared with ${shownName}`
                      : `Cho phép ${shownName} xem chỉ số của bạn`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setViewerAllowedMetrics(
                        viewerAllowedMetrics.length === METRIC_OPTIONS.length
                          ? []
                          : METRIC_OPTIONS.map((m) => m.key)
                      )
                    }
                    className="text-[11px] font-bold text-teal-600 hover:underline cursor-pointer"
                  >
                    {viewerAllowedMetrics.length === METRIC_OPTIONS.length
                      ? lang === 'en'
                        ? 'Clear all'
                        : 'Bỏ chọn tất cả'
                      : lang === 'en'
                      ? 'Allow all'
                      : 'Cấp tất cả'}
                  </button>
                </div>

                {loadingPolicy ? (
                  <div className="text-xs text-slate-400 py-2">Đang tải cấu hình quyền...</div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {METRIC_OPTIONS.map((opt) => {
                      const allowed = viewerAllowedMetrics.includes(opt.key);
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => toggleMetricPermission(opt.key)}
                          className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                            allowed
                              ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-400'
                          }`}
                        >
                          {allowed ? '✓ ' : '+ '}
                          {lang === 'en' ? opt.labelEn : opt.labelVi}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              onNavigateToPrivacy && (
                <div className="p-3 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-800 flex items-center justify-between gap-2 text-xs">
                  <span className="text-teal-800 dark:text-teal-200">
                    {lang === 'en'
                      ? 'Configure detailed metric sharing across the whole family:'
                      : 'Cấu hình chi tiết quyền xem từng chỉ số cho cả nhóm:'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateToPrivacy();
                    }}
                    className="inline-flex items-center gap-1 font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer shrink-0"
                  >
                    <span>{lang === 'en' ? 'Open Privacy Matrix' : 'Mở Ma trận quyền'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              )
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {lang === 'en' ? 'Close' : 'Đóng'}
            </button>
            <button
              type="submit"
              disabled={saving || uploadingAvatar}
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-md shadow-teal-600/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{lang === 'en' ? 'Save Settings' : 'Lưu cập nhật'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
