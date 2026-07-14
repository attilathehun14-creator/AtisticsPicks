
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from "@/components/ui/button";
import { LogOut, Ticket, Loader2, LayoutDashboard, User, Bell } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useTicketBalance } from '@/hooks/useTicketBalance';
import { useToast } from "@/components/ui/use-toast";
import { useSecureText } from '@/lib/xssProtection.jsx';
import { useNotifications } from '@/contexts/NotificationsContext.jsx';
import Notifications from '@/components/Notifications.jsx';

function UserMenu() {
  const { user, profile, logout, isLoading } = useAuth();
  const { balance: ticketCount } = useTicketBalance();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const menuRef = useRef(null);
  const { notifications, fetchNotifications, markNotificationsAsRead, deleteNotification, clearNotifications } = useNotifications();
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  // Sanitize display name using XSS protection hook
  const rawDisplayName = profile?.name || user?.user_metadata?.name || user?.email?.split('@')[0] || 'Kullanıcı';
  const displayName = useSecureText(rawDisplayName);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    
    try {
      await logout(); 
      toast({
        title: "Çıkış Yapıldı",
        description: "Başarıyla çıkış yaptınız.",
      });
    } catch (error) {
      console.error('Logout completed with errors (handled gracefully):', error);
      toast({
        title: "Bilgi",
        description: "Oturum sonlandırılırken bazı veriler güvenle temizlendi.",
      });
    } finally {
      setIsLoggingOut(false);
      navigate('/');
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-10 px-4">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div ref={menuRef} className="relative flex items-center bg-slate-800/60 border border-slate-700 rounded-full py-1.5 px-2 md:px-3 shadow-sm backdrop-blur-sm space-x-2 md:space-x-3 transition-all hover:bg-slate-800/80">
      <div className="text-sm font-medium text-white truncate max-w-[100px] md:max-w-[150px] pl-1" title={displayName}>
        {displayName}
      </div>

      <div className="w-px h-4 bg-slate-600 hidden sm:block"></div>

      <div 
        onClick={() => navigate('/ticket-paketleri')}
        className="flex items-center space-x-1.5 cursor-pointer hover:bg-slate-700/50 px-2 py-1 rounded-full transition-colors"
        title="Bakiye / Ticket Yükle"
      >
        <Ticket className="h-4 w-4 text-amber-400" />
        <span className="text-sm font-bold text-white">{ticketCount}</span>
      </div>

      <div className="w-px h-4 bg-slate-600 hidden sm:block"></div>

      <button
        type="button"
        onClick={() => {
          setShowNotifications((v) => !v);
          fetchNotifications();
        }}
        className={`relative flex items-center justify-center h-7 w-7 rounded-full hover:bg-slate-700/50 transition-colors ${unreadCount > 0 ? 'notification-bell-attention' : ''}`}
        title="Bildirimler"
      >
        <Bell className="h-4 w-4 text-slate-300" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-red-500" />
        )}
      </button>

      {/* Admin shortcut — only shown to admin role */}
      {profile?.role === 'admin' ? (
        <div
          onClick={() => navigate('/admin')}
          className="flex items-center space-x-1 cursor-pointer hover:bg-blue-600/20 px-2 py-1 rounded-full transition-colors"
          title="Admin Paneli"
        >
          <LayoutDashboard className="h-4 w-4 text-blue-400" />
          <span className="text-xs font-semibold text-blue-400 hidden md:block">Admin</span>
        </div>
      ) : (
        <div
          onClick={() => navigate('/profil')}
          className="flex items-center space-x-1 cursor-pointer hover:bg-slate-700/50 px-2 py-1 rounded-full transition-colors"
          title="Profilim"
        >
          <User className="h-4 w-4 text-slate-400" />
        </div>
      )}

      <div className="w-px h-4 bg-slate-600"></div>

      <Button 
        variant="ghost" 
        size="sm" 
        onClick={handleLogout}
        disabled={isLoggingOut}
        className="h-7 px-2 text-slate-300 hover:text-red-400 hover:bg-red-400/10 rounded-full transition-colors disabled:opacity-50"
        title="Çıkış Yap"
      >
        {isLoggingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
      </Button>

      {showNotifications && (
        <Notifications
          notifications={notifications}
          onMarkAsRead={markNotificationsAsRead}
          onDelete={(id) => deleteNotification(id)}
          onDeleteAll={() => {
            notifications.forEach((n) => deleteNotification(n.id));
            clearNotifications();
          }}
          onClose={() => setShowNotifications(false)}
        />
      )}
    </div>
  );
}

export default UserMenu;
