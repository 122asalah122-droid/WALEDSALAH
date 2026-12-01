import React, { useEffect, useState } from 'react';
import {
  Crown,
  Mic,
  Video,
  Ban,
  Check,
  ShieldCheck,
  RefreshCw,
  X,
  Lock,
  Sparkles,
} from 'lucide-react';
import { Language } from '../types/game';
import {
  vipBillingService,
  VipBillingSnapshot,
  VipProductId,
  VipBasePlanId,
} from '../services/vipBillingService';

interface VipSubscriptionModalProps {
  lang: Language;
}

export const VipSubscriptionModal: React.FC<VipSubscriptionModalProps> = ({ lang }) => {
  const [snap, setSnap] = useState<VipBillingSnapshot>(() => vipBillingService.getSnapshot());
  const [selectedPlan, setSelectedPlan] = useState<{
    productId: VipProductId;
    basePlanId: VipBasePlanId;
  }>({ productId: 'p2_3m', basePlanId: 'plan2' });

  useEffect(() => {
    return vipBillingService.subscribe(setSnap);
  }, []);

  if (!snap.paywallOpen) return null;

  const isAr = lang === 'ar';

  const reasonBanner =
    snap.paywallReason === 'mic'
      ? isAr
        ? 'الميكروفون مخصص لمشتركي VIP — اختر باقتك لفتحه فوراً مع الكاميرا وإزالة الإعلانات'
        : 'Microphone is a VIP feature — choose a plan to unlock Mic, Camera & Ad-Free experience'
      : snap.paywallReason === 'camera'
      ? isAr
        ? 'الاتصال بالكاميرا مخصص لمشتركي VIP — اختر باقتك لفتحه فوراً مع الميكروفون وإزالة الإعلانات'
        : 'Camera & Video Call is a VIP feature — choose a plan to unlock Camera, Mic & Ad-Free experience'
      : isAr
      ? 'اشترك في أي باقة VIP عبر Google Play لفتح جميع المميزات الثلاث معاً فوراً'
      : 'Subscribe to any VIP plan via Google Play to unlock all 3 benefits immediately';

  const handleSubscribe = () => {
    if (snap.isPurchasing) return;
    void vipBillingService.purchasePlan(selectedPlan.productId, selectedPlan.basePlanId);
  };

  const activePlanInfo = snap.plans.find((p) => p.productId === snap.activeProductId);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[130] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-slate-900 border-2 border-amber-500/70 rounded-3xl shadow-2xl shadow-amber-500/15 text-slate-100">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-l from-amber-500/20 via-slate-950 to-slate-950 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 flex items-center justify-center shadow-lg shrink-0">
              <Crown className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-amber-300 truncate">
                {isAr ? 'باقات اشتراك VIP' : 'VIP Subscription Plans'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isAr ? 'الدفع الآمن عبر Google Play Billing' : 'Secure billing via Google Play'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => vipBillingService.closePaywall()}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition shrink-0"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Active VIP Banner OR Reason Prompt */}
          {snap.isVip ? (
            <div className="p-4 rounded-2xl bg-emerald-950/50 border border-emerald-400/60 text-center space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-black">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAr ? 'اشتراك VIP نشط حالياً' : 'VIP Subscription Active'}</span>
              </div>
              <p className="text-xs text-slate-200 font-bold">
                {activePlanInfo
                  ? isAr
                    ? `الباقة المفعّلة: ${activePlanInfo.titleAr}`
                    : `Active Plan: ${activePlanInfo.titleEn}`
                  : isAr
                  ? 'جميع مميزات VIP مفعّلة بالكامل على حسابك.'
                  : 'All VIP features are fully active on your account.'}
              </p>
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 font-bold flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{reasonBanner}</span>
            </div>
          )}

          {/* 3 Shared VIP Benefits */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800 flex sm:flex-col items-center sm:text-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0">
                <Mic className="w-4 h-4" />
              </div>
              <span className="text-xs font-black text-slate-100">
                {isAr ? 'فتح الميكروفون بالكامل' : 'Unlock Microphone'}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800 flex sm:flex-col items-center sm:text-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/40 text-blue-400 flex items-center justify-center shrink-0">
                <Video className="w-4 h-4" />
              </div>
              <span className="text-xs font-black text-slate-100">
                {isAr ? 'فتح الاتصال بالكاميرا' : 'Unlock Camera Calls'}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800 flex sm:flex-col items-center sm:text-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
                <Ban className="w-4 h-4" />
              </div>
              <span className="text-xs font-black text-slate-100">
                {isAr ? 'إزالة الإعلانات نهائياً' : 'Remove All Ads'}
              </span>
            </div>
          </div>

          {/* 3 Google Play Subscription Plans */}
          <div className="space-y-2.5">
            {snap.plans.map((plan) => {
              const isSelected = selectedPlan.productId === plan.productId;
              const isCurrent = snap.isVip && snap.activeProductId === plan.productId;

              return (
                <button
                  key={plan.productId}
                  type="button"
                  onClick={() =>
                    setSelectedPlan({ productId: plan.productId, basePlanId: plan.basePlanId })
                  }
                  className={`w-full p-3.5 rounded-2xl border-2 text-start transition flex items-center justify-between gap-3 ${
                    isCurrent
                      ? 'bg-emerald-950/40 border-emerald-400 shadow-lg shadow-emerald-500/10'
                      : isSelected
                      ? 'bg-amber-500/15 border-amber-400 shadow-lg shadow-amber-500/15'
                      : 'bg-slate-950/80 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? 'bg-emerald-400 border-emerald-400 text-slate-950'
                          : isSelected
                          ? 'bg-amber-400 border-amber-400 text-slate-950'
                          : 'border-slate-600'
                      }`}
                    >
                      {(isSelected || isCurrent) && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-black text-slate-100">
                          {isAr ? plan.titleAr : plan.titleEn}
                        </span>
                        {plan.badgeAr && (
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              plan.featured
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-800 text-amber-300 border border-amber-500/30'
                            }`}
                          >
                            {isAr ? plan.badgeAr : plan.badgeEn}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isAr ? plan.durationAr : plan.durationEn}
                      </p>
                    </div>
                  </div>

                  <div className="text-end shrink-0">
                    <div className="text-xs sm:text-sm font-black text-amber-300">
                      {plan.formattedPrice ||
                        (isAr ? 'Google Play' : 'Google Play')}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500">
                      {plan.productId}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Feedback / Status Messages */}
          {snap.statusMessage && (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-xs text-emerald-200 font-bold text-center">
              {snap.statusMessage}
            </div>
          )}

          {snap.errorMessage && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/50 text-xs text-rose-200 font-bold text-center">
              {snap.errorMessage}
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-2 pt-1">
            {!snap.isVip && (
              <button
                type="button"
                onClick={handleSubscribe}
                disabled={snap.isPurchasing}
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 disabled:opacity-60 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/20 flex items-center justify-center gap-2 transition active:scale-98"
              >
                {snap.isPurchasing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{isAr ? 'جاري الاتصال بـ Google Play...' : 'Connecting to Google Play...'}</span>
                  </>
                ) : (
                  <>
                    <Crown className="w-4 h-4" />
                    <span>{isAr ? 'اشترك الآن عبر Google Play' : 'Subscribe via Google Play'}</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => void vipBillingService.restorePurchases()}
              disabled={snap.isChecking || snap.isPurchasing}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-slate-200 font-bold text-xs border border-slate-700 flex items-center justify-center gap-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${snap.isChecking ? 'animate-spin' : ''}`} />
              <span>
                {isAr
                  ? 'التحقق من الاشتراك / استعادة المشتريات'
                  : 'Verify / Restore Google Play Subscription'}
              </span>
            </button>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              {isAr
                ? 'الاشتراكات تُدار وتُجدد بأمان عبر حسابك في متجر Google Play ويمكن إلغاؤها في أي وقت.'
                : 'Subscriptions are securely managed via your Google Play account and can be cancelled anytime.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
