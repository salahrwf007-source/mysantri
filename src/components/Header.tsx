import React, { useState } from 'react';
import { Bell, ChevronDown, Check, UserPlus, ShieldCheck, Wifi, WifiOff, User } from 'lucide-react';
import { Student } from '../types/database';
import { dataService } from '../services/dataService';

interface HeaderProps {
  students: Student[];
  selectedStudent: Student | null;
  onSelectStudent: (student: Student) => void;
  onOpenLinkChild: () => void;
  onOpenNotifications: () => void;
  unreadNotifsCount: number;
  isSupabaseConnected: boolean;
  isDropdownOpen?: boolean;
  onDropdownOpenChange?: (open: boolean) => void;
}

export const Header: React.FC<HeaderProps> = ({
  students,
  selectedStudent,
  onSelectStudent,
  onOpenLinkChild,
  onOpenNotifications,
  unreadNotifsCount,
  isSupabaseConnected: _isSupabaseConnected,
  isDropdownOpen,
  onDropdownOpenChange,
}) => {
  const [internalDropdownOpen, setInternalDropdownOpen] = useState(false);
  const dropdownOpen = isDropdownOpen !== undefined ? isDropdownOpen : internalDropdownOpen;
  const setDropdownOpen = (val: boolean) => {
    setInternalDropdownOpen(val);
    onDropdownOpenChange?.(val);
  };

  return (
    <header className="sticky top-0 z-40 bg-emerald-900 text-white shadow-md">
      {/* Top micro bar: Pesantren Identity & Status */}
      <div className="flex items-center justify-between px-4 py-1.5 bg-emerald-950/70 text-[11px] font-medium border-b border-emerald-800/60">
        <div className="flex items-center gap-1.5 text-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          <span className="font-bold tracking-wide">NUHA PABEDILAN-BABAKAN</span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-300">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
          <span className="text-[10px] font-semibold uppercase tracking-wider">MY SANTRI</span>
        </div>
      </div>

      {/* Main Bar: Child Selector & Notification Bell */}
      <div className="px-4 py-3 flex items-center justify-between gap-3">
        {/* Child Selector Dropdown */}
        <div className="relative flex-1">
          {selectedStudent ? (
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-2.5 bg-emerald-800/80 hover:bg-emerald-800 border border-emerald-700/60 rounded-xl px-3 py-2 w-full text-left transition active:scale-[0.99]"
            >
              {/* Student Avatar */}
              <div className="relative shrink-0">
                {(() => {
                  const customPhoto = dataService.getCustomStudentPhoto(selectedStudent.id);
                  const photo =
                    customPhoto ||
                    (selectedStudent.photo_url && !selectedStudent.photo_url.includes('unsplash')
                      ? selectedStudent.photo_url
                      : null);

                  return photo ? (
                    <img
                      src={photo}
                      alt={selectedStudent.full_name}
                      className="w-9 h-9 rounded-full object-cover ring-2 ring-emerald-400/50"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-emerald-950 text-emerald-300 flex items-center justify-center ring-2 ring-emerald-400/50">
                      <User className="w-5 h-5 text-emerald-300" />
                    </div>
                  );
                })()}
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-emerald-900" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-emerald-300 font-medium">Santri:</span>
                  <span className="text-[10px] bg-emerald-700/70 text-emerald-200 px-1.5 py-0.2 rounded font-mono">
                    {selectedStudent.nis}
                  </span>
                </div>
                <div className="font-bold text-sm text-white truncate leading-tight">
                  {selectedStudent.full_name}
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-emerald-300 transition-transform duration-200 ${
                  dropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          ) : (
            <button
              onClick={onOpenLinkChild}
              className="flex items-center justify-between w-full bg-emerald-800/80 border border-emerald-600/50 rounded-xl px-3 py-2 text-left"
            >
              <span className="text-sm font-semibold text-white">Tautkan Data Anak</span>
              <UserPlus className="w-4 h-4 text-emerald-300" />
            </button>
          )}

          {/* Child Selection Dropdown Menu */}
          {dropdownOpen && (
            <div
              className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs"
              onClick={() => setDropdownOpen(false)}
            >
              <div
                className="absolute top-16 left-4 right-4 max-w-sm mx-auto bg-stone-900 border border-emerald-800 rounded-2xl shadow-2xl overflow-hidden p-2 text-stone-100 animate-in fade-in zoom-in-95 duration-150"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-3 py-2 border-b border-stone-800 flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                    Pilih Santri Terhubung ({students.length})
                  </span>
                  <span className="text-[10px] text-stone-400">Multi-Anak</span>
                </div>

                <div className="max-h-60 overflow-y-auto divide-y divide-stone-800/60 my-1">
                  {students.map((student) => {
                    const isSelected = selectedStudent?.id === student.id;
                    return (
                      <button
                        key={student.id}
                        onClick={() => {
                          onSelectStudent(student);
                          setDropdownOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition ${
                          isSelected ? 'bg-emerald-900/60 text-white' : 'hover:bg-stone-800 text-stone-200'
                        }`}
                      >
                        {(() => {
                          const customPhoto = dataService.getCustomStudentPhoto(student.id);
                          const photo =
                            customPhoto ||
                            (student.photo_url && !student.photo_url.includes('unsplash')
                              ? student.photo_url
                              : null);

                          return photo ? (
                            <img
                              src={photo}
                              alt={student.full_name}
                              className="w-10 h-10 rounded-full object-cover ring-2 ring-emerald-500/40"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-emerald-950 text-emerald-300 flex items-center justify-center ring-2 ring-emerald-500/40 shrink-0">
                              <User className="w-5 h-5 text-emerald-300" />
                            </div>
                          );
                        })()}
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm truncate">{student.full_name}</p>
                          <p className="text-xs text-stone-400">
                            NIS: {student.nis} • {student.class_room}
                          </p>
                          <p className="text-xs text-emerald-400 font-mono mt-0.5">
                            Saldo: Rp {student.balance.toLocaleString('id-ID')}
                          </p>
                        </div>
                        {isSelected && <Check className="w-5 h-5 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-stone-800 mt-1">
                  <button
                    onClick={() => {
                      setDropdownOpen(false);
                      onOpenLinkChild();
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-700/80 hover:bg-emerald-700 text-white font-medium text-xs transition"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>+ Tautkan Santri Lain (Anak ke-2, dll)</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Realtime Notification Bell */}
        <button
          onClick={onOpenNotifications}
          className="relative p-2.5 rounded-xl bg-emerald-800/80 hover:bg-emerald-800 text-emerald-200 hover:text-white transition active:scale-95 border border-emerald-700/60 shrink-0"
          aria-label="Pemberitahuan Aktivitas Santri"
        >
          <Bell className="w-5 h-5" />
          {unreadNotifsCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-amber-500 text-stone-950 font-extrabold text-[11px] rounded-full min-w-4.5 h-4.5 flex items-center justify-center px-1 ring-2 ring-emerald-950 shadow-sm animate-bounce">
              {unreadNotifsCount > 9 ? '9+' : unreadNotifsCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
};
