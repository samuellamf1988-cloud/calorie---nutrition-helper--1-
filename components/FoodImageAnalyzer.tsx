// components/FoodImageAnalyzer.tsx
import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  Camera,
  Upload,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Plus,
  X,
  UtensilsCrossed,
  Award,
  KeyRound,
  Share2,
  Download,
  Flame,
  ShieldAlert,
  ArrowRight,
  Wand2,
} from 'lucide-react';
import LoadingSpinner from './LoadingSpinner';
import { analyzeFoodImage, MissingApiKeyError } from '../services/geminiService';
import { compressImageFile } from '../services/imageUtils';
import { renderSafeMarkdown } from '../services/markdownService';
import { getLocalDateString } from '../services/storageService';
import {
  convertCaloriesToEquivalents,
  createDemoFoodImageDataUrl,
  getDemoAnalysisResult,
} from '../services/burnConverter';
import { generateReviewPoster } from '../services/posterGenerator';
import { QUICK_FOOD_PRESETS } from '../constants';
import {
  AiPersona,
  FoodImageAnalysisResult,
  FoodLogEntry,
  MealType,
  TrafficLightLevel,
} from '../types';
import { useLanguage } from '../context/LanguageContext';

interface FoodImageAnalyzerProps {
  activeProfileId: string;
  isGuest: boolean;
  selectedDate: string;
  onAddFoodLog: (entry: Omit<FoodLogEntry, 'id' | 'createdAt'>) => void;
  onOpenSettings: () => void;
  onNavigateToProfiles: () => void;
}

const getDefaultMealByHour = (): MealType => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 10) return MealType.BREAKFAST;
  if (hour >= 10 && hour < 15) return MealType.LUNCH;
  if (hour >= 15 && hour < 21) return MealType.DINNER;
  return MealType.SNACK;
};

const MULTIPLIERS = [0.5, 0.75, 1, 1.5, 2];

