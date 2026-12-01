import { vipBillingService } from './vipBillingService';

export type MediaUnlockKind = 'mic' | 'camera' | 'continue_1v1';

export interface MediaToastState {
  id: number;
  message: string;
  tone: 'info' | 'warning';
}

export interface FallbackRewardedAdState {
  active: boolean;
  kind: MediaUnlockKind;
  remainingSec: number;
  totalSec: number;
}

export interface RewardedOverlaySnapshot {
  toast: MediaToastState | null;
  fallbackAd: FallbackRewardedAdState | null;
}

type ExternalAdWindow = Window & {
  adBreak?: (config: {
    type: 'reward';
    name: string;
    beforeAd?: () => void;
    afterAd?: () => void;
    beforeReward?: (showAdFn: () => void) => void;
    adDismissed?: () => void;
    adViewed?: () => void;
    adBreakDone?: (placementInfo: { breakStatus?: string }) => void;
  }) => void;
  showRewardedAd?: (callbacks?: {
    onRewarded?: () => void;
    onClosed?: () => void;
    onError?: () => void;
  }) => Promise<boolean> | boolean | void;
  AndroidAds?: { showRewardedAd?: () => void };
  Android?: { showRewardedAd?: () => void };
  AppCreatorAds?: { showRewardedAd?: () => void };
  AdMob?: { showRewardedAd?: () => void };
  onRewardedAdCompleted?: () => void;
  onRewardedAdDismissed?: () => void;
  onAdRewarded?: () => void;
  onAdClosed?: () => void;
};

const PRE_AD_TOAST_MESSAGE =
  'جاري تجهيز الاتصال... شاهد إعلاناً قصيراً لفتح 10 دقائق صوت أو 3 دقائق فيديو مجاناً! 🎙️🎥';
const INCOMPLETE_AD_TOAST_MESSAGE = 'أكمل الإعلان لفتح الاتصال';
const INCOMPLETE_CONTINUE_AD_TOAST_MESSAGE = 'يجب إكمال الإعلان للتكملة مجاناً';

const PRE_AD_TOAST_DURATION_MS = 2000;
const WARNING_TOAST_DURATION_MS = 2600;
const FALLBACK_AD_DURATION_SEC = 5;

class RewardedAdService {
  private toast: MediaToastState | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private fallbackAd: FallbackRewardedAdState | null = null;
  private fallbackInterval: ReturnType<typeof setInterval> | null = null;
  private fallbackResolver: ((completed: boolean) => void) | null = null;
  private activeUnlockPromise: Promise<boolean> | null = null;
  private listeners = new Set<(snap: RewardedOverlaySnapshot) => void>();

