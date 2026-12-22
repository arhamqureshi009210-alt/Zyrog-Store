import React, { useState } from 'react';
import { Download, Share, PlusSquare, Smartphone, X, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'outline' | 'subtle';
  label?: string;
  className?: string;
}

/**
 * Allows customers on Chrome, Edge, Android, Desktop, and iOS Safari
 * to install ZYROG as a standalone Web App (PWA). Auto-hides when already installed.
 */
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
      ? 'bg-[#800f2f] text-[#fff0f3] hover:bg-[#a4133c] border border-[#800f2f] dark:bg-[#ffccd5] dark:text-[#590d22] dark:border-[#ffccd5] dark:hover:bg-white'
      : variant === 'subtle'
      ? 'bg-transparent text-[#590d22] dark:text-[#ffccd5] border border-[#590d22]/25 dark:border-[#ffccd5]/25 hover:border-[#a4133c] dark:hover:border-[#ff8fa3]'
      : 'bg-[#fff0f3] dark:bg-[#220d14] text-[#590d22] dark:text-[#fff0f3] border border-[#590d22]/25 dark:border-[#ffccd5]/25 hover:bg-[#ffccd5]/40 dark:hover:bg-[#381520]';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors cursor-pointer whitespace-nowrap ${styles} ${className}`}
      >
        {installedToast ? (
          <>
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Installed</span>
          </>
        ) : (
          <>
            <Download className="w-3.5 h-3.5" />
            <span>{label}</span>
          </>
        )}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Install ZYROG App"
        >
          <div
            className="w-full max-w-md bg-[#fffafb] dark:bg-[#1d0b11] border border-[#590d22]/20 dark:border-[#ffccd5]/20 p-6 space-y-4 text-[#2b0b15] dark:text-[#fff0f3] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 bg-[#590d22] text-[#fff0f3] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-2xl font-semibold leading-tight">
                    Install ZYROG App
                  </h3>
                  <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#a4133c] dark:text-[#ff8fa3]">
                    Quick Access · All Devices
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1 text-[#800f2f] dark:text-[#ffccd5] hover:opacity-75 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-3 text-xs leading-relaxed text-[#590d22]/90 dark:text-[#ffccd5]/90">
                <p>To install ZYROG on your iPhone or iPad:</p>
                <ol className="space-y-2.5 border-l-2 border-[#c9184a]/40 pl-4">
                  <li className="flex items-center gap-2">
                    <span>1. Tap the</span>
                    <Share className="w-4 h-4 inline text-[#a4133c] dark:text-[#ff8fa3] shrink-0" />
                    <strong>Share</strong>
                    <span>button in Safari.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span>2. Scroll down and tap</span>
                    <PlusSquare className="w-4 h-4 inline text-[#a4133c] dark:text-[#ff8fa3] shrink-0" />
                    <strong>Add to Home Screen</strong>.
                  </li>
                  <li>3. Tap <strong>Add</strong> in the top-right corner.</li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs leading-relaxed text-[#590d22]/90 dark:text-[#ffccd5]/90">
                <p>Install ZYROG directly from your browser for an app-like experience on phone, tablet, or desktop:</p>
                <ul className="space-y-2 border-l-2 border-[#c9184a]/40 pl-4">
                  <li><strong>Chrome / Android:</strong> Open the menu (⋮) → <em>Install app</em> or <em>Add to Home screen</em>.</li>
                  <li><strong>Chrome / Edge Desktop:</strong> Click the install icon in the right side of the address bar.</li>
                </ul>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 bg-[#590d22] text-[#fff0f3] dark:bg-[#ffccd5] dark:text-[#590d22] text-[11px] font-semibold uppercase tracking-[0.2em] cursor-pointer hover:bg-[#800f2f] dark:hover:bg-white transition-colors inline-flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Got It</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
