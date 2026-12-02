import React, { useEffect, useRef, useState } from 'react';
import { rtcCallManager } from '../services/rtcCallManager';
import { vipBillingService } from '../services/vipBillingService';

const NATIVE_AD_SCRIPT_SRC = 'https://bicea.org/21/f9983e02372f8dce207f1b9c14eb318c';
const NATIVE_AD_CONTAINER_ID = 'container-f9983e02372f8dce207f1b9c14eb318c';

interface NativeAdBannerProps {
  hidden?: boolean;
  className?: string;
}

export const NativeAdBanner: React.FC<NativeAdBannerProps> = ({
  hidden = false,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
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

  const shouldRender = !hidden && !isVip && !inCallOrRinging;

  useEffect(() => {
    if (!shouldRender) return;
    const host = hostRef.current;
    if (!host) return;

    // Clear any previous instance before mounting fresh native banner
    host.textContent = '';

    const script = document.createElement('script');
    script.async = true;
    script.setAttribute('fetchpriority', 'high');
    script.setAttribute('data-cfasync', 'false');
    script.src = NATIVE_AD_SCRIPT_SRC;

    const container = document.createElement('div');
    container.id = NATIVE_AD_CONTAINER_ID;

    host.appendChild(script);
    host.appendChild(container);

    return () => {
      if (host) {
        host.textContent = '';
      }
    };
  }, [shouldRender]);

  if (!shouldRender) return null;

  return (
    <div
      ref={hostRef}
      className={`w-full flex flex-col items-center justify-center overflow-hidden ${className}`}
    />
  );
};
