export type VipProductId = 'vip_1m' | 'p2_3m' | 'vip_1y';
export type VipBasePlanId = 'p1' | 'plan2' | 'year2026';
export type PaywallTriggerReason = 'mic' | 'camera' | 'general';

export interface VipSubscriptionPlan {
  productId: VipProductId;
  basePlanId: VipBasePlanId;
  titleAr: string;
  titleEn: string;
  durationAr: string;
  durationEn: string;
  badgeAr?: string;
  badgeEn?: string;
  featured?: boolean;
  formattedPrice?: string;
}

export interface VipBillingSnapshot {
  isVip: boolean;
  isChecking: boolean;
  isPurchasing: boolean;
  activeProductId: VipProductId | null;
  activeBasePlanId: VipBasePlanId | null;
  plans: VipSubscriptionPlan[];
  paywallOpen: boolean;
  paywallReason: PaywallTriggerReason;
  statusMessage: string | null;
  errorMessage: string | null;
  billingAvailable: boolean;
}

export const VIP_PLANS: readonly VipSubscriptionPlan[] = [
  {
    productId: 'vip_1m',
    basePlanId: 'p1',
    titleAr: 'باقة شهر واحد',
    titleEn: '1-Month VIP',
    durationAr: 'اشتراك شهري متجدد',
    durationEn: 'Monthly subscription',
    badgeAr: 'بداية سريعة',
    badgeEn: 'Flexible',
  },
  {
    productId: 'p2_3m',
    basePlanId: 'plan2',
    titleAr: 'باقة 3 شهور',
    titleEn: '3-Month VIP',
    durationAr: 'اشتراك ربع سنوي (3 شهور)',
    durationEn: '3-month subscription',
    badgeAr: 'الأكثر اختياراً',
    badgeEn: 'Most Popular',
    featured: true,
  },
  {
    productId: 'vip_1y',
    basePlanId: 'year2026',
    titleAr: 'باقة سنة كاملة',
    titleEn: '1-Year VIP',
    durationAr: 'اشتراك سنوي كامل',
    durationEn: 'Annual subscription',
    badgeAr: 'أفضل توفير',
    badgeEn: 'Best Value',
  },
] as const;

const ALLOWED_PLAN_MAP: Record<VipProductId, VipBasePlanId> = {
  vip_1m: 'p1',
  p2_3m: 'plan2',
  vip_1y: 'year2026',
};

function isAllowedPlan(productId: unknown, basePlanId?: unknown): productId is VipProductId {
  if (typeof productId !== 'string') return false;
  if (!(productId in ALLOWED_PLAN_MAP)) return false;
  const expected = ALLOWED_PLAN_MAP[productId as VipProductId];
  if (basePlanId !== undefined && basePlanId !== '' && basePlanId !== expected) {
    return false;
  }
  return true;
}

interface GooglePlayProductDetailPayload {
  productId?: string;
  basePlanId?: string;
  formattedPrice?: string;
}

interface GooglePlayBridgeEvent {
  type?: string;
  active?: boolean;
  productId?: string;
  basePlanId?: string;
  message?: string;
  products?: GooglePlayProductDetailPayload[];
}

interface DigitalGoodsItemDetails {
  itemId: string;
  title?: string;
  price?: { currency?: string; value?: string };
}

interface DigitalGoodsPurchase {
  itemId: string;
  purchaseToken?: string;
}

interface DigitalGoodsService {
  getDetails: (itemIds: string[]) => Promise<DigitalGoodsItemDetails[]>;
  listPurchases: () => Promise<DigitalGoodsPurchase[]>;
}

type PlayBillingWindow = Window & {
  GooglePlayBilling?: {
    queryActiveSubscriptions?: () => void;
    restorePurchases?: () => void;
    launchSubscriptionFlow?: (productId: string, basePlanId: string) => void;
  };
  __onGooglePlayBillingEvent?: (event: GooglePlayBridgeEvent) => void;
  getDigitalGoodsService?: (serviceProvider: string) => Promise<DigitalGoodsService>;
  AndroidAds?: { setAdsDisabled?: (disabled: boolean) => void };
  AppCreatorAds?: { setAdsDisabled?: (disabled: boolean) => void };
  Android?: { setAdsDisabled?: (disabled: boolean) => void };
};

