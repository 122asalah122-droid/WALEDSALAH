import React from 'react';
import {
  Zap,
  Coins,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  PlayCircle,
  Crown,
  Flag,
} from 'lucide-react';
import { Language } from '../types/game';

const REWARDED_AD_URL = 'https://arwf.org/4/0ba829e164fc4dd7345e425abd534ee8';

interface RevivalModalProps {
  isOpen: boolean;
  lang: Language;
  currentPoints: number;
  revivalCost: number;
  currentLevel: number;
  isVip?: boolean;
  onRevive: () => void;
  onReviveWithAd: () => void;
  onEndGame: () => void;
  onReturnToMainMenu: () => void;
}

export const RevivalModal: React.FC<RevivalModalProps> = ({
  isOpen,
  lang,
  currentPoints,
  revivalCost,
  currentLevel,
  isVip = false,
  onRevive,
  onReviveWithAd,
  onEndGame,
  onReturnToMainMenu,
}) => {
  if (!isOpen) return null;

  const canAfford = currentPoints >= revivalCost;

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-3 sm:p-5 animate-fadeIn">
      <div className="bg-slate-900 border-2 border-rose-500/60 rounded-3xl max-w-md w-full p-5 sm:p-7 shadow-2xl space-y-5 text-center relative overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <button
            onClick={onReturnToMainMenu}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 text-amber-400 hover:text-amber-300 border border-slate-700/80 font-bold text-xs shadow-md transition-all active:scale-95"
          >
            {lang === 'ar' ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            <span>{lang === 'ar' ? 'القائمة الرئيسية' : 'Main Menu'}</span>
          </button>

          <span className="text-[11px] font-bold text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-full border border-rose-500/20">
            {lang === 'ar' ? 'خسارة المحاولة' : 'Round Lost'}
          </span>
        </div>

        {/* Icon */}
        <div className="relative w-16 h-16 mx-auto rounded-2xl bg-rose-500/10 border-2 border-rose-500 flex items-center justify-center text-rose-400 shadow-lg">
          <AlertTriangle className="w-8 h-8" />
        </div>

        {/* Title & Explanation */}
        <div className="space-y-1.5">
          <h3 className="text-xl sm:text-2xl font-black text-rose-400">
            {lang === 'ar' ? 'خسرت المحاولة!' : 'Incorrect Answer!'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {isVip
              ? lang === 'ar'
                ? `توقف السؤال رقم ${currentLevel}. بصفتك مشترك VIP يمكنك إكمال اللعب مجاناً ومباشرة بدون أي إعلانات!`
                : `Paused at Question #${currentLevel}. As a VIP member, continue immediately for free with zero ads!`
              : lang === 'ar'
              ? `توقف السؤال رقم ${currentLevel}. يمكنك مشاهدة إعلان المكافأة للمواصلة مجاناً أو استخدام ${revivalCost} نقطة من رصيدك!`
              : `Paused at Question #${currentLevel}. Watch the rewarded ad to continue free or spend ${revivalCost} points!`}
          </p>
        </div>

        {/* Points Balance */}
        <div className="flex items-center justify-between p-3.5 bg-slate-950/80 rounded-2xl border border-slate-800">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
            <Coins className="w-4 h-4 text-amber-400" />
            <span>{lang === 'ar' ? 'رصيد نقاطك الحالي:' : 'Your Points:'}</span>
          </div>
          <span className="font-mono text-base font-black text-amber-400">
            {currentPoints.toLocaleString()} {lang === 'ar' ? 'نقطة' : 'pts'}
          </span>
        </div>

        {/* Action Options */}
        <div className="space-y-2.5 pt-1">
          {/* Rewarded Ad Link (_blank) for non-VIP OR Direct Free Continue for VIP */}
          {isVip ? (
            <button
              type="button"
              onClick={onReviveWithAd}
              className="w-full py-3.5 px-4 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-between transition-all duration-200 shadow-xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 hover:from-amber-400 hover:to-amber-300 active:scale-98 shadow-amber-500/25"
            >
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4" />
                <span>
                  {lang === 'ar'
                    ? 'إكمال اللعب مجاناً (VIP 👑)'
                    : 'Continue Free (VIP 👑)'}
                </span>
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/20 font-bold">
                {lang === 'ar' ? 'بدون إعلانات' : 'Ad-Free'}
              </span>
            </button>
          ) : (
            <a
              href={REWARDED_AD_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onReviveWithAd}
              className="w-full py-3.5 px-4 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-between transition-all duration-200 shadow-xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 hover:from-amber-400 hover:to-amber-300 active:scale-98 shadow-amber-500/25"
            >
              <div className="flex items-center gap-2">
                <PlayCircle className="w-4 h-4" />
                <span>
                  {lang === 'ar'
                    ? 'شاهد إعلان المكافأة للمواصلة 🎬'
                    : 'Watch Rewarded Ad to Continue 🎬'}
                </span>
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/20 font-bold">
                {lang === 'ar' ? 'مجاناً' : 'Free'}
              </span>
            </a>
          )}

          {canAfford && (
            <button
              type="button"
              onClick={onRevive}
              className="w-full py-3.5 px-4 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-between transition-all duration-200 shadow-xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-emerald-500 text-slate-950 hover:from-emerald-400 hover:to-emerald-300 active:scale-98 shadow-emerald-500/20"
            >
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 fill-current" />
                <span>
                  {lang === 'ar'
                    ? `إجابة السؤال والمواصلة (${revivalCost} نقطة)`
                    : `Answer Question & Continue (${revivalCost} pts)`}
                </span>
              </div>
              <span className="text-xs px-2 py-0.5 rounded-full bg-black/20 font-mono">
                -{revivalCost}
              </span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onEndGame}
              className="w-full py-2.5 px-3 bg-slate-950 hover:bg-slate-800 active:scale-98 text-rose-300 font-bold text-xs rounded-2xl border border-rose-500/30 transition flex items-center justify-center gap-1.5 shadow"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إنهاء وعرض النتيجة' : 'View Result'}</span>
            </button>

            <button
              type="button"
              onClick={onReturnToMainMenu}
              className="w-full py-2.5 px-3 bg-slate-950 hover:bg-slate-800 active:scale-98 text-slate-300 font-bold text-xs rounded-2xl border border-slate-700/80 transition flex items-center justify-center gap-1.5 shadow"
            >
              {lang === 'ar' ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span>{lang === 'ar' ? 'القائمة الرئيسية' : 'Main Menu'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
