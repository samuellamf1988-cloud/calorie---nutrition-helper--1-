// components/SharePoster.tsx
import React from 'react';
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

  if (!posterDataUrl) return null;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = posterDataUrl;
    const safeName = (foodName || 'review').replace(/[^\w\u4e00-\u9fa5-]+/g, '_').slice(0, 24);
    a.download = `nutripulse-${safeName}-${Date.now()}.png`;
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17342A]/55 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={translations.posterModalTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FDFBF7] border border-[#E2DACA] rounded-[28px] shadow-2xl w-full max-w-md overflow-hidden animate-editorial-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAE3D5]">
          <div>
            <p className="editorial-eyebrow text-[#D4663A]">1080 × 1440 HD</p>
            <h3 className="font-editorial text-lg font-bold text-[#17342A]">
              {translations.posterModalTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-[#7A776E] hover:bg-[#EFEAE0] transition cursor-pointer"
            aria-label={translations.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center gap-4">
          {/* 真实 <img> 元素，支持微信 / iOS Safari 直接长按保存或转发 */}
          <div className="w-full max-h-[60vh] overflow-y-auto rounded-2xl border border-[#E2DACA] shadow-md bg-[#F6F3EC]">
            <img
              src={posterDataUrl}
              alt={translations.posterModalTitle}
              className="w-full h-auto block select-auto"
            />
          </div>

          <button
            type="button"
            onClick={handleDownload}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-[#17342A] text-[#F9F6EE] text-sm font-bold hover:bg-[#234B3D] shadow-md transition cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {translations.posterDownloadBtn}
          </button>

          <p className="inline-flex items-center justify-center gap-1.5 text-xs text-[#6E6C64] text-center leading-relaxed bg-[#F3EFE6] px-3.5 py-2 rounded-xl w-full">
            <Smartphone className="h-3.5 w-3.5 text-[#D4663A] shrink-0" />
            <span>{translations.posterHint}</span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SharePoster;
