'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';
import { 
  LayoutDashboard, 
  ChefHat, 
  QrCode, 
  Utensils, 
  LogOut, 
  Menu as MenuIcon, 
  X,
  CreditCard,
  User as UserIcon,
  Store
} from 'lucide-react';
import Link from 'next/link';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout, isAuthenticated, isLoading } = useAuthStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        router.push('/login');
      } else if (user) {
        const roleUpper = user.role.toUpperCase();
        // Chef cannot access any page under /dashboard
        if (roleUpper === 'CHEF' && pathname.startsWith('/dashboard')) {
          router.push('/kitchen');
        }
        // Cashier/Waiter cannot access overview (/dashboard) or menu config (/dashboard/menu)
        else if (roleUpper === 'CASHIER' || roleUpper === 'WAITER') {
          if (pathname === '/dashboard' || pathname.startsWith('/dashboard/menu')) {
            router.push('/dashboard/tables');
          }
        }
      }
    }
  }, [isAuthenticated, isLoading, user, pathname, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-white">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-500 border-t-transparent" />
          <p className="text-zinc-400 text-sm">Authenticating...</p>
        </div>
      </div>
    );
  }

  const navItems = [
    { name: 'Overview', href: '/dashboard', icon: LayoutDashboard, roles: ['OWNER', 'MANAGER'] },
    { name: 'POS Billing', href: '/pos', icon: CreditCard, roles: ['OWNER', 'MANAGER', 'CASHIER', 'WAITER'] },
    { name: 'Kitchen Feed', href: '/kitchen', icon: ChefHat, roles: ['OWNER', 'MANAGER', 'CASHIER', 'WAITER', 'CHEF'] },
    { name: 'Menu Config', href: '/dashboard/menu', icon: Utensils, roles: ['OWNER', 'MANAGER'] },
    { name: 'Table Layout', href: '/dashboard/tables', icon: QrCode, roles: ['OWNER', 'MANAGER', 'CASHIER', 'WAITER'] },
  ];

  const filteredNavItems = navItems.filter(item => 
    item.roles.map(r => r.toUpperCase()).includes(user?.role?.toUpperCase() || '')
  );

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <div className="flex min-h-screen bg-zinc-950 text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-zinc-800 bg-zinc-900/40 backdrop-blur-xl">
        <div className="flex flex-col flex-1 min-h-0">
          {/* Brand header */}
          <div className="flex items-center h-16 px-6 border-b border-zinc-800 gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500">
              <Store className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-white tracking-wide">RestroOS</h1>
              <p className="text-[10px] text-zinc-500 font-medium">Spice Garden</p>
            </div>
          </div>

          {/* Nav items */}
          <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
            {filteredNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-150 gap-3 ${
                    isActive
                      ? 'bg-violet-600/10 text-violet-400 border border-violet-500/20'
                      : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className={`h-5 w-5 ${isActive ? 'text-violet-400' : 'text-zinc-400'}`} />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          {/* User footer */}
          <div className="p-4 border-t border-zinc-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-zinc-800 flex items-center justify-center border border-zinc-700">
                <UserIcon className="h-4 w-4 text-zinc-400" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{user?.full_name}</p>
                <p className="text-[10px] text-zinc-500 font-medium truncate">{user?.role}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 text-zinc-500 hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-colors cursor-pointer"
              title="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between h-16 px-6 bg-zinc-900 border-b border-zinc-800 w-full fixed top-0 z-40">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-500">
            <Store className="h-4 w-4 text-white" />
          </div>
          <span className="font-bold text-sm text-white">RestroOS</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
        >
          {mobileMenuOpen ? <X className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-30 flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative flex flex-col w-64 max-w-xs bg-zinc-900 border-r border-zinc-850 pt-20 pb-4 h-full z-40">
            <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
              {filteredNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all gap-3 ${
                      isActive
                        ? 'bg-violet-600/10 text-violet-400 border border-violet-500/20'
                        : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-white border border-transparent'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {item.name}
                  </Link>
                );
              })}
            </nav>
            <div className="px-4 py-4 border-t border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-zinc-800 flex items-center justify-center">
                  <UserIcon className="h-4 w-4 text-zinc-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{user?.full_name}</p>
                  <p className="text-[10px] text-zinc-500 truncate">{user?.role}</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 text-zinc-500 hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen pt-16 md:pt-0">
        <main className="flex-1 p-6 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
