import React, { useState } from 'react';
import {
  Wifi,
  QrCode,
  CheckCircle2,
  AlertOctagon,
  RotateCw,
  Sparkles,
  Building2,
  GraduationCap,
  User,
} from 'lucide-react';
import { Student, Card } from '../types/database';
import { dataService } from '../services/dataService';

interface DigitalCardProps {
  student: Student;
  card?: Card;
}

export const DigitalCard: React.FC<DigitalCardProps> = ({ student, card }) => {
  const [flipped, setFlipped] = useState(false);

  const isActive = card ? card.status === 'ACTIVE' : student.status === 'ACTIVE';

  // Read custom photo uploaded via Akun tab, or fallback to student.photo_url (ignoring unsplash female placeholders)
  const customPhoto = dataService.getCustomStudentPhoto(student.id);
  const currentPhoto =
    customPhoto ||
    (student.photo_url && !student.photo_url.includes('unsplash')
      ? student.photo_url
      : null);

  return (
    <div className="w-full perspective-1000 my-1">
      <div
        onClick={() => setFlipped(!flipped)}
        className="relative cursor-pointer transition-all duration-500 transform-style-3d group"
        title="Ketuk untuk membalik kartu (Barcode & UID)"
      >
        {!flipped ? (
          /* FRONT SIDE */
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-stone-900 p-5 text-white shadow-xl shadow-emerald-950/20 border border-emerald-500/30">
            {/* Islamic geometric pattern watermark */}
            <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#34d399_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />
            <div className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-emerald-500/10 blur-2xl pointer-events-none" />
            <div className="absolute -left-10 -bottom-10 w-40 h-40 rounded-full bg-amber-500/10 blur-xl pointer-events-none" />

            {/* Header: Pesantren Name & RFID Wave */}
            <div className="flex items-center justify-between relative z-10 mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-700/80 border border-emerald-400/40 flex items-center justify-center text-amber-300 font-bold text-xs shadow-inner">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold tracking-wider text-emerald-200 uppercase">
                    MY SANTRI DIGITAL
                  </h4>
                  <p className="text-[10px] text-emerald-300 font-semibold tracking-wide">
                    NUHA PABEDILAN-BABAKAN
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Wifi className="w-4 h-4 text-emerald-300 rotate-90" />
                <span className="text-[10px] font-mono tracking-widest text-emerald-300/80 font-bold">
                  RFID SMART
                </span>
              </div>
            </div>

            {/* Body: Chip & Photo & Info */}
            <div className="flex items-center gap-4 relative z-10 my-2">
              {/* Photo with golden ring */}
              <div className="relative shrink-0">
                {currentPhoto ? (
                  <img
                    src={currentPhoto}
                    alt={student.full_name}
                    className="w-16 h-16 rounded-xl object-cover ring-2 ring-amber-400/80 shadow-md"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-emerald-950 via-stone-900 to-emerald-900 border border-emerald-500/50 ring-2 ring-amber-400/80 flex items-center justify-center text-emerald-300 shadow-md">
                    <User className="w-8 h-8 text-emerald-300" />
                  </div>
                )}

                {/* Status indicator */}
                <div
                  className={`absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold flex items-center gap-0.5 ${
                    isActive ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                  }`}
                >
                  {isActive ? <CheckCircle2 className="w-2.5 h-2.5" /> : <AlertOctagon className="w-2.5 h-2.5" />}
                  <span>{isActive ? 'AKTIF' : 'DIBLOKIR'}</span>
                </div>
              </div>

              {/* Student Identification Details */}
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-emerald-300 font-mono flex items-center gap-1">
                  <span>NIS:</span>
                  <span className="font-bold text-amber-300 tracking-wider">{student.nis}</span>
                </p>

                <h3 className="font-extrabold text-base text-white truncate drop-shadow-xs">
                  {student.full_name}
                </h3>

                <div className="mt-1 space-y-0.5 text-[11px] text-emerald-100/90">
                  <div className="flex items-center gap-1.5 truncate">
                    <GraduationCap className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">{student.class_room}</span>
                  </div>
                  <div className="flex items-center gap-1.5 truncate">
                    <Building2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="truncate">{student.dorm_room}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer of Card: Chip visual & flip hint */}
            <div className="flex items-center justify-between border-t border-emerald-700/50 pt-2.5 mt-2 text-[10px] text-emerald-200/80 relative z-10">
              <div className="flex items-center gap-2">
                {/* Chip graphic */}
                <div className="w-7 h-5 rounded bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 border border-amber-600 shadow-inner flex items-center justify-center">
                  <div className="w-4 h-2.5 border border-amber-800/40 rounded-xs" />
                </div>
                <span className="font-mono text-[10px] text-emerald-300">
                  UID: {card?.card_uid || '8C4F12A0'}
                </span>
              </div>

              <div className="flex items-center gap-1 text-emerald-300/90 group-hover:text-amber-300 transition">
                <RotateCw className="w-3 h-3" />
                <span>Ketuk Kartu</span>
              </div>
            </div>
          </div>
        ) : (
          /* BACK SIDE OF CARD (Barcode & Verification) */
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-stone-900 via-stone-800 to-emerald-950 p-5 text-white shadow-xl shadow-stone-950/30 border border-amber-500/30">
            <div className="flex items-center justify-between pb-2 border-b border-stone-700">
              <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                Verifikasi Barcode & RFID
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setFlipped(false);
                }}
                className="text-stone-400 hover:text-white text-xs flex items-center gap-1 bg-stone-800 px-2 py-0.5 rounded-lg"
              >
                <RotateCw className="w-3 h-3" />
                <span>Balik</span>
              </button>
            </div>

            <div className="my-3 flex flex-col items-center justify-center bg-white p-3 rounded-xl shadow-inner">
              {/* Simulated Barcode */}
              <div className="flex items-center justify-center gap-0.5 h-12 w-full px-2 overflow-hidden">
                {Array.from({ length: 48 }).map((_, i) => {
                  const widths = [1, 2, 3, 2, 4, 1, 2, 3];
                  const w = widths[i % widths.length];
                  return (
                    <div
                      key={i}
                      style={{ width: `${w}px` }}
                      className={`h-full ${i % 7 === 0 ? 'bg-transparent' : 'bg-black'}`}
                    />
                  );
                })}
              </div>
              <div className="font-mono text-stone-800 text-xs font-bold tracking-widest mt-1">
                {student.nis}-{card?.card_uid || '8C4F12A0'}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] bg-stone-800/80 p-2.5 rounded-xl border border-stone-700">
              <div>
                <span className="text-stone-400 block text-[10px]">Kode Kartu Fisik:</span>
                <span className="font-mono font-bold text-amber-300">{card?.card_uid || '8C4F12A0'}</span>
              </div>
              <div>
                <span className="text-stone-400 block text-[10px]">Pondok Pesantren:</span>
                <span className="font-semibold text-emerald-400 truncate block">
                  NUHA PABEDILAN-BABAKAN
                </span>
              </div>
            </div>

            <p className="text-[10px] text-center text-stone-400 mt-2">
              Gunakan barcode atau tap RFID pada mesin kasir POS kantin pesantren.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