const FoodImageAnalyzer: React.FC<FoodImageAnalyzerProps> = ({
  activeProfileId,
  isGuest,
  selectedDate,
  onAddFoodLog,
  onOpenSettings,
  onNavigateToProfiles,
}) => {
  const { translations, language } = useLanguage();
  const [mode, setMode] = useState<'ai' | 'manual'>('ai');
  const [persona, setPersona] = useState<AiPersona>('bestie');

  // AI 识图状态
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressedData, setCompressedData] = useState<{ base64: string; mimeType: string } | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<FoodImageAnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMissingKeyError, setIsMissingKeyError] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // 测评海报弹窗状态
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [isGeneratingPoster, setIsGeneratingPoster] = useState(false);

  // 一键记账参数
  const [portionMultiplier, setPortionMultiplier] = useState<number>(1);
  const [mealType, setMealType] = useState<MealType>(getDefaultMealByHour);
  const [logDate, setLogDate] = useState<string>(selectedDate || getLocalDateString());
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // 手动记账状态
  const [manualName, setManualName] = useState('');
  const [manualPortion, setManualPortion] = useState('');
  const [manualCalories, setManualCalories] = useState<string>('');
  const [manualProtein, setManualProtein] = useState<string>('0');
  const [manualCarbs, setManualCarbs] = useState<string>('0');
  const [manualFat, setManualFat] = useState<string>('0');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setLogDate(selectedDate);
  }, [selectedDate]);

  // 演示模式下切换语言或人设时自动同步展示
  useEffect(() => {
    if (isDemoMode) {
      setAnalysisResult(getDemoAnalysisResult(persona, language));
    }
  }, [isDemoMode, persona, language]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOpen(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  useEffect(() => {
    if (isCameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [isCameraOpen]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const mealLabelMap: Record<MealType, string> = {
    [MealType.BREAKFAST]: translations.mealBreakfast,
    [MealType.LUNCH]: translations.mealLunch,
    [MealType.DINNER]: translations.mealDinner,
    [MealType.SNACK]: translations.mealSnack,
  };

  const personaOptions: Array<{ id: AiPersona; label: string; emoji: string }> = [
    { id: 'bestie', label: translations.personaBestie, emoji: '💅' },
    { id: 'coach', label: translations.personaCoach, emoji: '🏋️' },
    { id: 'gentle', label: translations.personaGentle, emoji: '🌙' },
  ];

  const runAnalysis = useCallback(
    async (base64: string, mimeType: string, targetPersona: AiPersona) => {
      setIsLoading(true);
      setError(null);
      setIsMissingKeyError(false);
      setAnalysisResult(null);
      setPortionMultiplier(1);
      try {
        const result = await analyzeFoodImage(base64, mimeType, language, targetPersona);
        setAnalysisResult(result);
      } catch (err) {
        if (err instanceof MissingApiKeyError) {
          setIsMissingKeyError(true);
        }
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setIsLoading(false);
      }
    },
    [language],
  );

  const handleSelectPersona = (nextPersona: AiPersona) => {
    setPersona(nextPersona);
    if (isDemoMode) {
      setAnalysisResult(getDemoAnalysisResult(nextPersona, language));
    } else if (compressedData && !isLoading) {
      runAnalysis(compressedData.base64, compressedData.mimeType, nextPersona);
    }
  };

  const handleTryDemo = () => {
    stopCamera();
    setError(null);
    setIsMissingKeyError(false);
    setCompressedData(null);
    setIsDemoMode(true);
    setPortionMultiplier(1);
    setPreviewUrl(createDemoFoodImageDataUrl());
    setAnalysisResult(getDemoAnalysisResult(persona, language));
  };

  const processImageBlob = useCallback(
    async (blob: Blob) => {
      stopCamera();
      setIsDemoMode(false);
      setError(null);
      try {
        const compressed = await compressImageFile(blob);
        setPreviewUrl(compressed.dataUrl);
        setCompressedData({ base64: compressed.base64, mimeType: compressed.mimeType });
        await runAnalysis(compressed.base64, compressed.mimeType, persona);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    },
    [runAnalysis, stopCamera, persona],
  );

  // 支持全局 Ctrl+V 粘贴图片
  useEffect(() => {
    if (mode !== 'ai') return;
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            processImageBlob(file);
          }
          break;
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [mode, processImageBlob]);

  const handleOpenCamera = async () => {
    setError(null);
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraOpen(true);
    } catch {
      setError(translations.cameraPermissionDenied);
    }
  };

  const handleTakeSnapshot = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) processImageBlob(blob);
      },
      'image/jpeg',
      0.88,
    );
  };

  const handleGeneratePoster = async () => {
    if (!previewUrl || !analysisResult || !analysisResult.isFood) return;
    setIsGeneratingPoster(true);
    try {
      const dataUrl = await generateReviewPoster({
        imageSrc: previewUrl,
        result: analysisResult,
        portionMultiplier,
        language,
      });
      setPosterUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsGeneratingPoster(false);
    }
  };

  const handleDownloadPoster = () => {
    if (!posterUrl) return;
    const a = document.createElement('a');
    a.href = posterUrl;
    a.download = `nutripulse-review-${Date.now()}.png`;
    a.click();
  };

  const handleLogAiResult = () => {
    if (!analysisResult || analysisResult.estimatedCalories === null) return;
    onAddFoodLog({
      profileId: activeProfileId,
      date: logDate,
      mealType,
      name: analysisResult.foodName,
      calories: Math.round(analysisResult.estimatedCalories * portionMultiplier),
      macros: {
        protein: Math.round(analysisResult.macros.protein * portionMultiplier),
        carbs: Math.round(analysisResult.macros.carbs * portionMultiplier),
        fat: Math.round(analysisResult.macros.fat * portionMultiplier),
      },
      portionDescription:
        portionMultiplier === 1
          ? analysisResult.portionDescription
          : `${analysisResult.portionDescription} ×${portionMultiplier}`,
      healthScore: analysisResult.healthScore,
      source: 'ai',
      imageThumbnail: previewUrl || undefined,
    });
    showToast(translations.loggedSuccessToast.replace('{meal}', mealLabelMap[mealType]));
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim()) return;
    const calories = Math.max(0, Math.round(Number(manualCalories) || 0));
    onAddFoodLog({
      profileId: activeProfileId,
      date: logDate,
      mealType,
      name: manualName.trim(),
      calories,
      macros: {
        protein: Math.max(0, Math.round(Number(manualProtein) || 0)),
        carbs: Math.max(0, Math.round(Number(manualCarbs) || 0)),
        fat: Math.max(0, Math.round(Number(manualFat) || 0)),
      },
      portionDescription: manualPortion.trim() || undefined,
      source: 'manual',
    });
    setManualName('');
    setManualPortion('');
    setManualCalories('');
    setManualProtein('0');
    setManualCarbs('0');
    setManualFat('0');
    showToast(translations.loggedSuccessToast.replace('{meal}', mealLabelMap[mealType]));
  };

  const handleQuickPresetAdd = (preset: (typeof QUICK_FOOD_PRESETS)[number]) => {
    onAddFoodLog({
      profileId: activeProfileId,
      date: logDate,
      mealType,
      name: language === 'zh' ? preset.nameZh : preset.nameEn,
      calories: preset.calories,
      macros: { ...preset.macros },
      portionDescription: language === 'zh' ? preset.portionZh : preset.portionEn,
      source: 'preset',
    });
    showToast(translations.loggedSuccessToast.replace('{meal}', mealLabelMap[mealType]));
  };

  const adjustedCalories =
    analysisResult?.estimatedCalories !== null && analysisResult?.estimatedCalories !== undefined
      ? Math.round(analysisResult.estimatedCalories * portionMultiplier)
      : null;

  const burnEquivalents =
    adjustedCalories !== null ? convertCaloriesToEquivalents(adjustedCalories) : null;

  const trafficMeta: Record<
    TrafficLightLevel,
    { title: string; stamp: string; bannerCls: string; dotCls: string; stampCls: string }
  > = {
    green: {
      title: translations.trafficGreenTitle,
      stamp: translations.trafficGreenStamp,
      bannerCls: 'bg-[#E6F2EB] border-[#C2DFCE] text-[#19563F]',
      dotCls: 'bg-[#21875F]',
      stampCls: 'border-[#1F6B4E] text-[#1F6B4E] bg-[#F2FAF5]/95',
    },
    yellow: {
      title: translations.trafficYellowTitle,
      stamp: translations.trafficYellowStamp,
      bannerCls: 'bg-[#FAF1DF] border-[#EBD6AF] text-[#8E5A12]',
      dotCls: 'bg-[#D69222]',
      stampCls: 'border-[#B87616] text-[#B87616] bg-[#FDF9F0]/95',
    },
    red: {
      title: translations.trafficRedTitle,
      stamp: translations.trafficRedStamp,
      bannerCls: 'bg-[#FBE9E6] border-[#F0C8C1] text-[#A62F22]',
      dotCls: 'bg-[#D23F2E]',
      stampCls: 'border-[#C83E2E] text-[#C83E2E] bg-[#FDF5F3]/95',
    },
  };

  return (
    <div className="space-y-6">
      {/* Header + Mode Switch Pill */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="editorial-eyebrow text-[#D4663A] mb-1">
            {isGuest ? translations.guestModeBadge : 'MEAL CAPTURE & ASSASSIN LAB'}
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#17342A] tracking-tight">
            {translations.foodAnalyzerTitle}
          </h2>
          <p className="text-sm text-[#6E6C64] mt-1.5">{translations.foodAnalyzerSubtitle}</p>
        </div>

        <div className="inline-flex bg-[#EDE8DC] border border-[#E2DACA] p-1 rounded-full self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setMode('ai')}
            className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
              mode === 'ai'
                ? 'bg-[#17342A] text-[#F9F6EE] shadow-xs'
                : 'text-[#595B55] hover:text-[#17342A]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            {translations.tabAiScan}
          </button>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setMode('manual');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
              mode === 'manual'
                ? 'bg-[#17342A] text-[#F9F6EE] shadow-xs'
                : 'text-[#595B55] hover:text-[#17342A]'
            }`}
          >
            <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" />
            {translations.tabManualEntry}
          </button>
        </div>
      </div>

      {/* Persona Selector + Meal & Date Strip */}
      <div className="bento-card rounded-[24px] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        {mode === 'ai' ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[#7A776E] mr-1">
              {translations.personaLabel}:
            </span>
            {personaOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectPersona(opt.id)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  persona === opt.id
                    ? 'bg-[#D4663A] text-white shadow-xs'
                    : 'bg-[#F3EFE6] text-[#595B55] hover:bg-[#E7E0D1]'
                }`}
              >
                <span>{opt.emoji}</span>
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.values(MealType) as MealType[]).map((mt) => (
              <button
                key={mt}
                type="button"
                onClick={() => setMealType(mt)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  mealType === mt
                    ? 'bg-[#17342A] text-[#F9F6EE]'
                    : 'bg-[#F3EFE6] text-[#595B55] hover:bg-[#E7E0D1]'
                }`}
              >
                {mealLabelMap[mt]}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'ai' && (
            <select
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
              aria-label={translations.selectMealType}
              className="px-3 py-1.5 rounded-full bg-[#F8F5EE] border border-[#E2DACA] text-xs font-bold text-[#17342A] outline-none cursor-pointer"
            >
              {(Object.values(MealType) as MealType[]).map((mt) => (
                <option key={mt} value={mt}>
                  {mealLabelMap[mt]}
                </option>
              ))}
            </select>
          )}
          <input
            type="date"
            value={logDate}
            aria-label={translations.selectDate}
            onChange={(e) => e.target.value && setLogDate(e.target.value)}
            className="px-3 py-1.5 rounded-full bg-[#F8F5EE] border border-[#E2DACA] text-xs font-bold text-[#17342A] outline-none"
          />
        </div>
      </div>

      {/* Floating Success Toast */}
      {toastMsg && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#E6F1EA] border border-[#CBE0D4] text-[#1F5E47] text-sm font-bold animate-editorial-in">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {mode === 'ai' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Photo Capture & Dropzone */}
          <div className="lg:col-span-5 bento-card rounded-[30px] p-5 sm:p-6 space-y-4">
            {isCameraOpen ? (
              <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3]">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-3 inset-x-3 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleTakeSnapshot}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#D4663A] text-white text-xs font-bold whitespace-nowrap shadow-lg hover:bg-[#BC552C] transition cursor-pointer"
                  >
                    <Camera className="h-4 w-4 shrink-0" />
                    {translations.takeSnapshot}
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex items-center gap-1 px-4 py-2.5 rounded-full bg-black/60 text-white text-xs font-semibold whitespace-nowrap hover:bg-black/80 transition cursor-pointer"
                  >
                    <X className="h-4 w-4 shrink-0" />
                    {translations.closeCamera}
                  </button>
                </div>
              </div>
            ) : previewUrl ? (
              <div className="relative rounded-2xl overflow-hidden border border-[#E2DACA] bg-[#F3EFE6]">
                <img
                  src={previewUrl}
                  alt="Selected meal"
                  className="w-full max-h-72 object-cover"
                />
                {/* Overlay Stamp when rated */}
                {analysisResult?.isFood && (
                  <div
                    className={`absolute top-3 left-3 -rotate-6 px-3 py-1 rounded-full border-2 text-xs font-extrabold tracking-wide shadow-sm ${
                      trafficMeta[analysisResult.trafficLight].stampCls
                    }`}
                  >
                    {trafficMeta[analysisResult.trafficLight].stamp}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl(null);
                    setCompressedData(null);
                    setIsDemoMode(false);
                    setAnalysisResult(null);
                    setError(null);
                  }}
                  className="absolute top-3 right-3 p-2 rounded-full bg-[#17342A]/80 text-white hover:bg-[#17342A] transition cursor-pointer"
                  aria-label={translations.clearImage}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file && file.type.startsWith('image/')) {
                    processImageBlob(file);
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`rounded-[24px] border-2 border-dashed p-8 sm:p-10 text-center transition cursor-pointer ${
                  isDragging
                    ? 'border-[#17342A] bg-[#E8F2EC]/60'
                    : 'border-[#DDD4C4] bg-[#F8F5EE]/80 hover:border-[#B9AE97]'
                }`}
              >
                <div className="h-14 w-14 rounded-2xl bg-[#17342A] text-[#E9C37B] flex items-center justify-center mx-auto mb-3.5 shadow-sm">
                  <Camera className="h-6 w-6" />
                </div>
                <p className="font-editorial text-xl font-bold text-[#17342A]">
                  {translations.uploadImage}
                </p>
                <p className="text-xs text-[#7A776E] mt-1.5 leading-relaxed">
                  {translations.dropOrPasteHint}
                </p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) processImageBlob(file);
                e.target.value = '';
              }}
            />
            <canvas ref={canvasRef} className="hidden" />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 py-3 px-3 rounded-full bg-[#17342A] text-[#F9F6EE] text-xs font-bold whitespace-nowrap hover:bg-[#234B3D] transition cursor-pointer"
              >
                <Upload className="h-4 w-4 shrink-0" />
                <span>{translations.uploadImage}</span>
              </button>
              <button
                type="button"
                onClick={isCameraOpen ? stopCamera : handleOpenCamera}
                className="inline-flex items-center justify-center gap-1.5 py-3 px-3 rounded-full bg-[#EFEAE0] text-[#17342A] text-xs font-bold whitespace-nowrap hover:bg-[#E4DCCD] transition cursor-pointer"
              >
                <Camera className="h-4 w-4 shrink-0" />
                <span>{isCameraOpen ? translations.closeCamera : translations.captureImage}</span>
              </button>
            </div>

            {/* Try Demo Sample Button (works offline without API Key) */}
            {!previewUrl && (
              <button
                type="button"
                onClick={handleTryDemo}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full border border-[#E2DACA] bg-[#FDFBF7] text-[#D4663A] hover:bg-[#FBF0E6] text-xs font-bold whitespace-nowrap transition cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5 shrink-0" />
                <span>{translations.tryDemoBtn}</span>
              </button>
            )}

            {compressedData && !isLoading && (
              <button
                type="button"
                onClick={() => runAnalysis(compressedData.base64, compressedData.mimeType, persona)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full border border-[#E2DACA] text-[#595B55] hover:bg-[#F3EFE6] text-xs font-semibold whitespace-nowrap transition cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                <span>{translations.reanalyze}</span>
              </button>
            )}
          </div>

          {/* Right: Structured AI Result + Viral Elements */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bento-card rounded-[30px] p-5 sm:p-7 min-h-[340px]">
              {isLoading ? (
                <LoadingSpinner label={translations.analyzingFood} />
              ) : error ? (
                <div className="rounded-2xl bg-[#FBEAE8] border border-[#F0CFCB] p-5 space-y-3">
                  <div className="flex items-start gap-2.5 text-[#9E3228]">
                    <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                    <p className="text-sm font-semibold">{error}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isMissingKeyError && (
                      <button
                        type="button"
                        onClick={onOpenSettings}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#B23D32] text-white text-xs font-bold whitespace-nowrap hover:bg-[#963128] transition cursor-pointer"
                      >
                        <KeyRound className="h-3.5 w-3.5 shrink-0" />
                        {translations.openApiSettings}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleTryDemo}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FDFBF7] border border-[#E2DACA] text-[#17342A] text-xs font-bold whitespace-nowrap hover:bg-[#EFEAE0] transition cursor-pointer"
                    >
                      <Wand2 className="h-3.5 w-3.5 shrink-0 text-[#D4663A]" />
                      {translations.tryDemoBtn}
                    </button>
                  </div>
                </div>
              ) : analysisResult ? (
                <div className="space-y-5">
                  {/* 1. Traffic Light Assassin Banner */}
                  {analysisResult.isFood && (
                    <div
                      className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border ${
                        trafficMeta[analysisResult.trafficLight].bannerCls
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`h-3 w-3 rounded-full shrink-0 ${
                            trafficMeta[analysisResult.trafficLight].dotCls
                          }`}
                        />
                        <span className="text-sm font-extrabold">
                          {trafficMeta[analysisResult.trafficLight].title}
                        </span>
                      </div>
                      {analysisResult.healthScore !== null && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap">
                          <Award className="h-3.5 w-3.5" />
                          {analysisResult.healthScore}/10
                        </span>
                      )}
                    </div>
                  )}

                  {/* Dish Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-editorial text-2xl sm:text-3xl font-bold text-[#17342A]">
                        {analysisResult.foodName}
                      </h3>
                      {analysisResult.portionDescription && (
                        <p className="text-xs text-[#7A776E] mt-1">
                          {translations.portionLabel}: {analysisResult.portionDescription}
                        </p>
                      )}
                    </div>
                  </div>

                  {!analysisResult.isFood ? (
                    <div className="rounded-2xl bg-[#FBF2E7] border border-[#EBD4BC] p-4 text-sm text-[#7A3E1E] font-medium">
                      {translations.notFoodWarning}
                    </div>
                  ) : (
                    <>
                      {/* Calories + Macros Bento Strip */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="bento-forest rounded-2xl p-3.5 text-[#F9F6EE] text-center">
                          <p className="text-[11px] text-[#AFCBBC]">{translations.manualCalories}</p>
                          <p className="font-editorial text-2xl font-bold text-[#E9C37B] mt-0.5">
                            {adjustedCalories}
                          </p>
                        </div>
                        <div className="bg-[#E8F2EC] rounded-2xl p-3.5 text-center">
                          <p className="text-[11px] text-[#1F5E47] font-semibold">{translations.protein}</p>
                          <p className="font-editorial text-2xl font-bold text-[#17342A] mt-0.5">
                            {Math.round(analysisResult.macros.protein * portionMultiplier)}g
                          </p>
                        </div>
                        <div className="bg-[#FBF0E8] rounded-2xl p-3.5 text-center">
                          <p className="text-[11px] text-[#B24C24] font-semibold">{translations.carbs}</p>
                          <p className="font-editorial text-2xl font-bold text-[#17342A] mt-0.5">
                            {Math.round(analysisResult.macros.carbs * portionMultiplier)}g
                          </p>
                        </div>
                        <div className="bg-[#FAF3E3] rounded-2xl p-3.5 text-center">
                          <p className="text-[11px] text-[#966517] font-semibold">{translations.fat}</p>
                          <p className="font-editorial text-2xl font-bold text-[#17342A] mt-0.5">
                            {Math.round(analysisResult.macros.fat * portionMultiplier)}g
                          </p>
                        </div>
                      </div>

                      {/* 2. Reality Check Workout Burn Equivalents */}
                      {burnEquivalents && (
                        <div className="rounded-2xl bg-[#F8F5EE] border border-[#EAE3D5] p-4">
                          <p className="editorial-eyebrow text-[#8D897F] flex items-center gap-1.5 mb-2.5">
                            <Flame className="h-3.5 w-3.5 text-[#D4663A]" />
                            {translations.burnConvertTitle}
                          </p>
                          <div className="grid grid-cols-3 gap-2.5 text-center">
                            <div className="bg-[#FDFBF7] border border-[#EAE3D5] rounded-xl py-2.5 px-2">
                              <p className="font-editorial text-lg font-bold text-[#17342A]">
                                ≈ {burnEquivalents.riceBowls}
                              </p>
                              <p className="text-[11px] text-[#7A776E] font-medium mt-0.5">
                                {translations.burnRiceUnit}
                              </p>
                            </div>
                            <div className="bg-[#FDFBF7] border border-[#EAE3D5] rounded-xl py-2.5 px-2">
                              <p className="font-editorial text-lg font-bold text-[#D4663A]">
                                {burnEquivalents.jogMinutes}
                              </p>
                              <p className="text-[11px] text-[#7A776E] font-medium mt-0.5">
                                {translations.burnJogUnit}
                              </p>
                            </div>
                            <div className="bg-[#FDFBF7] border border-[#EAE3D5] rounded-xl py-2.5 px-2">
                              <p className="font-editorial text-lg font-bold text-[#2E6B55]">
                                {burnEquivalents.jumpRopeMinutes}
                              </p>
                              <p className="text-[11px] text-[#7A776E] font-medium mt-0.5">
                                {translations.burnRopeUnit}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* 3. AI Persona Roast + Practical Rescue Tip */}
                      <div className="rounded-[22px] bg-gradient-to-br from-[#FBF4EB] to-[#F6EFE2] border border-[#EBDCC7] p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4663A] text-white text-[11px] font-bold">
                            {personaOptions.find((p) => p.id === persona)?.emoji}{' '}
                            {personaOptions.find((p) => p.id === persona)?.label} ·{' '}
                            {translations.roastLabel}
                          </span>
                        </div>
                        <p className="font-editorial text-lg sm:text-xl font-bold text-[#17342A] leading-snug">
                          “{analysisResult.roastComment}”
                        </p>
                        {analysisResult.rescueTip && (
                          <div className="flex items-start gap-2 pt-2.5 border-t border-[#E6D6BF] text-xs text-[#1F5E47] font-semibold leading-relaxed">
                            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#2E6B55]" />
                            <span>
                              <strong>
                                {translations.rescueLabel}
                                {language === 'zh' ? '：' : ': '}
                              </strong>
                              {analysisResult.rescueTip}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Portion Multiplier + Action Buttons (Poster + Log) */}
                      <div className="p-4 rounded-2xl bg-[#F8F5EE] border border-[#EAE3D5] space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A776E]">
                            {translations.portionMultiplier}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {MULTIPLIERS.map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setPortionMultiplier(m)}
                                className={`px-2.5 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                                  portionMultiplier === m
                                    ? 'bg-[#17342A] text-[#F9F6EE]'
                                    : 'bg-[#FDFBF7] border border-[#E2DACA] text-[#595B55] hover:border-[#B9AE97]'
                                }`}
                              >
                                {m}x
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={handleGeneratePoster}
                            disabled={isGeneratingPoster}
                            className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#D4663A] text-white text-xs font-bold whitespace-nowrap hover:bg-[#BC552C] shadow-sm shadow-[#D4663A]/25 disabled:opacity-50 transition cursor-pointer"
                          >
                            <Share2 className="h-4 w-4 shrink-0" />
                            <span>
                              {isGeneratingPoster
                                ? translations.posterGenerating
                                : translations.generatePosterBtn}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={handleLogAiResult}
                            className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#17342A] text-[#F9F6EE] text-xs font-bold whitespace-nowrap hover:bg-[#234B3D] transition cursor-pointer"
                          >
                            <Plus className="h-4 w-4 shrink-0" />
                            <span>{translations.logToDiary}</span>
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Detailed Evaluation & Advice */}
                  {(analysisResult.evaluation || analysisResult.advice) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                      {analysisResult.evaluation && (
                        <div className="p-4 rounded-2xl bg-[#F8F5EE] border border-[#EAE3D5]">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#1F5E47] mb-1.5">
                            {translations.evaluationLabel}
                          </p>
                          <div
                            className="markdown-body text-xs"
                            dangerouslySetInnerHTML={{
                              __html: renderSafeMarkdown(analysisResult.evaluation),
                            }}
                          />
                        </div>
                      )}
                      {analysisResult.advice && (
                        <div className="p-4 rounded-2xl bg-[#FAF3E8] border border-[#EFE0C9]">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#B24C24] mb-1.5">
                            {translations.adviceLabel}
                          </p>
                          <div
                            className="markdown-body text-xs"
                            dangerouslySetInnerHTML={{
                              __html: renderSafeMarkdown(analysisResult.advice),
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-full min-h-[290px] flex flex-col items-center justify-center text-center px-4">
                  <div className="h-16 w-16 rounded-2xl bg-[#EFEAE0] text-[#17342A] flex items-center justify-center mb-4">
                    <Sparkles className="h-7 w-7 text-[#D4663A]" />
                  </div>
                  <p className="font-editorial text-2xl font-bold text-[#17342A]">
                    {translations.foodAnalyzerTitle}
                  </p>
                  <p className="text-xs text-[#7A776E] mt-2 max-w-sm leading-relaxed">
                    {translations.foodAnalyzerSubtitle}
                  </p>
                  <button
                    type="button"
                    onClick={handleTryDemo}
                    className="mt-5 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#17342A] text-[#F9F6EE] text-xs font-bold hover:bg-[#234B3D] transition cursor-pointer"
                  >
                    <Wand2 className="h-3.5 w-3.5 text-[#E9C37B]" />
                    {translations.tryDemoBtn}
                  </button>
                </div>
              )}
            </div>

            {/* Post-Scan Conversion Banner for Guest Users */}
            {isGuest && analysisResult?.isFood && (
              <div className="bento-forest rounded-[26px] p-5 text-[#F9F6EE] flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-editorial-in">
                <div>
                  <p className="font-editorial text-lg font-bold text-[#F9F6EE]">
                    {translations.guestProfilePromptTitle}
                  </p>
                  <p className="text-xs text-[#B5D1C2] mt-1 leading-relaxed">
                    {translations.guestProfilePromptDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onNavigateToProfiles}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#E9C37B] text-[#17342A] text-xs font-extrabold whitespace-nowrap hover:bg-[#F3D291] transition cursor-pointer shrink-0"
                >
                  {translations.guestProfilePromptBtn}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Manual + Quick Presets View */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Manual Entry Form */}
          <form
            onSubmit={handleManualSubmit}
            className="lg:col-span-5 bento-card rounded-[30px] p-6 space-y-4"
          >
            <div>
              <p className="editorial-eyebrow text-[#8D897F]">CUSTOM ENTRY</p>
              <h3 className="font-editorial text-2xl font-bold text-[#17342A] mt-0.5">
                {translations.tabManualEntry}
              </h3>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4B504B] mb-1.5">
                {translations.manualFoodName}
              </label>
              <input
                type="text"
                required
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder={translations.manualFoodNamePlaceholder}
                className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#E2DACA] focus:bg-white focus:border-[#17342A] outline-none text-sm text-[#17342A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4B504B] mb-1.5">
                  {translations.manualCalories}
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={manualCalories}
                  onChange={(e) => setManualCalories(e.target.value)}
                  placeholder="350"
                  className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#E2DACA] focus:bg-white focus:border-[#17342A] outline-none text-sm font-bold text-[#17342A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4B504B] mb-1.5">
                  {translations.manualPortion}
                </label>
                <input
                  type="text"
                  value={manualPortion}
                  onChange={(e) => setManualPortion(e.target.value)}
                  placeholder={translations.manualPortionPlaceholder}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#E2DACA] focus:bg-white focus:border-[#17342A] outline-none text-sm text-[#17342A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#1F5E47] mb-1">
                  {translations.protein} (g)
                </label>
                <input
                  type="number"
                  min={0}
                  value={manualProtein}
                  onChange={(e) => setManualProtein(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#E8F2EC]/60 border border-[#CBE0D4] text-sm font-bold text-[#17342A] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#B24C24] mb-1">
                  {translations.carbs} (g)
                </label>
                <input
                  type="number"
                  min={0}
                  value={manualCarbs}
                  onChange={(e) => setManualCarbs(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FBF0E8]/70 border border-[#F0D2C2] text-sm font-bold text-[#17342A] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#966517] mb-1">
                  {translations.fat} (g)
                </label>
                <input
                  type="number"
                  min={0}
                  value={manualFat}
                  onChange={(e) => setManualFat(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF3E3]/70 border border-[#ECD9B8] text-sm font-bold text-[#17342A] outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-[#17342A] text-[#F9F6EE] text-sm font-bold hover:bg-[#234B3D] shadow-md shadow-[#17342A]/20 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {translations.addManualEntry}
            </button>
          </form>

          {/* Quick Presets Bento Grid */}
          <div className="lg:col-span-7 bento-card rounded-[30px] p-6">
            <p className="editorial-eyebrow text-[#8D897F]">QUICK PRESETS</p>
            <h3 className="font-editorial text-2xl font-bold text-[#17342A] mt-0.5 mb-5">
              {translations.quickPresetsTitle}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {QUICK_FOOD_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#F8F5EE] border border-[#EAE3D5] hover:border-[#C9BEA8] hover:bg-[#FDFBF7] transition"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#17342A] truncate">
                      {language === 'zh' ? preset.nameZh : preset.nameEn}
                    </p>
                    <p className="text-xs text-[#7A776E] mt-1">
                      <strong className="font-editorial text-sm text-[#17342A]">
                        {preset.calories}
                      </strong>{' '}
                      kcal · P{preset.macros.protein} C{preset.macros.carbs} F{preset.macros.fat}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleQuickPresetAdd(preset)}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#FDFBF7] border border-[#DDD4C4] text-[#17342A] font-bold text-xs whitespace-nowrap hover:bg-[#17342A] hover:text-[#F9F6EE] hover:border-[#17342A] transition cursor-pointer shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    {translations.quickAddBtn}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Shareable Xiaohongshu Poster Preview Modal */}
      {posterUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17342A]/55 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={translations.posterModalTitle}
        >
          <div className="bg-[#FDFBF7] border border-[#E2DACA] rounded-[28px] shadow-2xl w-full max-w-md overflow-hidden animate-editorial-in">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAE3D5]">
              <h3 className="font-editorial text-lg font-bold text-[#17342A]">
                {translations.posterModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setPosterUrl(null)}
                className="p-2 rounded-full text-[#7A776E] hover:bg-[#EFEAE0] transition cursor-pointer"
                aria-label={translations.close}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 flex flex-col items-center gap-4">
              <div className="w-full max-h-[62vh] overflow-y-auto rounded-2xl border border-[#E2DACA] shadow-md">
                <img
                  src={posterUrl}
                  alt={translations.posterModalTitle}
                  className="w-full h-auto block"
                />
              </div>
              <p className="text-xs text-[#7A776E] text-center">{translations.posterHint}</p>
              <button
                type="button"
                onClick={handleDownloadPoster}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-[#17342A] text-[#F9F6EE] text-sm font-bold hover:bg-[#234B3D] shadow-md transition cursor-pointer"
              >
                <Download className="h-4 w-4" />
                {translations.posterDownloadBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FoodImageAnalyzer;
