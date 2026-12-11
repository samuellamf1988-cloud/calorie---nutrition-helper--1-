// components/SharePoster.tsx
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, Smartphone } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface SharePosterProps {
  posterDataUrl: string | null;
  foodName?: string;
  onClose: () => void;
}

/**
 * 小红书风 1080×1440 高清测评海报预览与保存弹窗
 * 兼顾桌面端一键下载与微信内置浏览器 / iOS Safari 长按真实 <img> 保存转发
 */
const SharePoster: React.FC<SharePosterProps> = ({ posterDataUrl, foodName, onClose }) => {
  const { translations } = useLanguage();

  useEffect(() => {
    if (!posterDataUrl) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [posterDataUrl, onClose]);

  if (!posterDataUrl) return null;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = posterDataUrl;
    const safeName = (foodName || 'review').replace(/[^\w\u4e00-\u9fa5-]+/g, '_').slice(0, 24);
    a.download = `nutripulse-${safeName}-${Date.now()}.png`;
    a.click();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto bg-[#2D231E]/55 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={translations.posterModalTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sm:my-auto bg-[#FFFDF9] border border-[#E8EAEE] rounded-t-[28px] sm:rounded-[28px] shadow-2xl w-full max-w-md overflow-hidden animate-bottom-sheet sm:animate-editorial-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8EAEE]">
          <div>
            <p className="editorial-eyebrow text-[#E06D44]">1080 × 1440 HD</p>
            <h3 className="font-editorial text-lg font-bold text-[#2D231E]">
              {translations.posterModalTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-[#7D6E66] hover:bg-[#F5ECE2] transition cursor-pointer"
            aria-label={translations.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center gap-4">
          {/* 真实 <img> 元素，支持微信 / iOS Safari 直接长按保存或转发 */}
          <div className="w-full max-h-[60vh] overflow-y-auto rounded-2xl border border-[#E8EAEE] shadow-md bg-[#F7F8FA]">
            <img
              src={posterDataUrl}
              alt={translations.posterModalTitle}
              className="w-full h-auto block select-auto"
            />
          </div>

          <button
            type="button"
            onClick={handleDownload}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-[#E06D44] text-white text-sm font-bold hover:bg-[#CC5C35] shadow-md shadow-[#E06D44]/25 transition cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {translations.posterDownloadBtn}
          </button>

          <p className="inline-flex items-center justify-center gap-1.5 text-xs text-[#6E6C64] text-center leading-relaxed bg-[#F2F3F7] px-3.5 py-2 rounded-xl w-full">
            <Smartphone className="h-3.5 w-3.5 text-[#D4663A] shrink-0" />
            <span>{translations.posterHint}</span>
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default SharePoster;
