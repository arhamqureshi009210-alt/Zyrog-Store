import React, { useState } from 'react';
import { Download, Share, PlusSquare, Smartphone, X, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'outline' | 'subtle';
  label?: string;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'outline',
  label = 'Install App',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, installApp } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [installedToast, setInstalledToast] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await installApp();
      if (outcome === 'accepted') {
        setInstalledToast(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const styles =
    variant === 'primary'
      ? 'bg-[#F2A63B] text-[#101819] hover:bg-[#f5b459] border border-[#F2A63B]'
      : variant === 'subtle'
      ? 'bg-transparent text-[#062B2F] border border-[#062B2F]/25 hover:border-[#6C5CE7]'
      : 'bg-[#0E5960] text-[#E8F1EF] border border-[#E8F1EF]/25 hover:bg-[#146B73]';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${styles} ${className}`}
      >
        {installedToast ? (
          <>
            <CheckCircle2 className="w-4 h-4" />
            <span>Installed</span>
          </>
        ) : (
          <>
            <Download className="w-4 h-4" />
            <span>{label}</span>
          </>
        )}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#062B2F]/75 backdrop-blur-xs"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Install ZYROG App"
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#E8F1EF] border border-[#062B2F]/20 p-6 space-y-4 text-[#101819] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#062B2F] text-[#F2A63B] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-2xl font-semibold leading-tight text-[#101819]">
                    Install ZYROG App
                  </h3>
                  <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#0E5960]">
                    Quick Access · All Devices
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#062B2F] hover:bg-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-3 text-sm leading-relaxed text-[#101819]/85">
                <p>To install ZYROG on your iPhone or iPad:</p>
                <ol className="space-y-2.5 border-l-2 border-[#6C5CE7]/45 pl-4">
                  <li className="flex items-center gap-2">
                    <span>1. Tap the</span>
                    <Share className="w-4 h-4 inline text-[#0E5960] shrink-0" />
                    <strong>Share</strong>
                    <span>button in Safari.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span>2. Scroll down and tap</span>
                    <PlusSquare className="w-4 h-4 inline text-[#0E5960] shrink-0" />
                    <strong>Add to Home Screen</strong>.
                  </li>
                  <li>
                    3. Tap <strong>Add</strong> in the top-right corner.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-sm leading-relaxed text-[#101819]/85">
                <p>
                  Install ZYROG directly from your browser for quick access on phone, tablet, or desktop:
                </p>
                <ul className="space-y-2 border-l-2 border-[#6C5CE7]/45 pl-4">
                  <li>
                    <strong>Chrome / Android:</strong> Open the menu (⋮) → <em>Install app</em> or{' '}
                    <em>Add to Home screen</em>.
                  </li>
                  <li>
                    <strong>Chrome / Edge Desktop:</strong> Click the install icon in the right side of the address bar.
                  </li>
                </ul>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#F2A63B] text-[#101819] text-xs font-semibold uppercase tracking-[0.16em] cursor-pointer hover:bg-[#f5b459] transition-colors inline-flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Got It</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
