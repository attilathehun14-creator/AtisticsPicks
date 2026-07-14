
import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Button } from './ui/button';
import { Menu, X, LogIn, UserPlus, Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import UserMenu from '@/components/UserMenu';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { sanitizeInput } from '@/lib/xssProtection.jsx';

const navLinkClasses = "flex items-center px-1.5 py-1.5 text-[11px] font-normal rounded-md transition-colors relative group whitespace-nowrap";
const activeNavLinkClasses = "bg-slate-700 text-white font-medium";
const inactiveNavLinkClasses = "text-slate-400 hover:bg-slate-700/50 hover:text-white";

const NavItem = ({ to, isExternal = false, children, onClick, badge }) => {
  // Sanitize badge text if present
  const safeBadge = badge ? sanitizeInput(badge) : null;
  
  if (isExternal) {
    return (
      <a
        href={to}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        className={`${navLinkClasses} ${inactiveNavLinkClasses}`}
      >
        {children}
        {safeBadge && (
          <Badge className="ml-1 bg-red-600 hover:bg-red-700 text-[8px] px-1 py-0 h-3.5 border-none">
            {safeBadge}
          </Badge>
        )}
      </a>
    );
  }
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) => `${navLinkClasses} ${isActive ? activeNavLinkClasses : inactiveNavLinkClasses}`}
    >
      {children}
      {safeBadge && (
          <Badge className="ml-1 bg-red-600 hover:bg-red-700 text-[8px] px-1 py-0 h-3.5 border-none">
            {safeBadge}
          </Badge>
        )}
    </NavLink>
  );
};

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { user, isLoading, showLogin } = useAuth();
  const { t } = useTranslation();

  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);
  const closeMenu = () => setIsMenuOpen(false);

  const navItems = [
    { to: "/", label: 'Ana Sayfa' },
    { to: "/kose-yazilari", label: 'Köşe Yazıları' },
    { to: "/tuttolig", label: 'Tuttolig' },
    { to: "/ticket-paketleri", label: 'Ticket Paketleri' },
    { to: "/ticket-nedir", label: 'Ticket Nedir?' },
    { to: "/xstakesistemi", label: 'X Stake Sistemi' },
    { to: "/sponsorluk", label: 'Sponsorluk' }
    // Not: "Atilla Arda Bora Kimdir" linki kasıtlı olarak üst menüde YOK —
    // küçük ekranda navbar taşıyordu. Sadece Footer'da tutuluyor.
  ];

  return (
    <header className="bg-slate-900/90 backdrop-blur-xl sticky top-0 z-[100] border-b border-slate-800 shadow-sm">
      <div className="container mx-auto px-4 relative">
        <div className="grid h-16 w-full grid-cols-[1fr_auto_1fr] items-center gap-3">
          
          {/* Left - Logo */}
          <Link to="/" className="flex items-center space-x-2 justify-self-start z-10 transition-transform hover:scale-105 min-w-0">
            <img
              src="/logo-header.webp"
              alt="AtisticsPicks Logo"
              width="32"
              height="32"
              decoding="async"
              className="h-8 w-auto"
            />
            <span className="text-xl font-bold bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent tracking-tighter hidden sm:block">
              AtisticsPicks
            </span>
          </Link>

          {/* Center - Navigation (Desktop only) */}
          <nav className="hidden xl:flex items-center justify-center space-x-1 z-10">
            {navItems.map(item => (
              <NavItem key={item.label} to={item.to} isExternal={item.isExternal} badge={item.badge}>
                <span>{item.label}</span>
                {item.icon}
              </NavItem>
            ))}
          </nav>

          {/* Right - Authentication Buttons / User Menu (Desktop) */}
          <div className="desktop-auth-container justify-self-end flex items-center gap-2">
            {isLoading ? (
               <Loader2 className="w-5 h-5 text-slate-400 animate-spin" />
            ) : user ? (
              <UserMenu />
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => showLogin('login')} className="auth-btn-hover text-slate-300 hover:text-white hover:bg-slate-800 transition-transform hover:scale-105 active:scale-95">
                  <LogIn className="w-4 h-4 mr-2" /> {t('header.login')}
                </Button>
                <Button variant="default" size="sm" onClick={() => showLogin('register')} className="auth-btn-hover bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white shadow-md transition-transform hover:scale-105 active:scale-95">
                  <UserPlus className="w-4 h-4 mr-2" /> {t('header.register')}
                </Button>
              </>
            )}
          </div>

          {/* Right - Mobile Menu Trigger */}
          <div className="mobile-menu-trigger items-center justify-self-end flex gap-2">
             {user && !isLoading && <div className="mr-2"><UserMenu /></div>}
             <Button variant="ghost" size="icon" onClick={toggleMenu} className="hover:bg-slate-800 text-slate-300">
                {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
             </Button>
          </div>

        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {isMenuOpen && (
        <div className="lg:hidden bg-slate-900 border-t border-slate-800 overflow-hidden">
          <nav className="container mx-auto px-4 py-4 flex flex-col space-y-2">
            {navItems.map(item => (
              <NavItem key={item.label} to={item.to} isExternal={item.isExternal} onClick={closeMenu} badge={item.badge}>
                <span>{item.label}</span>
                {item.icon}
              </NavItem>
            ))}
            
            {/* Mobile Auth Buttons Stacked Vertically */}
            {!user && !isLoading && (
              <div className="mobile-auth-container pt-2 border-t border-slate-800">
                <Button variant="ghost" className="w-full justify-center bg-slate-800/50 hover:bg-slate-800 text-slate-200" onClick={() => { showLogin('login'); closeMenu(); }}>
                  <LogIn className="w-4 h-4 mr-2" /> {t('header.login')}
                </Button>
                <Button variant="default" className="w-full justify-center bg-blue-600 hover:bg-blue-500 text-white mt-2" onClick={() => { showLogin('register'); closeMenu(); }}>
                  <UserPlus className="w-4 h-4 mr-2" /> {t('header.register')}
                </Button>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