  public subscribe(fn: (snap: RewardedOverlaySnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  public getSnapshot(): RewardedOverlaySnapshot {
    return {
      toast: this.toast,
      fallbackAd: this.fallbackAd,
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => {
      try {
        fn(snap);
      } catch {}
    });
  }

  public showToast(message: string, tone: 'info' | 'warning', durationMs: number) {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.toast = {
      id: Date.now() + Math.random(),
      message,
      tone,
    };
    this.emit();

    this.toastTimer = setTimeout(() => {
      this.toast = null;
      this.toastTimer = null;
      this.emit();
    }, durationMs);
  }

  private clearToast() {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    if (this.toast) {
      this.toast = null;
      this.emit();
    }
  }

  /**
   * Executes the exact flow:
   * 1. Floating toast for 2 seconds with zero extra buttons
   * 2. Toast disappears automatically and launches the project's Rewarded Ad
   * 3. If ad closed before finishing -> quick warning toast ("أكمل الإعلان لفتح الاتصال") and returns false
   * 4. If ad completed -> returns true
   */
  public requestUnlock(kind: MediaUnlockKind): Promise<boolean> {
    if (vipBillingService.isVip()) {
      return Promise.resolve(true);
    }
    if (this.activeUnlockPromise) {
      return this.activeUnlockPromise;
    }

    this.activeUnlockPromise = (async () => {
      try {
        // 1. Show sleek floating toast for exactly 2 seconds
        this.showToast(PRE_AD_TOAST_MESSAGE, 'info', PRE_AD_TOAST_DURATION_MS);
        await new Promise<void>((resolve) => setTimeout(resolve, PRE_AD_TOAST_DURATION_MS));
        this.clearToast();

        // 2. Automatically launch the Rewarded Ad
        const completed = await this.showRewardedAd(kind);

        // 3. Protection rule: if user closed ad early, notify and block opening
        if (!completed) {
          this.showToast(INCOMPLETE_AD_TOAST_MESSAGE, 'warning', WARNING_TOAST_DURATION_MS);
          return false;
        }
        return true;
      } catch {
        this.showToast(INCOMPLETE_AD_TOAST_MESSAGE, 'warning', WARNING_TOAST_DURATION_MS);
        return false;
      } finally {
        this.activeUnlockPromise = null;
      }
    })();

    return this.activeUnlockPromise;
  }

  /**
   * Rewarded Ad flow specifically for 1v1 Duel ("اللعب الثنائي بكود") free continue button.
   * Launches the Rewarded Ad directly; if closed before finishing, shows
   * "يجب إكمال الإعلان للتكملة مجاناً" and returns false so the player stays in the modal.
   */
  public requestContinue1v1Ad(): Promise<boolean> {
    if (vipBillingService.isVip()) {
      return Promise.resolve(true);
    }
    if (this.activeUnlockPromise) {
      return this.activeUnlockPromise;
    }

    this.activeUnlockPromise = (async () => {
      try {
        const completed = await this.showRewardedAd('continue_1v1');
        if (!completed) {
          this.showToast(
            INCOMPLETE_CONTINUE_AD_TOAST_MESSAGE,
            'warning',
            WARNING_TOAST_DURATION_MS
          );
          return false;
        }
        return true;
      } catch {
        this.showToast(
          INCOMPLETE_CONTINUE_AD_TOAST_MESSAGE,
          'warning',
          WARNING_TOAST_DURATION_MS
        );
        return false;
      } finally {
        this.activeUnlockPromise = null;
      }
    })();

    return this.activeUnlockPromise;
  }

  private async showRewardedAd(kind: MediaUnlockKind): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const win = window as ExternalAdWindow;

    // A. Existing global window.showRewardedAd hook (if provided by wrapper/host)
    if (typeof win.showRewardedAd === 'function') {
      try {
        return await new Promise<boolean>((resolve) => {
          let settled = false;
          const finish = (ok: boolean) => {
            if (settled) return;
            settled = true;
            resolve(ok);
          };
          const maybe = win.showRewardedAd!({
            onRewarded: () => finish(true),
            onClosed: () => finish(false),
            onError: () => finish(false),
          });
          if (typeof maybe === 'boolean') {
            finish(maybe);
          } else if (maybe && typeof (maybe as Promise<boolean>).then === 'function') {
            (maybe as Promise<boolean>)
              .then((res) => finish(Boolean(res)))
              .catch(() => finish(false));
          }
        });
      } catch {
        return false;
      }
    }

    // B. Native Android / AppCreator24 / AdMob WebView JS bridge (if attached)
    const nativeBridge =
      (win.AndroidAds && typeof win.AndroidAds.showRewardedAd === 'function' && win.AndroidAds) ||
      (win.AppCreatorAds &&
        typeof win.AppCreatorAds.showRewardedAd === 'function' &&
        win.AppCreatorAds) ||
      (win.AdMob && typeof win.AdMob.showRewardedAd === 'function' && win.AdMob) ||
      (win.Android && typeof win.Android.showRewardedAd === 'function' && win.Android) ||
      null;

    if (nativeBridge && typeof nativeBridge.showRewardedAd === 'function') {
      return await new Promise<boolean>((resolve) => {
        let settled = false;
        const prevCompleted = win.onRewardedAdCompleted;
        const prevDismissed = win.onRewardedAdDismissed;
        const prevRewarded = win.onAdRewarded;
        const prevClosed = win.onAdClosed;

        const cleanup = () => {
          win.onRewardedAdCompleted = prevCompleted;
          win.onRewardedAdDismissed = prevDismissed;
          win.onAdRewarded = prevRewarded;
          win.onAdClosed = prevClosed;
        };

        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          clearTimeout(safetyTimer);
          cleanup();
          resolve(ok);
        };

        const safetyTimer = setTimeout(() => finish(false), 65000);

        win.onRewardedAdCompleted = () => finish(true);
        win.onAdRewarded = () => finish(true);
        win.onRewardedAdDismissed = () => finish(false);
        win.onAdClosed = () => finish(false);

        try {
          nativeBridge.showRewardedAd!();
        } catch {
          finish(false);
        }
      });
    }

    // C. Google H5 Games Ad Placement API (window.adBreak) if active in host page
    if (typeof win.adBreak === 'function') {
      const h5Result = await new Promise<'viewed' | 'dismissed' | 'unavailable'>((resolve) => {
        let settled = false;
        let rewarded = false;
        const finish = (status: 'viewed' | 'dismissed' | 'unavailable') => {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutId);
          resolve(status);
        };
        const timeoutId = setTimeout(() => finish('unavailable'), 4500);
        try {
          win.adBreak!({
            type: 'reward',
            name:
              kind === 'mic'
                ? 'unlock_mic_10m'
                : kind === 'camera'
                ? 'unlock_camera_3m'
                : 'continue_1v1_free',
            beforeReward: (showAdFn) => {
              clearTimeout(timeoutId);
              showAdFn();
            },
            adViewed: () => {
              rewarded = true;
              finish('viewed');
            },
            adDismissed: () => {
              finish('dismissed');
            },
            adBreakDone: (info) => {
              if (rewarded || info?.breakStatus === 'viewed') {
                finish('viewed');
              } else if (info?.breakStatus === 'dismissed') {
                finish('dismissed');
              } else {
                finish('unavailable');
              }
            },
          });
        } catch {
          finish('unavailable');
        }
      });

      if (h5Result === 'viewed') return true;
      if (h5Result === 'dismissed') return false;
      // If H5 ad inventory was unavailable in preview/browser, fall through to in-app rewarded player
    }