class VipBillingService {
  private isVipActive = false;
  private isChecking = true;
  private isPurchasing = false;
  private activeProductId: VipProductId | null = null;
  private activeBasePlanId: VipBasePlanId | null = null;
  private plans: VipSubscriptionPlan[] = VIP_PLANS.map((p) => ({ ...p }));
  private paywallOpen = false;
  private paywallReason: PaywallTriggerReason = 'general';
  private statusMessage: string | null = null;
  private errorMessage: string | null = null;
  private billingAvailable = false;
  private digitalGoodsService: DigitalGoodsService | null = null;
  private initialized = false;
  private pendingRestoreFeedback = false;
  private vipAdObserver: MutationObserver | null = null;
  private listeners = new Set<(snap: VipBillingSnapshot) => void>();

  private static readonly SOCIAL_BAR_SCRIPT_ID = 'social-bar-ad-script';
  private static readonly SOCIAL_BAR_SCRIPT_SRC =
    'https://bicea.org/14/7f25a2ce8731781e2c9d7eb72a3ed0cf';
  private static readonly VIP_AD_STYLE_ID = 'vip-ad-suppressor-style';

  constructor() {
    this.attachNativeBridgeListener();
  }

  public subscribe(fn: (snap: VipBillingSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  public getSnapshot(): VipBillingSnapshot {
    return {
      isVip: this.isVipActive,
      isChecking: this.isChecking,
      isPurchasing: this.isPurchasing,
      activeProductId: this.activeProductId,
      activeBasePlanId: this.activeBasePlanId,
      plans: this.plans.map((p) => ({ ...p })),
      paywallOpen: this.paywallOpen,
      paywallReason: this.paywallReason,
      statusMessage: this.statusMessage,
      errorMessage: this.errorMessage,
      billingAvailable: this.billingAvailable,
    };
  }

  public isVip(): boolean {
    return this.isVipActive;
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => {
      try {
        fn(snap);
      } catch {}
    });
  }

  private syncNativeAdSuppression(vipActive: boolean) {
    if (typeof window === 'undefined') return;
    const win = window as PlayBillingWindow;
    try {
      win.AndroidAds?.setAdsDisabled?.(vipActive);
    } catch {}
    try {
      win.AppCreatorAds?.setAdsDisabled?.(vipActive);
    } catch {}
    try {
      win.Android?.setAdsDisabled?.(vipActive);
    } catch {}
  }

  private cleanupInjectedWebAds() {
    if (typeof document === 'undefined') return;
    try {
      const scripts = document.querySelectorAll('script');
      scripts.forEach((sc) => {
        const src = sc.getAttribute('src') || '';
        if (
          sc.id === VipBillingService.SOCIAL_BAR_SCRIPT_ID ||
          src.includes('bicea.org') ||
          src.includes('arwf.org')
        ) {
          sc.remove();
        }
      });

      const nativeContainer = document.getElementById('container-f9983e02372f8dce207f1b9c14eb318c');
      if (nativeContainer) {
        nativeContainer.textContent = '';
      }

      if (document.body) {
        Array.from(document.body.children).forEach((el) => {
          const tag = el.tagName.toLowerCase();
          if (
            el.id !== 'root' &&
            tag !== 'script' &&
            tag !== 'style' &&
            tag !== 'link' &&
            tag !== 'canvas'
          ) {
            el.remove();
          }
        });
      }
    } catch {}
  }

  private syncWebAdsState(vipActive: boolean) {
    if (typeof document === 'undefined') return;

    if (vipActive) {
      this.cleanupInjectedWebAds();

      // Inject defensive CSS to hide any late-arriving Social Bar / external ad overlays outside #root
      if (!document.getElementById(VipBillingService.VIP_AD_STYLE_ID)) {
        const style = document.createElement('style');
        style.id = VipBillingService.VIP_AD_STYLE_ID;
        style.textContent =
          'body > *:not(#root):not(script):not(style):not(link):not(canvas), iframe[src*="bicea.org"], iframe[src*="arwf.org"], #container-f9983e02372f8dce207f1b9c14eb318c, #bottom-fixed-ad-bar { display: none !important; visibility: hidden !important; pointer-events: none !important; opacity: 0 !important; }';
        document.head?.appendChild(style);
      }

      // Guard against any already-loaded script attempting to re-inject Social Bar DOM nodes
      if (!this.vipAdObserver && typeof MutationObserver !== 'undefined' && document.body) {
        this.vipAdObserver = new MutationObserver(() => {
          if (this.isVipActive) {
            this.cleanupInjectedWebAds();
          }
        });
        this.vipAdObserver.observe(document.body, { childList: true });
      }
      return;
    }

    // Non-VIP user: remove suppression style/observer and ensure Social Bar script is loaded once
    if (this.vipAdObserver) {
      try {
        this.vipAdObserver.disconnect();
      } catch {}
      this.vipAdObserver = null;
    }
    const existingStyle = document.getElementById(VipBillingService.VIP_AD_STYLE_ID);
    if (existingStyle) {
      existingStyle.remove();
    }

    if (
      document.body &&
      !document.getElementById(VipBillingService.SOCIAL_BAR_SCRIPT_ID)
    ) {
      const script = document.createElement('script');
      script.id = VipBillingService.SOCIAL_BAR_SCRIPT_ID;
      script.setAttribute('data-cfasync', 'false');
      script.src = VipBillingService.SOCIAL_BAR_SCRIPT_SRC;
      document.body.appendChild(script);
    }
  }

  private applySubscriptionState(active: boolean, productId?: unknown, basePlanId?: unknown) {
    if (active && isAllowedPlan(productId, basePlanId)) {
      this.isVipActive = true;
      this.activeProductId = productId;
      this.activeBasePlanId = ALLOWED_PLAN_MAP[productId];
      this.syncNativeAdSuppression(true);
      this.syncWebAdsState(true);
    } else {
      this.isVipActive = false;
      this.activeProductId = null;
      this.activeBasePlanId = null;
      this.syncNativeAdSuppression(false);
      this.syncWebAdsState(false);
    }
    this.isChecking = false;
    this.emit();
  }

  private attachNativeBridgeListener() {
    if (typeof window === 'undefined') return;
    const win = window as PlayBillingWindow;

    win.__onGooglePlayBillingEvent = (event: GooglePlayBridgeEvent) => {
      if (!event || typeof event !== 'object') return;

      if (event.type === 'products_loaded' && Array.isArray(event.products)) {
        this.billingAvailable = true;
        this.plans = this.plans.map((plan) => {
          const match = event.products?.find((item) => item?.productId === plan.productId);
          if (match && typeof match.formattedPrice === 'string' && match.formattedPrice.trim()) {
            return { ...plan, formattedPrice: match.formattedPrice.trim() };
          }
          return plan;
        });
        this.emit();
        return;
      }

      if (event.type === 'subscription_status') {
        this.billingAvailable = true;
        this.isPurchasing = false;
        this.errorMessage = null;
        const wasRestore = this.pendingRestoreFeedback;
        this.pendingRestoreFeedback = false;
        this.applySubscriptionState(Boolean(event.active), event.productId, event.basePlanId);
        if (wasRestore) {
          this.statusMessage = this.isVipActive
            ? 'تمت استعادة اشتراك VIP بنجاح وتفعيل جميع المميزات!'
            : 'لا يوجد اشتراك VIP نشط على حساب Google Play الحالي.';
          this.emit();
        }
        return;
      }

      if (event.type === 'purchase_success') {
        this.billingAvailable = true;
        this.isPurchasing = false;
        this.errorMessage = null;
        this.statusMessage = 'تم تفعيل اشتراك VIP بنجاح! تم فتح الميكروفون والكاميرا وإزالة جميع الإعلانات.';
        this.applySubscriptionState(true, event.productId, event.basePlanId);
        setTimeout(() => {
          if (this.isVipActive) {
            this.paywallOpen = false;
            this.emit();
          }
        }, 1200);
        return;
      }

      if (event.type === 'purchase_cancelled') {
        this.isPurchasing = false;
        this.errorMessage = 'تم إلغاء عملية الاشتراك عبر Google Play.';
        this.emit();
        return;
      }

      if (event.type === 'purchase_error' || event.type === 'billing_error') {
        this.isPurchasing = false;
        this.isChecking = false;
        this.errorMessage =
          event.message && event.message.trim()
            ? event.message.trim()
            : 'تعذر إتمام الاتصال بمتجر Google Play. حاول مرة أخرى.';
        this.emit();
      }
    };
  }

  /**
   * Automatically verifies Google Play subscription status on app startup and resume.
   * Immediately hides all ads and activates Mic + Camera when an active subscription is found.
   */
  public async verifySubscriptionsOnStartup(): Promise<boolean> {
    if (typeof window === 'undefined') {
      this.isChecking = false;
      this.emit();
      return false;
    }

    if (!this.initialized) {
      this.initialized = true;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          void this.refreshSubscriptionStatus();
        }
      });
    }

    return this.refreshSubscriptionStatus();
  }

  public async refreshSubscriptionStatus(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const win = window as PlayBillingWindow;
    this.isChecking = true;
    this.errorMessage = null;
    this.emit();

    // 1. Native Android Google Play Billing WebView Bridge
    if (win.GooglePlayBilling && typeof win.GooglePlayBilling.queryActiveSubscriptions === 'function') {
      this.billingAvailable = true;
      try {
        win.GooglePlayBilling.queryActiveSubscriptions();
      } catch {
        this.isChecking = false;
        this.emit();
      }
      // Safety timeout in case bridge does not callback
      setTimeout(() => {
        if (this.isChecking) {
          this.isChecking = false;
          this.syncWebAdsState(this.isVipActive);
          this.emit();
        }
      }, 4000);
      return this.isVipActive;
    }

    // 2. Google Play Digital Goods API (Trusted Web Activity / Play Store PWA)
    if (typeof win.getDigitalGoodsService === 'function') {
      try {
        const service =
          this.digitalGoodsService ||
          (await win.getDigitalGoodsService('https://play.google.com/billing'));
        if (service) {
          this.digitalGoodsService = service;
          this.billingAvailable = true;

          // Load real localized prices from Google Play
          try {
            const details = await service.getDetails(VIP_PLANS.map((p) => p.productId));
            if (Array.isArray(details) && details.length > 0) {
              this.plans = this.plans.map((plan) => {
                const found = details.find((d) => d.itemId === plan.productId);
                if (found?.price?.value && found?.price?.currency) {
                  try {
                    const formatted = new Intl.NumberFormat(undefined, {
                      style: 'currency',
                      currency: found.price.currency,
                    }).format(Number(found.price.value));
                    return { ...plan, formattedPrice: formatted };
                  } catch {
                    return {
                      ...plan,
                      formattedPrice: `${found.price.value} ${found.price.currency}`,
                    };
                  }
                }
                return plan;
              });
            }
          } catch {}

          // Verify active subscriptions from Google Play
          const purchases = await service.listPurchases();
          const active = Array.isArray(purchases)
            ? purchases.find((p) => isAllowedPlan(p?.itemId))
            : undefined;
          if (active && isAllowedPlan(active.itemId)) {
            this.applySubscriptionState(true, active.itemId, ALLOWED_PLAN_MAP[active.itemId]);
            return true;
          } else {
            this.applySubscriptionState(false);
            return false;
          }
        }
      } catch {}
    }

    // Outside Google Play runtime (e.g. regular desktop/mobile browser)
    this.billingAvailable = false;
    this.applySubscriptionState(false);
    return false;
  }

  public openPaywall(reason: PaywallTriggerReason = 'general') {
    this.paywallReason = reason;
    this.paywallOpen = true;
    this.errorMessage = null;
    this.statusMessage = null;
    this.emit();
    void this.refreshSubscriptionStatus();
  }

  public closePaywall() {
    this.paywallOpen = false;
    this.errorMessage = null;
    this.statusMessage = null;
    this.emit();
  }

  public async purchasePlan(productId: VipProductId, basePlanId: VipBasePlanId): Promise<boolean> {
    if (!isAllowedPlan(productId, basePlanId)) {
      this.errorMessage = 'معرف الباقة غير صالح.';
      this.emit();
      return false;
    }

    if (typeof window === 'undefined') return false;
    const win = window as PlayBillingWindow;

    this.isPurchasing = true;
    this.errorMessage = null;
    this.statusMessage = null;
    this.emit();

    // 1. Native Android Google Play Billing Bridge
    if (win.GooglePlayBilling && typeof win.GooglePlayBilling.launchSubscriptionFlow === 'function') {
      try {
        win.GooglePlayBilling.launchSubscriptionFlow(productId, basePlanId);
        return true;
      } catch {
        this.isPurchasing = false;
        this.errorMessage = 'تعذر فتح نافذة الدفع عبر Google Play.';
        this.emit();
        return false;
      }
    }

    // 2. Google Play Digital Goods API + PaymentRequest (TWA / Play Store App)
    if (this.digitalGoodsService && typeof window.PaymentRequest === 'function') {
      try {
        const paymentMethods = [
          {
            supportedMethods: 'https://play.google.com/billing',
            data: {
              sku: productId,
              basePlanId,
            },
          },
        ];
        const request = new PaymentRequest(paymentMethods, {
          total: {
            label: productId,
            amount: { currency: 'USD', value: '0.00' },
          },
        });
        const response = await request.show();
        await response.complete('success');
        const verified = await this.refreshSubscriptionStatus();
        this.isPurchasing = false;
        if (verified) {
          this.statusMessage =
            'تم تفعيل اشتراك VIP بنجاح! تم فتح الميكروفون والكاميرا وإزالة جميع الإعلانات.';
          this.paywallOpen = false;
        }
        this.emit();
        return verified;
      } catch (err) {
        this.isPurchasing = false;
        const name = err instanceof DOMException ? err.name : '';
        this.errorMessage =
          name === 'AbortError'
            ? 'تم إلغاء عملية الاشتراك عبر Google Play.'
            : 'تعذر إتمام الدفع عبر Google Play. تأكد من فتح التطبيق من متجر Google Play.';
        this.emit();
        return false;
      }
    }

    // 3. Running outside Google Play Billing runtime (browser preview)
    this.isPurchasing = false;
    this.errorMessage =
      'الدفع يتم حصرياً عبر نظام Google Play Billing داخل تطبيق الأندرويد المثبت من متجر Google Play.';
    this.emit();
    return false;
  }

  public async restorePurchases(): Promise<boolean> {
    this.statusMessage = null;
    this.errorMessage = null;
    if (typeof window !== 'undefined') {
      const win = window as PlayBillingWindow;
      if (win.GooglePlayBilling && typeof win.GooglePlayBilling.restorePurchases === 'function') {
        this.pendingRestoreFeedback = true;
        this.isChecking = true;
        this.emit();
        try {
          win.GooglePlayBilling.restorePurchases();
        } catch {
          this.pendingRestoreFeedback = false;
          this.isChecking = false;
          this.errorMessage = 'تعذر التحقق من الاشتراكات عبر Google Play.';
          this.emit();
        }
        return this.isVipActive;
      }
    }
    const active = await this.refreshSubscriptionStatus();
    if (active) {
      this.statusMessage = 'تمت استعادة اشتراك VIP بنجاح وتفعيل جميع المميزات!';
    } else if (!this.errorMessage) {
      this.statusMessage = 'لا يوجد اشتراك VIP نشط على حساب Google Play الحالي.';
    }
    this.emit();
    return active;
  }
}

export const vipBillingService = new VipBillingService();
