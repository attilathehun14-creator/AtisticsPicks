import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useSessionTimeout } from '@/hooks/useSessionTimeout';
import { Loader2 } from 'lucide-react';
import { useToast } from "@/components/ui/use-toast";
import { supabase } from '@/lib/supabaseClient';

export default function ProtectedRoute({ children }) {
  const { user, profile, isLoading, showLogin, hasActiveForumAccess, logout } = useAuth();
  const { isExpired, isChecking } = useSessionTimeout();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isHandlingInvalidSession, setIsHandlingInvalidSession] = useState(false);

  useEffect(() => {
    if (isLoading || isChecking || isHandlingInvalidSession) {
      return; 
    }

    if (isExpired) {
      const handleTimeout = async () => {
        setIsHandlingInvalidSession(true);
        try {
          if (logout) {
            await logout();
          } else {
            await supabase.auth.signOut();
          }
        } catch (e) {
          console.error("Logout error on session timeout:", e);
        } finally {
          toast({
            title: "Oturum Süresi Doldu",
            description: "Güvenliğiniz için lütfen tekrar giriş yapın (24 saat kuralı).",
            variant: "destructive",
          });
          showLogin();
          navigate('/');
        }
      };
      handleTimeout();
      return;
    }

    // Check for missing profile/deleted user scenarios — only act if user is also absent
    if (!user && !profile) {
      showLogin();
      navigate('/');
      return;
    }

    if (!hasActiveForumAccess && window.location.pathname.includes('/forum')) {
       toast({
        title: "Erişim Gerekli",
        description: "Bu sayfayı görüntülemek için VIP erişiminizin olması gerekir.",
        variant: "destructive",
      });
      navigate('/');
    }
  }, [profile, isLoading, isChecking, isExpired, hasActiveForumAccess, navigate, showLogin, toast, logout, isHandlingInvalidSession]);

  if (isLoading || isChecking || isHandlingInvalidSession) {
    return (
      <div className="flex justify-center items-center h-screen">
        <Loader2 className="h-16 w-16 animate-spin text-green-400" />
      </div>
    );
  }
  
  if (user && !isExpired) {
    return children;
  }

  return (
    <div className="flex justify-center items-center h-screen">
      <Loader2 className="h-16 w-16 animate-spin text-purple-400" />
    </div>
  );
}