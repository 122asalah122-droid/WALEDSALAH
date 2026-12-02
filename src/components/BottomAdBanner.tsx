import React, { useEffect, useState } from 'react';
import { vipBillingService } from '../services/vipBillingService';

const BANNER_320X50_SRC_DOC = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: 320px;
        height: 50px;
        overflow: hidden;
        background: #030712;
        background-color: #030712;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      iframe, div {
        background: transparent !important;
      }
    </style>
  </head>
  <body>
    <script>
      atOptions = {
        'key' : '241193cb4204c44c4e9f0855434a04f1',
        'format' : 'iframe',
        'height' : 50,
        'width' : 320,
        'params' : {}
      };
    </script>
    <script data-cfasync="false" src="https://bicea.org/22/241193cb4204c44c4e9f0855434a04f1"></script>
  </body>
</html>`;

export const BottomAdBanner: React.FC = () => {
  const [vipState, setVipState] = useState(() => {
    const snap = vipBillingService.getSnapshot();
    return { isVip: snap.isVip, isChecking: snap.isChecking };
  });

  useEffect(() => {
    return vipBillingService.subscribe((snap) => {
      setVipState({ isVip: snap.isVip, isChecking: snap.isChecking });
    });
  }, []);

  // Completely hide the bottom bar for VIP subscribers (and wait for initial check to avoid any flash)
  if (vipState.isVip || vipState.isChecking) {
    return null;
  }

  return (
    <div
      id="bottom-fixed-ad-bar"
      className="fixed bottom-0 inset-x-0 z-40 w-full bg-[#030712] border-t border-slate-800/80 flex items-center justify-center py-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]"
    >
      <div className="w-[320px] h-[50px] bg-[#030712] overflow-hidden flex items-center justify-center">
        <iframe
          title="Banner Ad"
          srcDoc={BANNER_320X50_SRC_DOC}
          width={320}
          height={50}
          scrolling="no"
          frameBorder={0}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
          className="w-[320px] h-[50px] border-0 bg-[#030712] block overflow-hidden"
        />
      </div>
    </div>
  );
};
