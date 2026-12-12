import React from 'react';
import { Home, ShoppingBag, ArrowLeftRight, ShieldAlert, User } from 'lucide-react';

export type NavTab = 'dashboard' | 'transactions' | 'ledger' | 'fines' | 'account';

interface BottomNavProps {
  currentTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  finesCount?: number;
}

interface TabItem {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onChangeTab, finesCount = 0 }) => {
  const tabs: TabItem[] = [
    { id: 'dashboard', label: 'Beranda', icon: Home },
    { id: 'transactions', label: 'Belanja', icon: ShoppingBag },
    { id: 'ledger', label: 'Mutasi', icon: ArrowLeftRight },
    { id: 'fines', label: 'Kedisiplinan', icon: ShieldAlert, badge: finesCount > 0 ? finesCount : undefined },
    { id: 'account', label: 'Akun', icon: User },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200/80 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-md mx-auto flex items-center justify-around px-2 py-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id as NavTab)}
              className={`relative flex flex-col items-center justify-center flex-1 py-1.5 px-1 rounded-xl transition duration-150 active:scale-95 ${
                isActive ? 'text-emerald-700 font-bold' : 'text-stone-500 hover:text-stone-800 font-medium'
              }`}
            >
              <div className="relative">
                <div
                  className={`p-1 rounded-xl transition-all ${
                    isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-transparent'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
                </div>
                {tab.badge && (
                  <span className="absolute -top-1 -right-1.5 bg-rose-500 text-white text-[10px] font-bold rounded-full h-4 min-w-4 px-1 flex items-center justify-center shadow-xs">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className={`text-[11px] mt-0.5 tracking-tight ${isActive ? 'text-emerald-800 font-semibold' : 'text-stone-600'}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
