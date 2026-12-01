import React, { useEffect, useState } from 'react';
import { X, Volume2, Video, Sparkles } from 'lucide-react';
import { rewardedAdService, RewardedOverlaySnapshot } from '../services/rewardedAdService';
import { vipBillingService } from '../services/vipBillingService';

export const RewardedMediaOverlay: React.FC = () => {
  const [snap, setSnap] = useState<RewardedOverlaySnapshot>(() => rewardedAdService.getSnapshot());
  const [isVip, setIsVip] = useState<boolean>(() => vipBillingService.isVip());

  useEffect(() => {
    const unsubAd = rewardedAdService.subscribe(setSnap);
    const unsubVip = vipBillingService.subscribe((vipSnap) => {
      setIsVip(vipSnap.isVip);
    });
    return () => {
      unsubAd();
      unsubVip();
    };
  }, []);

  if (isVip) return null;

  const progressPct =
    snap.fallbackAd && snap.fallbackAd.totalSec > 0
      ? Math.min(
          100,
          Math.round(
            ((snap.fallbackAd.totalSec - snap.fallbackAd.remainingSec) /
              snap.fallbackAd.totalSec) *
              100
          )
        )
      : 0;

  return (
    <>
      {/* Sleek Floating Toast Notification (auto-hides after 2s, zero buttons) */}
      {snap.toast && (
        <div
          key={snap.toast.id}
          dir="rtl"
          className="fixed top-6 left-1/2 -translate-x-1/2 z-[140] w-[92vw] max-w-md pointer-events-none px-2 animate-fadeIn"
        >
          <div
            className={`px-4 py-3 rounded-2xl shadow-2xl border backdrop-blur-md text-center text-xs sm:text-sm font-black leading-relaxed ${
              snap.toast.tone === 'warning'
                ? 'bg-rose-950/95 border-rose-400/70 text-rose-100 shadow-rose-500/25'
                : 'bg-slate-950/95 border-amber-400/70 text-amber-100 shadow-amber-500/25'
            }`}
          >
            {snap.toast.message}
          </div>
        </div>
      )}

      {/* Web Rewarded Ad Player Fallback (when running outside a native AdMob/AppCreator24 wrapper) */}
      {snap.fallbackAd && snap.fallbackAd.active && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[150] bg-black/95 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn"
        >
          <div className="w-full max-w-sm bg-slate-900 border-2 border-amber-500/50 rounded-3xl overflow-hidden shadow-2xl">
            <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-black text-amber-300">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>إعلان مكافأة قصير</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 font-mono text-xs font-black tabular-nums">
                  {snap.fallbackAd.remainingSec}s
                </span>
                <button
                  type="button"
                  onClick={() => rewardedAdService.dismissFallbackAdEarly()}
                  className="w-7 h-7 rounded-full bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white flex items-center justify-center transition"
                  title="إغلاق الإعلان"
                  aria-label="إغلاق الإعلان"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-500/20 to-emerald-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shadow-lg">
                {snap.fallbackAd.kind === 'camera' ? (
                  <Video className="w-8 h-8" />
                ) : snap.fallbackAd.kind === 'continue_1v1' ? (
                  <Sparkles className="w-8 h-8" />
                ) : (
                  <Volume2 className="w-8 h-8" />
                )}
              </div>

              <div className="space-y-1.5">
                <h3 className="text-base font-black text-slate-100">
                  {snap.fallbackAd.kind === 'camera'
                    ? 'جاري فتح مكالمة الفيديو لمدة 3 دقائق مجاناً'
                    : snap.fallbackAd.kind === 'continue_1v1'
                    ? 'شاهد الإعلان للتكملة مجاناً بدون خصم نقاط'
                    : 'جاري فتح الميكروفون لمدة 10 دقائق مجاناً'}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {snap.fallbackAd.kind === 'continue_1v1'
                    ? `انتظر اكتمال العدّاد (${snap.fallbackAd.remainingSec} ثوانٍ) للتكملة تلقائياً`
                    : `انتظر اكتمال العدّاد (${snap.fallbackAd.remainingSec} ثوانٍ) ليبدأ الاتصال تلقائياً`}
                </p>
              </div>

              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-1000 ease-linear"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