    // D. Built-in Web Rewarded Ad overlay (full completion required; closing early cancels unlock)
    return this.runFallbackRewardedAd(kind);
  }

  private runFallbackRewardedAd(kind: MediaUnlockKind): Promise<boolean> {
    this.stopFallbackTimer();
    return new Promise<boolean>((resolve) => {
      this.fallbackResolver = resolve;
      this.fallbackAd = {
        active: true,
        kind,
        remainingSec: FALLBACK_AD_DURATION_SEC,
        totalSec: FALLBACK_AD_DURATION_SEC,
      };
      this.emit();

      this.fallbackInterval = setInterval(() => {
        if (!this.fallbackAd) {
          this.stopFallbackTimer();
          return;
        }
        const nextSec = this.fallbackAd.remainingSec - 1;
        if (nextSec <= 0) {
          this.completeFallbackAd(true);
        } else {
          this.fallbackAd = {
            ...this.fallbackAd,
            remainingSec: nextSec,
          };
          this.emit();
        }
      }, 1000);
    });
  }

  public dismissFallbackAdEarly() {
    this.completeFallbackAd(false);
  }

  private completeFallbackAd(completed: boolean) {
    this.stopFallbackTimer();
    const resolver = this.fallbackResolver;
    this.fallbackResolver = null;
    this.fallbackAd = null;
    this.emit();
    if (resolver) {
      resolver(completed);
    }
  }

  private stopFallbackTimer() {
    if (this.fallbackInterval) {
      clearInterval(this.fallbackInterval);
      this.fallbackInterval = null;
    }
  }
}

export const rewardedAdService = new RewardedAdService();
