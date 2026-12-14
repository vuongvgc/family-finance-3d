import { useState } from 'react';
import { Share, Smartphone, X } from 'lucide-react';

const DISMISS_KEY = 'ff3d_ios_install_dismissed';

function detectIosInstallState(): { show: boolean; isSafari: boolean } {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { show: false, isSafari: false };
  }
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return { show: false, isSafari: false };

  const navStandalone = (navigator as unknown as { standalone?: boolean }).standalone === true;
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  if (navStandalone || mediaStandalone) return { show: false, isSafari: false };

  try {
    if (localStorage.getItem(DISMISS_KEY) === '1') return { show: false, isSafari: false };
  } catch {
    // ignore storage errors
  }

  const isOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|Zalo|FBAN|FBAV|Line/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !isOtherBrowser;
  return { show: true, isSafari };
}

export function IosInstallBanner() {
  const [state, setState] = useState<{ show: boolean; isSafari: boolean }>(() =>
    detectIosInstallState()
  );

  if (!state.show) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
    setState((s) => ({ ...s, show: false }));
  };

  return (
    <div className="pointer-events-none fixed top-[74px] inset-x-0 z-30 flex justify-center px-3">
      <div className="pointer-events-auto w-full max-w-md flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-slate-900/90 backdrop-blur-md text-white shadow-xl border border-white/15 text-[11px] leading-snug">
        <span className="w-7 h-7 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
          <Smartphone className="w-4 h-4" />
        </span>
        <div className="flex-1 min-w-0">
          {state.isSafari ? (
            <>
              <span className="font-extrabold text-sky-300">Cài lên iPhone: </span>
              Bấm <Share className="inline w-3.5 h-3.5 -mt-0.5 mx-0.5 text-sky-300" />{' '}
              <b>Chia sẻ</b> → <b>Thêm vào MH chính</b> để mở toàn màn hình như app.
            </>
          ) : (
            <>
              <span className="font-extrabold text-sky-300">Cài lên iPhone: </span>
              Mở link bằng <b>Safari</b> → <b>Chia sẻ</b> → <b>Thêm vào MH chính</b> để dùng như app.
            </>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Đóng hướng dẫn cài iPhone"
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
