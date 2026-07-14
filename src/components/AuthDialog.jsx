
import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabaseClient';
import { User, Mail, Lock, AlertCircle, X, Loader2, Eye, EyeOff, Shield, Sparkles, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { validateEmail, validateUsername, validatePassword } from '@/lib/inputValidation';
import { sanitizeInput } from '@/lib/xssProtection.jsx';

const legalNotices = [
  {
    id: 'age-confirmation',
    title: '18 Yaş Sınırı ve Sorumluluk Beyanı',
    content: `Bu siteye üye olarak 18 yaşından büyük olduğunuzu ve kendi özgür iradenizle, yasalara uygun şekilde hareket ettiğinizi kabul etmiş olursunuz. Sitede yer alan tahmin ve analizler, yalnızca bilgilendirme amaçlıdır ve herhangi bir kazanç garantisi sunmaz. Yapacağınız bahislerdeki tüm risk ve sorumluluk size aittir. Atistics Medya, bu sitedeki bilgileri kullanarak uğrayabileceğiniz olası maddi veya manevi kayıplardan sorumlu tutulamaz.`,
  },
  {
    id: 'no-guarantee',
    title: 'Kazanç Garantisi ve Yönlendirme Yasağı',
    content: `AtisticsPicks, hiçbir şekilde yasa dışı bahis sitelerine yönlendirme yapmaz, bahis oynatmaz veya teşvik etmez. Sunulan tüm içerikler, istatistiksel verilere dayalı analizlerdir ve kesinlik taşımaz. Geçmiş performans, gelecekteki sonuçların garantisi değildir. Bahis oynamak, finansal riskler içerir ve bağımlılık yapabilir. Lütfen sorumlu bir şekilde hareket edin.`,
  },
  {
    id: 'membership-terms',
    title: 'Üyelik ve Ticket Kullanım Koşulları',
    content: `Üyelik kişiye özeldir ve başkasına devredilemez. Satın alınan ticket'lar, yalnızca AtisticsPicks platformundaki analizleri görüntülemek için kullanılır ve iade edilemez. Sistemin kötüye kullanılması veya hileli davranışların tespiti durumunda, Atistics Medya üyeliği tek taraflı olarak sonlandırma hakkını saklı tutar.`,
  },
];

export function AuthDialog({ open, onOpenChange, mode, onSwitchMode }) {
  const { signInWithPassword, signUp, sendPasswordResetEmail, isSubmitting, setIsSubmitting } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [validationErrors, setValidationErrors] = useState({});

  const [loginData, setLoginData] = useState({ email: '', password: '' });
  const [registerData, setRegisterData] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [agreements, setAgreements] = useState(
    legalNotices.reduce((acc, notice) => ({ ...acc, [notice.id]: false }), {})
  );

  const allAgreed = Object.values(agreements).every(Boolean);

  useEffect(() => {
    if (open) {
      onSwitchMode(mode);
    } else {
      setIsSubmitting(false);
      setShowForgotPassword(false);
      setResetEmail('');
      setLoginData({ email: '', password: '' });
      setRegisterData({ name: '', email: '', password: '', confirmPassword: '' });
      setAgreements(legalNotices.reduce((acc, notice) => ({ ...acc, [notice.id]: false }), {}));
      setValidationErrors({});
    }
  }, [open, mode, onSwitchMode, setIsSubmitting]);

  const validateLoginForm = () => {
    const errors = {};
    
    const emailValidation = validateEmail(loginData.email);
    if (!emailValidation.isValid) {
      errors.email = emailValidation.error;
    }
    
    if (!loginData.password) {
      errors.password = 'Şifre gereklidir';
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateRegisterForm = () => {
    const errors = {};
    
    const nameValidation = validateUsername(registerData.name);
    if (!nameValidation.isValid) {
      errors.name = nameValidation.error;
    }
    
    const emailValidation = validateEmail(registerData.email);
    if (!emailValidation.isValid) {
      errors.email = emailValidation.error;
    }
    
    const passwordValidation = validatePassword(registerData.password);
    if (!passwordValidation.isValid) {
      errors.password = passwordValidation.error;
    }
    
    if (registerData.password !== registerData.confirmPassword) {
      errors.confirmPassword = 'Şifreler eşleşmiyor';
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    
    if (!validateLoginForm()) {
      return;
    }
    
    setIsSubmitting(true);
    const sanitizedEmail = sanitizeInput(loginData.email);
    const { error } = await signInWithPassword(sanitizedEmail, loginData.password);
    
    if (error) {
      let description = 'E-posta veya şifre hatalı. Lütfen kontrol edip tekrar deneyin.';
      if (error.message.includes('Email not confirmed')) {
        description = 'Giriş yapmadan önce e-posta adresinizi onaylamanız gerekmektedir. Lütfen gelen kutunuzu kontrol edin.';
      }
      toast({
        title: 'Giriş Başarısız',
        description: description,
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Giriş Başarılı!',
        description: 'Hoş geldiniz!',
      });
      onOpenChange(false);
      // Server-side admin check — redirect without exposing role client-side
      const { data: isAdmin } = await supabase.rpc('is_admin');
      if (isAdmin === true) {
        navigate('/admin');
      }
    }
    setIsSubmitting(false);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    
    if (!validateRegisterForm()) {
      toast({
        title: 'Validasyon Hatası',
        description: 'Lütfen form hatalarını düzeltin.',
        variant: 'destructive',
      });
      return;
    }

    if (!allAgreed) {
      toast({
        title: 'Eksik Bilgi',
        description: 'Lütfen tüm yasal uyarıları ve koşulları kabul edin.',
        variant: 'destructive',
      });
      return;
    }
    
    setIsSubmitting(true);

    try {
      const sanitizedEmail = sanitizeInput(registerData.email);
      const sanitizedName = sanitizeInput(registerData.name);

      // Disposable email ön-kontrolü (DB trigger zaten ikinci kademede engelliyor)
      try {
        const { data: isDisposable } = await supabase.rpc('is_disposable_email', { p_email: sanitizedEmail });
        if (isDisposable === true) {
          toast({
            title: 'Bu E-posta Kabul Edilmiyor',
            description: 'Geçici / disposable e-posta sağlayıcıları (mailinator, tempmail, vb.) ile kayıt yapılamaz. Lütfen kalıcı bir e-posta adresi kullanın.',
            variant: 'destructive',
          });
          setValidationErrors((prev) => ({ ...prev, email: 'Geçici e-posta adresi kabul edilmiyor.' }));
          setIsSubmitting(false);
          return;
        }
      } catch (_) {
        // RPC erişilemiyorsa devam et; DB trigger yine de tutar
      }

      const { success, data, error } = await signUp(sanitizedEmail, registerData.password, sanitizedName);
      
      if (!success || error) {
        let description = 'Sunucu hatası oluştu. Lütfen daha sonra tekrar deneyin.';
        
        if (error?.message) {
          const msg = error.message.toLowerCase();
          
          if (msg.includes('already registered') || error.code === 'user_already_exists' || msg.includes('already exists')) {
            description = 'Email already in use: Bu e-posta adresi zaten kayıtlı. Lütfen giriş yapmayı deneyin veya şifrenizi unuttuysanız sıfırlayın.';
          } else if (msg.includes('rate limit')) {
            description = 'Çok fazla kayıt denemesi yapıldı. Lütfen bir süre sonra (ör. 1 saat) tekrar deneyin.';
          } else if (msg.includes('weak_password') || msg.includes('password') || error.code === 'weak_password') {
            description = 'Password too weak: Şifreniz çok zayıf. Lütfen daha güçlü bir şifre belirleyin.';
          } else if (error.code === 'invalid_email' || msg.includes('invalid email')) {
            description = 'Lütfen geçerli bir e-posta adresi girin.';
          } else if (msg.includes('network') || msg.includes('fetch')) {
            description = 'Network error: Ağ hatası. Lütfen internet bağlantınızı kontrol edin.';
          } else {
            description = `Server error: ${error.message}`;
          }
        }

        toast({
          title: 'Kayıt Başarısız',
          description: description,
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Kayıt Başarılı!',
          description: data?.session 
            ? 'Hesabınız oluşturuldu ve giriş yapıldı. Hoş geldiniz!' 
            : 'Hesabınız başarıyla oluşturuldu. Eğer e-posta onayı gerekiyorsa lütfen gelen kutunuzu kontrol edin.',
          className: 'bg-green-600 text-white',
          duration: 6000,
        });
        onOpenChange(false);
      }
    } catch (err) {
      console.error("[AUTH DEBUG] Unexpected registration error:", err);
      toast({
        title: 'Beklenmeyen Hata',
        description: 'Server error: Kayıt işlemi sırasında bir sorun oluştu.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const handlePasswordReset = async (e) => {
    e.preventDefault();
    
    const emailValidation = validateEmail(resetEmail);
    if (!emailValidation.isValid) {
      toast({ 
        title: "Geçersiz E-posta", 
        description: emailValidation.error, 
        variant: "destructive" 
      });
      return;
    }
    
    setIsSubmitting(true);
    const sanitizedEmail = sanitizeInput(resetEmail);
    const { error } = await sendPasswordResetEmail(sanitizedEmail);
    
    if (error) {
      toast({ title: "Hata", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Başarılı", description: "Şifre sıfırlama linki e-posta adresinize gönderildi. Lütfen gelen kutunuzu kontrol edin." });
      setShowForgotPassword(false);
      setResetEmail('');
    }
    setIsSubmitting(false);
  };

  const handleAgreementChange = (id) => {
    setAgreements((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderLoginContent = () => {
    if (showForgotPassword) {
      return (
        <AnimatePresence mode="wait">
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4 pt-4"
          >
            <h3 className="font-semibold text-center text-white">Parolamı Unuttum</h3>
            <p className="text-sm text-slate-400 text-center">Şifre sıfırlama linki göndereceğimiz e-posta adresinizi girin.</p>
            <form onSubmit={handlePasswordReset} className="space-y-4">
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  type="email"
                  placeholder="Email adresiniz"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="pl-10 text-white bg-slate-800 border-slate-700"
                  required
                  disabled={isSubmitting}
                />
              </div>
              <Button type="submit" className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 transition-all shadow-md" disabled={isSubmitting}>
                {isSubmitting ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Gönderiliyor...</>
                ) : "Sıfırlama Linki Gönder"}
              </Button>
              <Button variant="link" className="w-full text-slate-300 hover:text-white transition-colors" onClick={() => setShowForgotPassword(false)}>
                Giriş Ekranına Dön
              </Button>
            </form>
          </motion.div>
        </AnimatePresence>
      );
    }

    return (
      <TabsContent value="login" className="pt-1 mt-0">
        <form onSubmit={handleLogin} className="space-y-2.5">
          {/* Email field */}
          <div className="space-y-1">
            <label className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400 ml-0.5">
              E-posta
            </label>
            <div className="relative group">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5">
                <Mail className="h-3.5 w-3.5 text-slate-500 group-focus-within:text-indigo-300 transition-colors" />
              </div>
              <Input
                type="email"
                placeholder="ornek@email.com"
                value={loginData.email}
                onChange={(e) => {
                  setLoginData({ ...loginData, email: e.target.value });
                  setValidationErrors({ ...validationErrors, email: null });
                }}
                className="auth-input h-9 pl-8 pr-2.5 rounded-lg text-[13px] text-slate-100 bg-slate-950/60 border border-slate-700/70 placeholder:text-slate-600 transition-all duration-200 focus:border-indigo-500/60 focus:bg-slate-950/80 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                required
                disabled={isSubmitting}
                autoComplete="email"
              />
            </div>
            {validationErrors.email && (
              <p className="text-[10px] text-red-400 ml-0.5 flex items-center gap-1 mb-0">
                <AlertCircle className="w-3 h-3" /> {validationErrors.email}
              </p>
            )}
          </div>

          {/* Password field with show/hide */}
          <div className="space-y-1">
            <div className="flex items-center justify-between ml-0.5 mr-0.5">
              <label className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">
                Şifre
              </label>
              <button
                type="button"
                onClick={() => setShowForgotPassword(true)}
                className="text-[9px] font-semibold text-indigo-400 hover:text-indigo-300 transition-colors uppercase tracking-wider"
              >
                Unuttum
              </button>
            </div>
            <div className="relative group">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5">
                <Lock className="h-3.5 w-3.5 text-slate-500 group-focus-within:text-indigo-300 transition-colors" />
              </div>
              <Input
                type={showLoginPassword ? "text" : "password"}
                placeholder="••••••••"
                value={loginData.password}
                onChange={(e) => {
                  setLoginData({ ...loginData, password: e.target.value });
                  setValidationErrors({ ...validationErrors, password: null });
                }}
                className="auth-input h-9 pl-8 pr-9 rounded-lg text-[13px] text-slate-100 bg-slate-950/60 border border-slate-700/70 placeholder:text-slate-600 tracking-widest transition-all duration-200 focus:border-indigo-500/60 focus:bg-slate-950/80 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
                required
                disabled={isSubmitting}
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowLoginPassword(v => !v)}
                className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-500 hover:text-slate-200 transition-colors"
                tabIndex={-1}
                aria-label={showLoginPassword ? "Şifreyi gizle" : "Şifreyi göster"}
              >
                {showLoginPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            {validationErrors.password && (
              <p className="text-[10px] text-red-400 ml-0.5 flex items-center gap-1 mb-0">
                <AlertCircle className="w-3 h-3" /> {validationErrors.password}
              </p>
            )}
          </div>

          {/* Premium gradient submit */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="group relative w-full h-10 mt-1 rounded-lg overflow-hidden font-bold text-[12px] uppercase tracking-[0.14em] text-white transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <span className="absolute inset-0 bg-gradient-to-br from-indigo-500 via-violet-500 to-indigo-600 shadow-lg shadow-indigo-500/30 transition-all duration-300 group-hover:from-indigo-400 group-hover:via-violet-400 group-hover:to-indigo-500 group-hover:shadow-indigo-500/45" />
            <span className="absolute inset-0 bg-gradient-to-b from-white/15 to-transparent opacity-50 group-hover:opacity-70 transition-opacity" />
            <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
            <span className="relative flex items-center justify-center gap-1.5">
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Giriş Yapılıyor
                </>
              ) : (
                <>Giriş Yap <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" /></>
              )}
            </span>
          </button>

          {/* Switch to register + trust footer (compact: single row) */}
          <div className="pt-0.5 text-center space-y-0.5">
            <div>
              <span className="text-[10px] text-slate-500">Hesabın yok mu? </span>
              <button
                type="button"
                onClick={() => onSwitchMode('register')}
                className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 transition-colors"
              >
                Hemen üye ol
              </button>
            </div>
            <div className="flex items-center justify-center gap-1 text-[8px] font-semibold uppercase tracking-[0.16em] text-slate-600">
              <Shield className="h-2.5 w-2.5" />
              <span>256-bit SSL · Güvenli Giriş</span>
            </div>
          </div>
        </form>
      </TabsContent>
    );
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      onOpenChange(isOpen);
      if (!isOpen) {
        setShowForgotPassword(false);
        onSwitchMode('login');
      }
    }}>
      <DialogContent className="auth-dialog-ambient !block sm:max-w-[380px] p-0 h-fit !overflow-hidden bg-slate-950/95 backdrop-blur-2xl border border-indigo-500/20 shadow-[0_30px_80px_-20px_rgba(99,102,241,0.35),0_8px_30px_-5px_rgba(0,0,0,0.5)] ring-1 ring-white/5 rounded-2xl text-white z-[9999] data-[state=open]:sm:zoom-in-95 data-[state=closed]:sm:zoom-out-95">
        {/* Premium header — site logosu + welcome (compact) */}
        <DialogHeader className="px-4 pt-4 pb-2 space-y-1">
          <div className="flex items-center justify-center gap-2">
            <img src="/logo-header.webp" alt="AtisticsPicks" className="h-7 w-auto" />
            <DialogTitle className="text-[1.15rem] font-black tracking-tight bg-gradient-to-r from-white via-indigo-100 to-violet-200 bg-clip-text text-transparent leading-none">
              AtisticsPicks
            </DialogTitle>
          </div>
          <p className="text-center text-[10px] font-medium text-slate-500 tracking-wide mb-0">
            {mode === 'register' ? 'Premium tahmin platformuna katıl' : 'Devam etmek için giriş yap'}
          </p>
        </DialogHeader>

        <DialogClose className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/70 text-slate-400 opacity-80 transition-all hover:bg-slate-800 hover:text-white hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:pointer-events-none z-20">
          <X className="h-3.5 w-3.5" />
          <span className="sr-only">Kapat</span>
        </DialogClose>

        <div className="px-4 pb-4 pt-0">

        <Tabs value={mode} onValueChange={onSwitchMode} className="w-full">
          {/* No TabsList — mode is set by the button clicked in the header.
              Login button → only login form. Register button → only register form. */}

          {renderLoginContent()}

          <TabsContent value="register" className="space-y-4 pt-4">
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="space-y-3">
                <div className="relative">
                  <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Adınız Soyadınız"
                    value={registerData.name}
                    onChange={(e) => {
                      setRegisterData({ ...registerData, name: e.target.value });
                      setValidationErrors({ ...validationErrors, name: null });
                    }}
                    className="pl-10 text-white bg-slate-800 border-slate-700"
                    required
                    disabled={isSubmitting}
                  />
                  {validationErrors.name && (
                    <p className="text-xs text-red-400 mt-1">{validationErrors.name}</p>
                  )}
                </div>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="email"
                    placeholder="Email adresiniz"
                    value={registerData.email}
                    onChange={(e) => {
                      setRegisterData({ ...registerData, email: e.target.value });
                      setValidationErrors({ ...validationErrors, email: null });
                    }}
                    className="pl-10 text-white bg-slate-800 border-slate-700"
                    required
                    disabled={isSubmitting}
                  />
                  {validationErrors.email && (
                    <p className="text-xs text-red-400 mt-1">{validationErrors.email}</p>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="password"
                    placeholder="Şifreniz (En az 6 karakter)"
                    value={registerData.password}
                    onChange={(e) => {
                      setRegisterData({ ...registerData, password: e.target.value });
                      setValidationErrors({ ...validationErrors, password: null });
                    }}
                    className="pl-10 text-white bg-slate-800 border-slate-700"
                    required
                    minLength={6}
                    disabled={isSubmitting}
                  />
                  {validationErrors.password && (
                    <p className="text-xs text-red-400 mt-1">{validationErrors.password}</p>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="password"
                    placeholder="Şifrenizi Tekrar Girin"
                    value={registerData.confirmPassword}
                    onChange={(e) => {
                      setRegisterData({ ...registerData, confirmPassword: e.target.value });
                      setValidationErrors({ ...validationErrors, confirmPassword: null });
                    }}
                    className="pl-10 text-white bg-slate-800 border-slate-700"
                    required
                    minLength={6}
                    disabled={isSubmitting}
                  />
                  {validationErrors.confirmPassword && (
                    <p className="text-xs text-red-400 mt-1">{validationErrors.confirmPassword}</p>
                  )}
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <h3 className="text-sm font-medium text-yellow-400 flex items-center">
                  <AlertCircle className="h-4 w-4 mr-2 text-yellow-400" />
                  Yasal Uyarılar ve Üyelik Koşulları
                </h3>
                <Accordion type="multiple" className="w-full rounded-md border border-slate-700">
                  {legalNotices.map((notice) => (
                    <AccordionItem value={notice.id} key={notice.id} className="border-b border-slate-700 last:border-0">
                      <AccordionTrigger className="text-slate-200 px-3 hover:bg-slate-800/50">{notice.title}</AccordionTrigger>
                      <AccordionContent className="px-3 pb-3">
                        <p className="text-xs whitespace-pre-line text-slate-400">{notice.content}</p>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
                {legalNotices.map((notice) => (
                  <div key={`${notice.id}-check`} className="flex items-center space-x-2">
                    <Checkbox
                      id={`${notice.id}-checkbox`}
                      checked={agreements[notice.id]}
                      onCheckedChange={() => handleAgreementChange(notice.id)}
                      className="border-slate-500 data-[state=checked]:bg-green-500 data-[state=checked]:border-green-500"
                      disabled={isSubmitting}
                    />
                    <label
                      htmlFor={`${notice.id}-checkbox`}
                      className="text-xs font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 text-slate-300 cursor-pointer"
                    >
                      "{notice.title}" başlıklı uyarıyı okudum ve kabul ediyorum.
                    </label>
                  </div>
                ))}
              </div>

              <Button 
                type="submit" 
                className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white cursor-pointer transition-all shadow-md"
                disabled={!allAgreed || isSubmitting}
              >
                {isSubmitting ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Kayıt Olunuyor...</>
                ) : "Kayıt Ol & 1 Ücretsiz Ticket Kazan!"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
