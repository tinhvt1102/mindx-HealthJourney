import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const DICTIONARY = {
  vi: {
    // Navigation & Topbar
    nav_section_track: 'Theo dõi',
    nav_section_utils: 'Tiện ích & Hồ sơ',
    nav_dashboard: 'Tổng quan',
    nav_health: 'Chỉ số sức khỏe',
    nav_habits: 'Kế hoạch tuần',
    nav_family: 'Gia đình',
    nav_privacy: 'Quyền riêng tư',
    nav_doctor_share: 'Gửi Bác sĩ',
    nav_profile: 'Hồ sơ cá nhân',
    nav_quick_log: 'Ghi chỉ số',
    nav_quick_log_full: 'Ghi chỉ số nhanh',
    nav_daily_track: 'Theo dõi mỗi ngày',
    nav_daily_hint: 'Cập nhật chỉ số kịp thời',
    nav_logout: 'Đăng xuất',
    nav_member_role: 'Thành viên',
    brand_subtitle: 'Sức khỏe gia đình',
    search_placeholder: 'Tìm chỉ số, kế hoạch tuần, gia đình...',
    search_empty: 'Không tìm thấy mục phù hợp',
    // Mobile nav
    mob_dashboard: 'Tổng quan',
    mob_health: 'Chỉ số',
    mob_quick: 'Ghi đo',
    mob_family: 'Gia đình',
    mob_profile: 'Hồ sơ',
    // Page titles
    title_dashboard: 'Tổng quan sức khỏe',
    title_health: 'Chỉ số sức khỏe & Biểu đồ',
    title_habits: 'Kế hoạch tuần & Thói quen',
    title_family: 'Không gian Gia đình',
    title_privacy: 'Quyền riêng tư & Chia sẻ',
    title_profile: 'Hồ sơ cá nhân',
    // Dashboard greetings & actions
    dash_hello: 'Xin chào',
    dash_quick_actions: 'Thao tác nhanh',
    dash_act_log: 'Ghi chỉ số mới',
    dash_act_log_desc: 'Huyết áp, nhịp tim, đường huyết',
    dash_act_lifestyle: 'Đánh giá lối sống AI',
    dash_act_lifestyle_desc: 'Không cần đo chỉ số sức khỏe',
    dash_act_habits: 'Kế hoạch tuần',
    dash_act_habits_desc: 'Checklist ăn uống & tập luyện',
    dash_act_ai: 'Phân tích chỉ số AI',
    dash_act_ai_desc: 'Đánh giá xu hướng & gợi ý',
    dash_act_doctor: 'Gửi Bác sĩ',
    dash_act_doctor_desc: 'Tạo link chia sẻ kèm mã PIN',
    // Family Page
    fam_title: 'Không gian Gia đình',
    fam_subtitle: 'Kết nối người thân, quản lý tên gọi, phân quyền vai trò & theo dõi sức khỏe',
    fam_btn_create: 'Tạo nhóm mới',
    fam_btn_dependent: '+ Hồ sơ phụ thuộc',
    fam_members_heading: 'Thành viên trong nhóm',
    fam_btn_manage: 'Quản lý',
    fam_btn_health: 'Xem sức khỏe',
    fam_btn_log_for: 'Ghi hộ',
    fam_btn_nudge: 'Nhắc nhở',
    fam_role_admin: 'Trưởng nhóm',
    fam_role_member: 'Thành viên',
    fam_role_dependent: 'Phụ thuộc',
    // Common
    lang_label: 'VI',
    close: 'Đóng',
    cancel: 'Hủy bỏ',
    save: 'Lưu thay đổi',
  },
  en: {
    // Navigation & Topbar
    nav_section_track: 'Monitoring',
    nav_section_utils: 'Tools & Profile',
    nav_dashboard: 'Overview',
    nav_health: 'Health Metrics',
    nav_habits: 'Weekly Plan',
    nav_family: 'Family',
    nav_privacy: 'Privacy',
    nav_doctor_share: 'Doctor Share',
    nav_profile: 'My Profile',
    nav_quick_log: 'Log Metric',
    nav_quick_log_full: 'Quick Log Metric',
    nav_daily_track: 'Daily Tracking',
    nav_daily_hint: 'Keep vitals up to date',
    nav_logout: 'Sign out',
    nav_member_role: 'Member',
    brand_subtitle: 'Family Health',
    search_placeholder: 'Search metrics, weekly habits, family...',
    search_empty: 'No matching results found',
    // Mobile nav
    mob_dashboard: 'Overview',
    mob_health: 'Metrics',
    mob_quick: 'Log',
    mob_family: 'Family',
    mob_profile: 'Profile',
    // Page titles
    title_dashboard: 'Health Overview',
    title_health: 'Health Metrics & Charts',
    title_habits: 'Weekly Habit Plan',
    title_family: 'Family Space',
    title_privacy: 'Privacy & Sharing',
    title_profile: 'Personal Profile',
    // Dashboard greetings & actions
    dash_hello: 'Hello',
    dash_quick_actions: 'Quick Actions',
    dash_act_log: 'Log New Metric',
    dash_act_log_desc: 'Blood pressure, heart rate, sugar',
    dash_act_lifestyle: 'AI Lifestyle Check',
    dash_act_lifestyle_desc: 'No health vitals required',
    dash_act_habits: 'Weekly Plan',
    dash_act_habits_desc: 'Diet, workout & lifestyle board',
    dash_act_ai: 'AI Trend Analysis',
    dash_act_ai_desc: 'Evaluate trends & plans',
    dash_act_doctor: 'Doctor Share',
    dash_act_doctor_desc: 'Temporary link with PIN code',
    // Family Page
    fam_title: 'Family Space',
    fam_subtitle: 'Connect family, customize names, assign roles & manage health permissions',
    fam_btn_create: 'New Family',
    fam_btn_dependent: '+ Dependent Profile',
    fam_members_heading: 'Group Members',
    fam_btn_manage: 'Manage',
    fam_btn_health: 'View Health',
    fam_btn_log_for: 'Log For',
    fam_btn_nudge: 'Remind',
    fam_role_admin: 'Admin',
    fam_role_member: 'Member',
    fam_role_dependent: 'Dependent',
    // Common
    lang_label: 'EN',
    close: 'Close',
    cancel: 'Cancel',
    save: 'Save changes',
  },
};

const LanguageContext = createContext({
  lang: 'vi',
  setLang: () => {},
  toggleLang: () => {},
  t: (key) => key,
});

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('health_lang');
      if (saved === 'en' || saved === 'vi') return saved;
    }
    return 'vi';
  });

  useEffect(() => {
    localStorage.setItem('health_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'vi' ? 'en' : 'vi'));
  }, []);

  const t = useCallback(
    (key, fallback) => DICTIONARY[lang]?.[key] ?? DICTIONARY.vi[key] ?? fallback ?? key,
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => useContext(LanguageContext);
