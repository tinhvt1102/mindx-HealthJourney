import React, { useState, useEffect, useRef } from 'react';
import {
  Heart,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  ArrowLeft,
  RotateCcw,
  Globe,
  Sparkles
} from 'lucide-react';
import { authService } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import Asclepius3DCanvas from './Asclepius3DCanvas';
import logo3dUrl from '../assets/logo-3d.jpg';

export default function AuthPage({ onLoginSuccess }) {
  const { lang, toggleLang } = useLanguage();
  const isEn = lang === 'en';

  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Step OTP State
  const [isOtpStep, setIsOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [isForgotOpen, setIsForgotOpen] = useState(false);

  // Form states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // 3D Asclepius & Tilt Card refs/states
  const [orbMode, setOrbMode] = useState('idle'); // 'idle' | 'email' | 'password'
  const mouseRef = useRef({ x: 0, y: 0 });
  const containerRef = useRef(null);
  const tiltCardRef = useRef(null);

  // Countdown timer cho nút gửi lại OTP
  useEffect(() => {
    let timer;
    if (isOtpStep && countdown > 0) {
      timer = setInterval(() => setCountdown((prev) => prev - 1), 1000);
    } else if (countdown === 0) {
      setCanResend(true);
    }
    return () => clearInterval(timer);
  }, [isOtpStep, countdown]);

  const handleContainerMouseMove = (e) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    mouseRef.current = { x: nx, y: ny };

    if (tiltCardRef.current) {
      tiltCardRef.current.style.transform = `perspective(900px) rotateY(${nx * 5}deg) rotateX(${-ny * 5}deg)`;
    }
  };

  const handleContainerMouseLeave = () => {
    mouseRef.current = { x: 0, y: 0 };
    if (tiltCardRef.current) {
      tiltCardRef.current.style.transform = 'perspective(900px) rotateY(0deg) rotateX(0deg)';
    }
  };

  // Tính độ mạnh mật khẩu
  const calculatePasswordStrength = (pwd) => {
    if (!pwd) return 0;
    let score = 0;
    if (pwd.length >= 8) score += 1;
    if (/[0-9]/.test(pwd)) score += 1;
    if (/[^A-Za-z0-9]/.test(pwd) || /[A-Z]/.test(pwd)) score += 1;
    return score;
  };

  const pwdStrength = calculatePasswordStrength(password);

  // Xử lý gửi Form Đăng nhập / Đăng ký
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setLoading(true);

    try {
      if (isLogin) {
        const data = await authService.login({ email, password });
        localStorage.setItem('health_token', data.token);
        localStorage.setItem('health_user', JSON.stringify(data.user));
        if (onLoginSuccess) onLoginSuccess(data.user);
      } else {
        if (password.length < 8) {
          setErrorMessage(
            isEn
              ? 'Password must be at least 8 characters long'
              : 'Mật khẩu bắt buộc từ 8 ký tự trở lên'
          );
          setLoading(false);
          return;
        }
        const data = await authService.register({ fullName, email, password });
        if (data.requireOtp) {
          setIsOtpStep(true);
          setCountdown(60);
          setCanResend(false);
          if (data.emailSent === false) {
            setErrorMessage(
              data.message ||
                (isEn
                  ? 'Account created, but email delivery failed. Please check mail configuration or resend OTP.'
                  : 'Tài khoản đã tạo nhưng gửi mail OTP thất bại. Vui lòng kiểm tra cấu hình email hoặc thử gửi lại.')
            );
          } else {
            setSuccessMessage(
              isEn
                ? 'Verification code has been sent to your email. Please check your inbox.'
                : 'Mã xác thực đã được gửi đến email của bạn. Vui lòng kiểm tra hộp thư.'
            );
          }
        } else {
          localStorage.setItem('health_token', data.token);
          localStorage.setItem('health_user', JSON.stringify(data.user));
          if (onLoginSuccess) onLoginSuccess(data.user);
        }
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        (isEn
          ? 'Unable to connect to the server. Please try again!'
          : 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại!');
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  // Xử lý xác thực OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otpCode || otpCode.length !== 6) {
      setErrorMessage(
        isEn ? 'Please enter the exact 6-digit OTP code' : 'Vui lòng nhập đúng 6 chữ số mã OTP'
      );
      return;
    }

    setErrorMessage('');
    setLoading(true);

    try {
      const data = await authService.verifyOtp({ email, otp: otpCode });
      localStorage.setItem('health_token', data.token);
      localStorage.setItem('health_user', JSON.stringify(data.user));
      setSuccessMessage(
        isEn ? 'OTP verified! Redirecting...' : 'Xác thực OTP thành công! Đang chuyển hướng...'
      );
      setTimeout(() => {
        if (onLoginSuccess) onLoginSuccess(data.user);
      }, 1000);
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        (isEn ? 'Invalid or expired OTP code' : 'Mã OTP không hợp lệ hoặc đã hết hạn');
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  // Gửi lại mã OTP
  const handleResendOtp = async () => {
    if (!canResend) return;
    setErrorMessage('');
    setLoading(true);

    try {
      await authService.resendOtp({ email });
      setSuccessMessage(isEn ? 'A new OTP code has been sent!' : 'Đã gửi lại mã OTP mới!');
      setCountdown(60);
      setCanResend(false);
    } catch (err) {
      setErrorMessage(
        err.response?.data?.message ||
          (isEn ? 'Unable to resend OTP code' : 'Không thể gửi lại mã OTP')
      );
    } finally {
      setLoading(false);
    }
  };

  const orbStatusBadge = (() => {
    if (orbMode === 'password') {
      return {
        text: isEn
          ? '🔒 Status: Compact & 3D Security Lock'
          : '🔒 Trạng thái: Thu gọn & Khóa bảo mật 3D',
        className:
          'px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold backdrop-blur transition-colors duration-300',
      };
    }
    if (orbMode === 'email') {
      return {
        text: isEn
          ? '✨ Status: Identifying Account'
          : '✨ Trạng thái: Đang nhận diện tài khoản',
        className:
          'px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold backdrop-blur transition-colors duration-300',
      };
    }
    return {
      text: isEn ? '● Status: Ready to Connect' : '● Trạng thái: Chờ kết nối',
      className:
        'px-3 py-1 rounded-full bg-teal-500/15 border border-teal-400/30 text-teal-300 text-xs font-bold backdrop-blur transition-colors duration-300',
    };
  })();

  return (
    <div
      ref={containerRef}
      onMouseMove={handleContainerMouseMove}
      onMouseLeave={handleContainerMouseLeave}
      className="min-h-screen w-full relative overflow-hidden flex items-center justify-center p-4 sm:p-6 lg:p-10"
      style={{
        background: 'radial-gradient(circle at 30% 45%, #0f3d3b 0%, #041517 65%, #02080a 100%)',
      }}
    >
      <style>{`
        @keyframes authScanBeam {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(220%); }
        }
        .auth-shimmer-btn {
          position: relative;
          overflow: hidden;
        }
        .auth-shimmer-btn::after {
          content: '';
          position: absolute;
          inset: 0;
          width: 50%;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.28), transparent);
          animation: authScanBeam 2.8s infinite;
          pointer-events: none;
        }
        .auth-tilt-card {
          transition: transform 0.16s ease-out;
          transform-style: preserve-3d;
        }
      `}</style>

      {/* Main Split Viewport */}
      <div className="max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center min-h-[600px]">
        {/* LEFT PANEL (60%): Live 3D Circular Coin Logo (Clay Satin & Neon) */}
        <div className="lg:col-span-7 relative min-h-[540px] lg:min-h-[640px] flex flex-col justify-between p-4 sm:p-8 rounded-3xl">
          {/* Top Bar: Logo + Orb Status + Language Toggle */}
          <div className="relative z-10 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full overflow-hidden border border-teal-400/40 shadow-sm shadow-teal-500/25 shrink-0 bg-[#041517]">
                <img
                  src={logo3dUrl}
                  alt="HealthJourney Logo"
                  className="w-full h-full object-cover object-[50%_26%] scale-[1.4]"
                />
              </div>
              <div className="leading-tight">
                <span className="font-extrabold text-white tracking-tight text-base block">
                  HealthJourney
                </span>
                <span className="text-[11px] font-semibold text-teal-300/90">
                  {isEn ? 'Personal & Family Health Journal' : 'Nhật Kí Sức Khỏe'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span id="orb-status" className={orbStatusBadge.className}>
                {orbStatusBadge.text}
              </span>
              <button
                type="button"
                onClick={toggleLang}
                title={isEn ? 'Switch to Vietnamese' : 'Chuyển sang Tiếng Anh'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-teal-100 backdrop-blur cursor-pointer transition-colors"
              >
                <Globe className="w-3.5 h-3.5 text-teal-300" />
                <span>{lang.toUpperCase()}</span>
              </button>
            </div>
          </div>

          {/* Center 3D Spinning Coin Stage (no text overlap) */}
          <div className="relative z-10 w-full h-[300px] sm:h-[360px] lg:h-[400px] my-2 pointer-events-none">
            <Asclepius3DCanvas orbMode={orbMode} mouseRef={mouseRef} />
          </div>

          {/* Bottom Tagline */}
          <div className="relative z-10 max-w-xl space-y-3 pointer-events-none">
            <div className="w-12 h-1 rounded-full bg-gradient-to-r from-teal-400 via-emerald-400 to-cyan-300 shadow-[0_0_12px_rgba(45,212,191,0.6)]" />
            <h1 className="text-xl sm:text-2xl font-extrabold text-white/95 leading-snug tracking-tight">
              {isEn ? (
                <>
                  Personal &amp;{' '}
                  <span className="bg-gradient-to-r from-teal-300 via-emerald-300 to-cyan-300 bg-clip-text text-transparent">
                    family health tracking
                  </span>{' '}
                  app with{' '}
                  <span className="inline-flex items-center gap-1 bg-gradient-to-r from-amber-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(45,212,191,0.45)] underline decoration-teal-400/60 decoration-2 underline-offset-4">
                    <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                    AI for a better life
                  </span>
                </>
              ) : (
                <>
                  Ứng dụng theo dõi sức khỏe{' '}
                  <span className="bg-gradient-to-r from-teal-300 via-emerald-300 to-cyan-300 bg-clip-text text-transparent">
                    bản thân, gia đình
                  </span>{' '}
                  và cùng{' '}
                  <span className="inline-flex items-center gap-1 bg-gradient-to-r from-amber-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(45,212,191,0.45)] underline decoration-teal-400/60 decoration-2 underline-offset-4">
                    <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                    AI hỗ trợ phát triển cuộc sống
                  </span>
                </>
              )}
            </h1>
            <div className="text-[11px] text-teal-200/55 pt-0.5">
              {isEn
                ? '© 2026 HealthJourney. Metrics are for personal health tracking & care support.'
                : '© 2026 HealthJourney. Thông tin chỉ số chỉ mang tính theo dõi hỗ trợ chăm sóc sức khỏe.'}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL (40%): Liquid Glass Interactive Tilt Card */}
        <div className="lg:col-span-5 flex items-center justify-center relative z-10">
          <div
            ref={tiltCardRef}
            className="auth-tilt-card w-full max-w-md rounded-3xl p-7 sm:p-8 text-white border border-white/15 shadow-2xl"
            style={{
              background: 'rgba(255, 255, 255, 0.06)',
              backdropFilter: 'blur(22px) saturate(160%)',
            }}
          >
            {isOtpStep ? (
              /* TH1: MÀN HÌNH NHẬP MÃ OTP */
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setIsOtpStep(false);
                    setErrorMessage('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-200/80 hover:text-white transition-colors mb-5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  {isEn ? 'Back to Sign Up' : 'Quay lại đăng ký'}
                </button>

                <div>
                  <div className="w-12 h-12 rounded-2xl bg-teal-500/20 border border-teal-400/30 text-teal-300 flex items-center justify-center mb-4">
                    <KeyRound className="w-6 h-6" />
                  </div>
                  <h2 className="text-2xl font-extrabold text-white tracking-tight">
                    {isEn ? 'Verify Account' : 'Xác thực tài khoản'}
                  </h2>
                  <p className="mt-1.5 text-sm text-teal-100/75">
                    {isEn
                      ? 'A 6-digit verification code was sent to'
                      : 'Mã xác thực gồm 6 chữ số đã được gửi tới email'}{' '}
                    <br />
                    <strong className="text-teal-300">{email}</strong>
                  </p>
                </div>

                {errorMessage && (
                  <div className="mt-5 p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-sm flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {successMessage && (
                  <div className="mt-5 p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-sm flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{successMessage}</span>
                  </div>
                )}

                <form onSubmit={handleVerifyOtp} className="mt-6 space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-teal-100/80 uppercase tracking-wider mb-2">
                      {isEn ? 'Enter 6-digit code' : 'Nhập mã 6 chữ số'}
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      required
                      autoFocus
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                      onFocus={() => setOrbMode('password')}
                      onBlur={() => setOrbMode('idle')}
                      placeholder="123456"
                      className="w-full h-14 text-center tracking-[12px] font-mono font-bold text-2xl bg-white/10 border border-white/15 rounded-2xl text-white placeholder-white/30 focus:bg-white/15 focus:outline-none focus:border-teal-400 transition-all duration-200"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading || otpCode.length !== 6}
                    className="auth-shimmer-btn w-full h-12 bg-teal-500 hover:bg-teal-400 active:scale-[0.98] text-slate-950 font-extrabold rounded-2xl shadow-lg shadow-teal-500/30 flex items-center justify-center gap-2 cursor-pointer transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>{isEn ? 'Verifying...' : 'Đang xác thực...'}</span>
                      </>
                    ) : (
                      <span>
                        {isEn ? 'Confirm & Activate Account' : 'Xác nhận & Kích hoạt tài khoản'}
                      </span>
                    )}
                  </button>
                </form>

                <div className="mt-6 text-center text-xs text-teal-100/70">
                  {canResend ? (
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      className="inline-flex items-center gap-1.5 font-semibold text-teal-300 hover:text-teal-200 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {isEn ? 'Resend new OTP code' : 'Gửi lại mã OTP mới'}
                    </button>
                  ) : (
                    <span>
                      {isEn ? 'Resend code in ' : 'Gửi lại mã mới sau '}
                      <strong className="text-teal-300">{countdown}s</strong>
                    </span>
                  )}
                </div>
              </div>
            ) : (
              /* TH2: MÀN HÌNH ĐĂNG NHẬP / ĐĂNG KÝ */
              <div className="space-y-5">
                <div>
                  <span className="text-xs font-bold text-teal-300 uppercase tracking-wider">
                    {isEn ? 'Secure Access' : 'Truy cập an toàn'}
                  </span>
                  <h2 className="text-2xl font-extrabold text-white mt-1 tracking-tight">
                    {isLogin
                      ? isEn
                        ? 'Sign In'
                        : 'Đăng nhập'
                      : isEn
                      ? 'Create Account'
                      : 'Tạo tài khoản mới'}
                  </h2>
                  <p className="mt-1 text-xs text-teal-100/75">
                    {isLogin
                      ? isEn
                        ? 'Enter your credentials to access your family health journal'
                        : 'Nhập thông tin để tiếp tục vào nhật ký sức khỏe'
                      : isEn
                      ? 'Start caring for your family health in 3D'
                      : 'Bắt đầu hành trình chăm sóc sức khỏe cho gia đình bạn'}
                  </p>
                </div>

                {/* Tab Switcher */}
                <div className="p-1 bg-white/10 rounded-2xl grid grid-cols-2 gap-1 border border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin(true);
                      setErrorMessage('');
                      setSuccessMessage('');
                    }}
                    className={`h-9 text-xs font-bold rounded-xl transition-all duration-200 cursor-pointer ${
                      isLogin
                        ? 'bg-teal-500 text-slate-950 shadow-sm'
                        : 'text-teal-100/80 hover:text-white'
                    }`}
                  >
                    {isEn ? 'Sign In' : 'Đăng nhập'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin(false);
                      setErrorMessage('');
                      setSuccessMessage('');
                    }}
                    className={`h-9 text-xs font-bold rounded-xl transition-all duration-200 cursor-pointer ${
                      !isLogin
                        ? 'bg-teal-500 text-slate-950 shadow-sm'
                        : 'text-teal-100/80 hover:text-white'
                    }`}
                  >
                    {isEn ? 'Sign Up' : 'Đăng ký'}
                  </button>
                </div>

                {errorMessage && (
                  <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-sm flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {successMessage && (
                  <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-sm flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{successMessage}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {!isLogin && (
                    <div>
                      <label className="block text-xs font-semibold text-teal-100/80 mb-1.5">
                        {isEn ? 'Full Name' : 'Họ và tên'}
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-teal-200/60">
                          <User className="w-4 h-4" />
                        </div>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          onFocus={() => setOrbMode('email')}
                          onBlur={() => setOrbMode('idle')}
                          placeholder={isEn ? 'John Doe' : 'Nguyễn Văn A'}
                          className="w-full h-11 pl-10 pr-4 bg-white/10 border border-white/15 rounded-2xl text-white text-sm placeholder-white/35 focus:outline-none focus:border-teal-400 focus:bg-white/15 transition-all duration-200"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-teal-100/80 mb-1.5">
                      Email
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-teal-200/60">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        onFocus={() => setOrbMode('email')}
                        onBlur={() => setOrbMode('idle')}
                        placeholder="name@example.com"
                        className="w-full h-11 pl-10 pr-4 bg-white/10 border border-white/15 rounded-2xl text-white text-sm placeholder-white/35 focus:outline-none focus:border-teal-400 focus:bg-white/15 transition-all duration-200"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-teal-100/80">
                        {isEn ? 'Password' : 'Mật khẩu'}
                      </label>
                      {isLogin && (
                        <button
                          type="button"
                          onClick={() => setIsForgotOpen(true)}
                          className="text-xs font-medium text-teal-300 hover:text-teal-200 cursor-pointer"
                        >
                          {isEn ? 'Forgot password?' : 'Quên mật khẩu?'}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-teal-200/60">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onFocus={() => setOrbMode('password')}
                        onBlur={() => setOrbMode('idle')}
                        placeholder="••••••••"
                        className="w-full h-11 pl-10 pr-11 bg-white/10 border border-white/15 rounded-2xl text-white text-sm placeholder-white/35 focus:outline-none focus:border-amber-400 focus:bg-white/15 transition-all duration-200"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-teal-200/70 hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {!isLogin && password && (
                      <div className="mt-2.5">
                        <div className="flex gap-1.5 h-1.5">
                          <div
                            className={`flex-1 rounded-full transition-all duration-300 ${
                              pwdStrength >= 1
                                ? pwdStrength === 1
                                  ? 'bg-rose-500'
                                  : pwdStrength === 2
                                  ? 'bg-amber-400'
                                  : 'bg-emerald-400'
                                : 'bg-white/15'
                            }`}
                          />
                          <div
                            className={`flex-1 rounded-full transition-all duration-300 ${
                              pwdStrength >= 2
                                ? pwdStrength === 2
                                  ? 'bg-amber-400'
                                  : 'bg-emerald-400'
                                : 'bg-white/15'
                            }`}
                          />
                          <div
                            className={`flex-1 rounded-full transition-all duration-300 ${
                              pwdStrength >= 3 ? 'bg-emerald-400' : 'bg-white/15'
                            }`}
                          />
                        </div>
                        <span className="text-[11px] text-teal-100/75 mt-1 block">
                          {pwdStrength === 1 &&
                            (isEn
                              ? 'Weak password (minimum 8 characters required)'
                              : 'Mật khẩu yếu (cần tối thiểu 8 ký tự)')}
                          {pwdStrength === 2 &&
                            (isEn
                              ? 'Medium password (add numbers or special characters)'
                              : 'Mật khẩu trung bình (thêm số hoặc ký tự đặc biệt)')}
                          {pwdStrength === 3 &&
                            (isEn ? 'Strong & secure password' : 'Mật khẩu mạnh & an toàn')}
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="auth-shimmer-btn w-full py-3.5 mt-2 rounded-2xl bg-teal-500 hover:bg-teal-400 active:scale-[0.98] text-slate-950 font-extrabold text-sm shadow-lg shadow-teal-500/30 flex items-center justify-center gap-2 cursor-pointer transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>{isEn ? 'Processing...' : 'Đang xử lý...'}</span>
                      </>
                    ) : (
                      <span>
                        {isLogin
                          ? isEn
                            ? 'Unlock Health Journal →'
                            : 'Mở khóa Nhật ký Sức khỏe →'
                          : isEn
                          ? 'Continue (Receive OTP) →'
                          : 'Tiếp tục (Nhận mã OTP) →'}
                      </span>
                    )}
                  </button>
                </form>

                <div className="flex items-center justify-between text-xs text-teal-100/70 pt-1">
                  {isLogin ? (
                    <>
                      <span>{isEn ? "Don't have an account?" : 'Chưa có tài khoản?'}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsLogin(false);
                          setErrorMessage('');
                        }}
                        className="font-bold text-teal-300 hover:text-teal-200 cursor-pointer"
                      >
                        {isEn ? 'Sign up now' : 'Đăng ký mới'}
                      </button>
                    </>
                  ) : (
                    <>
                      <span>{isEn ? 'Already have an account?' : 'Đã có tài khoản?'}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsLogin(true);
                          setErrorMessage('');
                        }}
                        className="font-bold text-teal-300 hover:text-teal-200 cursor-pointer"
                      >
                        {isEn ? 'Sign in' : 'Đăng nhập'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Hướng dẫn Quên mật khẩu */}
      {isForgotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div
            className="rounded-3xl max-w-md w-full p-6 shadow-2xl border border-white/15 text-white"
            style={{
              background: 'rgba(10, 35, 38, 0.92)',
              backdropFilter: 'blur(20px)',
            }}
          >
            <div className="w-11 h-11 rounded-2xl bg-teal-500/20 border border-teal-400/30 text-teal-300 flex items-center justify-center mb-3">
              <KeyRound className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-white">
              {isEn ? 'Password Recovery Support' : 'Hỗ trợ khôi phục mật khẩu'}
            </h3>
            <p className="text-sm text-teal-100/80 mt-1.5 leading-relaxed">
              {isEn
                ? 'To protect your medical data privacy, password resets require verified email ownership. Please contact your system administrator or use your registered email to regain access.'
                : 'Để bảo vệ quyền riêng tư dữ liệu y tế, tài khoản cần xác thực email chính chủ khi đặt lại mật khẩu. Vui lòng liên hệ quản trị viên hệ thống hoặc sử dụng email đã đăng ký để được cấp lại quyền truy cập.'}
            </p>
            <button
              type="button"
              onClick={() => setIsForgotOpen(false)}
              className="mt-5 w-full py-2.5 rounded-2xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-sm font-bold transition-colors cursor-pointer"
            >
              {isEn ? 'Got it, back to Sign In' : 'Đã hiểu, quay lại đăng nhập'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
