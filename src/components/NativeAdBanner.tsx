import React, { useEffect, useRef, useState } from 'react';
import { rtcCallManager } from '../services/rtcCallManager';
import { vipBillingService } from '../services/vipBillingService';

const NATIVE_AD_SCRIPT_SRC = 'https://bicea.org/21/f9983e02372f8dce207f1b9c14eb318c';
const NATIVE_AD_CONTAINER_ID = 'container-f9983e02372f8dce207f1b9c14eb318c';
const AD_CLOSED_REGEX = /ad\s+was\s+closed/i;

interface NativeAdBannerProps {
  hidden?: boolean;
  className?: string;
}

export const NativeAdBanner: React.FC<NativeAdBannerProps> = ({
  hidden = false,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(false);
  const [isVip, setIsVip] = useState<boolean>(() => vipBillingService.isVip());
  const [inCallOrRinging, setInCallOrRinging] = useState<boolean>(() => {
    const snap = rtcCallManager.getSnapshot();
    return snap.inCall || Boolean(snap.incomingCall);
  });

  useEffect(() => {
    return vipBillingService.subscribe((snap) => {
      setIsVip(snap.isVip);
    });
  }, []);

  useEffect(() => {
    return rtcCallManager.subscribe((snap) => {
      setInCallOrRinging(snap.inCall || Boolean(snap.incomingCall));
    });
  }, []);

  const shouldRender = !hidden && !isVip && !inCallOrRinging && !dismissed;

  useEffect(() => {
    if (!shouldRender) return;
    const host = hostRef.current;
    if (!host) return;

    // Clear any previous instance before mounting fresh native banner
    host.textContent = '';

    const container = document.createElement('div');
    container.id = NATIVE_AD_CONTAINER_ID;
    container.className = 'w-full bg-transparent';

    const script = document.createElement('script');
    script.async = true;
    script.setAttribute('fetchpriority', 'high');
    script.setAttribute('data-cfasync', 'false');
    script.src = NATIVE_AD_SCRIPT_SRC;

    host.appendChild(container);
    host.appendChild(script);

    const checkIfAdClosed = () => {
      try {
        // Use visible innerText only (ignores hidden <script>/<style>/display:none templates)
        const visibleText = (container.innerText || '').trim();
        if (visibleText && AD_CLOSED_REGEX.test(visibleText) && visibleText.length < 120) {
          setDismissed(true);
          return;
        }

        // Also inspect visible text of any same-origin iframes rendered inside the container
        const iframes = container.querySelectorAll('iframe');
        for (let i = 0; i < iframes.length; i++) {
          const frame = iframes[i];
          try {
            const doc = frame.contentDocument || frame.contentWindow?.document;
            const frameVisibleText = (doc?.body?.innerText || '').trim();
            if (
              frameVisibleText &&
              AD_CLOSED_REGEX.test(frameVisibleText) &&
              frameVisibleText.length < 120
            ) {
              setDismissed(true);
              return;
            }
          } catch {
            // Cross-origin iframe cannot be read directly
          }
        }
      } catch {}
    };

    const observer = new MutationObserver(() => {
      checkIfAdClosed();
    });
    observer.observe(container, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    const pollTimer = window.setInterval(checkIfAdClosed, 1000);

    return () => {
      observer.disconnect();
      window.clearInterval(pollTimer);
      if (host) {
        host.textContent = '';
      }
    };
  }, [shouldRender]);

  if (!shouldRender) return null;

  return (
    <div
      ref={hostRef}
      className={`w-full bg-transparent flex flex-col items-center justify-center overflow-hidden ${className}`}
    />
  );
};
