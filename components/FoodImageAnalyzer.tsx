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
  RotateCw,
  Layers,
} from 'lucide-react';
import SharePoster from './SharePoster';
import {
  AnimatedNumber,
  BurstParticles,
  LiquidPillGroup,
  RippleButton,
  SpotlightCard,
  StrokeCheckmark,
} from './MotionPrimitives';
import { MissingApiKeyError } from '../services/geminiService';
import { getAiClient } from '../services/aiClient';
import { compressImageFile } from '../services/imageUtils';
import { renderSafeMarkdown } from '../services/markdownService';
import { getLocalDateString } from '../services/storageService';
import {
  convertCaloriesToEquivalents,
  createDemoFoodImageDataUrl,
  DemoSampleId,
  getDemoAnalysisResult,
  getFallbackPersonaComments,
  inferTrafficLight,
} from '../services/burnConverter';
import { generateReviewPoster } from '../services/posterGenerator';
import { QUICK_FOOD_PRESETS } from '../constants';
import {
  AiPersona,
  AiQuotaInfo,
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

const MULTIPLIERS = [0.5, 0.75, 1, 1.25, 1.5, 2];

const SWIPE_DECK_SAMPLES: Array<{
  id: DemoSampleId;
  titleZh: string;
  titleEn: string;
  tagZh: string;
  tagEn: string;
  accent: string;
}> = [
  {
    id: 'boba',
    titleZh: '黑糖芝士波波奶茶',
    titleEn: 'Brown Sugar Cheese Boba',
    tagZh: '580 kcal · 热量刺客',
    tagEn: '580 kcal · Assassin',
    accent: '#E06D44',
  },
  {
    id: 'salad',
    titleZh: '牛油果鸡胸轻食碗',
    titleEn: 'Avocado Chicken Bowl',
    tagZh: '340 kcal · 干净减脂',
    tagEn: '340 kcal · Clean Fuel',
    accent: '#4D8B68',
  },
  {
    id: 'fried',
    titleZh: '脆皮炸鸡配冰可乐',
    titleEn: 'Crispy Fried Chicken',
    tagZh: '760 kcal · 高脂预警',
    tagEn: '760 kcal · High Fat',
    accent: '#C83E2E',
  },
];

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
  const [demoSampleId, setDemoSampleId] = useState<DemoSampleId>('boba');
  const [analysisResult, setAnalysisResult] = useState<FoodImageAnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMissingKeyError, setIsMissingKeyError] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // 测评海报与免费额度占位状态
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [isGeneratingPoster, setIsGeneratingPoster] = useState(false);
  const [quotaInfo, setQuotaInfo] = useState<AiQuotaInfo | null>(null);

  // 一键记账参数
  const [portionMultiplier, setPortionMultiplier] = useState<number>(1);
  const [mealType, setMealType] = useState<MealType>(getDefaultMealByHour);
  const [logDate, setLogDate] = useState<string>(selectedDate || getLocalDateString());
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // 高级交互动效状态：照片跟手拖拽旋转 / 堆叠抽卡 / 3D翻面 / 爆散勾选 / 液态滑块
  const [dragX, setDragX] = useState(0);
  const [isDraggingCard, setIsDraggingCard] = useState(false);
  const dragStartXRef = useRef<number | null>(null);
  const [deckIndex, setDeckIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [justLogged, setJustLogged] = useState(false);
  const [isSlidingPortion, setIsSlidingPortion] = useState(false);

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
      setAnalysisResult(getDemoAnalysisResult(persona, language, demoSampleId));
    }
  }, [isDemoMode, persona, language, demoSampleId]);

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
        const envelope = await getAiClient().analyzeFoodImage(
          base64,
          mimeType,
          language,
          targetPersona,
        );
        setAnalysisResult(envelope.data);
        setQuotaInfo(envelope.quota);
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

  // 单次识别已返回 3 种人设金句，切换人设零等待、零二次扣费！
  const handleSelectPersona = (nextPersona: AiPersona) => {
    setPersona(nextPersona);
    if (isDemoMode) {
      setAnalysisResult(getDemoAnalysisResult(nextPersona, language, demoSampleId));
      return;
    }
    if (analysisResult?.personaComments?.[nextPersona]) {
      setAnalysisResult((prev) =>
        prev
          ? {
              ...prev,
              persona: nextPersona,
              roastComment: prev.personaComments[nextPersona],
            }
          : prev,
      );
    }
  };

  const handleTryDemo = (targetId: DemoSampleId = SWIPE_DECK_SAMPLES[deckIndex % SWIPE_DECK_SAMPLES.length].id) => {
    stopCamera();
    setError(null);
    setIsMissingKeyError(false);
    setCompressedData(null);
    setIsDemoMode(true);
    setDemoSampleId(targetId);
    setIsFlipped(false);
    setPortionMultiplier(1);
    setPreviewUrl(createDemoFoodImageDataUrl(targetId));
    setAnalysisResult(getDemoAnalysisResult(persona, language, targetId));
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
        persona,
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
    setBurstKey((k) => k + 1);
    setJustLogged(true);
    window.setTimeout(() => setJustLogged(false), 1600);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim()) return;
    const calories = Math.max(0, Math.round(Number(manualCalories) || 0));
    const macros = {
      protein: Math.max(0, Math.round(Number(manualProtein) || 0)),
      carbs: Math.max(0, Math.round(Number(manualCarbs) || 0)),
      fat: Math.max(0, Math.round(Number(manualFat) || 0)),
    };
    const foodName = manualName.trim();
    onAddFoodLog({
      profileId: activeProfileId,
      date: logDate,
      mealType,
      name: foodName,
      calories,
      macros,
      portionDescription: manualPortion.trim() || undefined,
      source: 'manual',
    });
    const light = inferTrafficLight(calories, macros);
    const roast = getFallbackPersonaComments(foodName, calories, light, language)[persona];
    setManualName('');
    setManualPortion('');
    setManualCalories('');
    setManualProtein('0');
    setManualCarbs('0');
    setManualFat('0');
    showToast(
      `${translations.loggedSuccessToast.replace('{meal}', mealLabelMap[mealType])} ${roast}`,
    );
  };

  const handleQuickPresetAdd = (preset: (typeof QUICK_FOOD_PRESETS)[number]) => {
    const foodName = language === 'zh' ? preset.nameZh : preset.nameEn;
    onAddFoodLog({
      profileId: activeProfileId,
      date: logDate,
      mealType,
      name: foodName,
      calories: preset.calories,
      macros: { ...preset.macros },
      portionDescription: language === 'zh' ? preset.portionZh : preset.portionEn,
      source: 'preset',
    });
    const light = inferTrafficLight(preset.calories, preset.macros);
    const roast = getFallbackPersonaComments(foodName, preset.calories, light, language)[persona];
    showToast(
      `${translations.loggedSuccessToast.replace('{meal}', mealLabelMap[mealType])} ${roast}`,
    );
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
      {/* Header + Mode Switch Pill (手机竖屏单列：标题独立占满一行，不被切换条挤压) */}
      <div className="flex flex-col gap-3">
        <div>
          <p className="editorial-eyebrow text-[#D4663A] mb-1">
            {isGuest ? translations.guestModeBadge : 'MEAL CAPTURE & ASSASSIN LAB'}
          </p>
          <h2 className="font-editorial text-2xl font-bold text-[#2D231E] tracking-tight leading-snug">
            {translations.foodAnalyzerTitle}
          </h2>
          <p className="text-xs text-[#6E6C64] mt-1">{translations.foodAnalyzerSubtitle}</p>
        </div>

        <LiquidPillGroup
          items={[
            { id: 'ai', label: translations.tabAiScan, icon: Sparkles },
            { id: 'manual', label: translations.tabManualEntry, icon: UtensilsCrossed },
          ]}
          activeId={mode}
          onChange={(next) => {
            if (next === 'manual') stopCamera();
            setMode(next);
          }}
          containerClassName="bg-[#F2F3F7] border border-[#E6E8EE] p-1 rounded-full self-start shrink-0"
          indicatorClassName="bg-[#E06D44] shadow-xs"
          buttonClassName="px-3.5 py-1.5 text-xs font-bold"
          activeTextClassName="text-white"
          inactiveTextClassName="text-[#6D5F57] hover:text-[#2D231E]"
        />
      </div>

      {/* Persona Selector + Meal & Date Strip (三颗人设胶囊一行等分排齐，绝不折行) */}
      <div className="bento-card rounded-[24px] p-3.5 space-y-2.5">
        {mode === 'ai' ? (
          <div className="space-y-2">
            <span className="block text-[11px] font-bold text-[#7A776E]">
              {translations.personaLabel}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {personaOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectPersona(opt.id)}
                  className={`inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-full text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap transition cursor-pointer spring-press ${
                    persona === opt.id
                      ? 'bg-[#E06D44] text-white shadow-xs'
                      : 'bg-[#F2F3F7] text-[#595B55] hover:bg-[#E5E7EE]'
                  }`}
                >
                  <span className="shrink-0">{opt.emoji}</span>
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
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
                    ? 'bg-[#E06D44] text-[#F9F6EE]'
                    : 'bg-[#F2F3F7] text-[#595B55] hover:bg-[#E5E7EE]'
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
              className="px-3 py-1.5 rounded-full bg-[#F7F8FA] border border-[#E6E8EE] text-xs font-bold text-[#2D231E] outline-none cursor-pointer"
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
            className="px-3 py-1.5 rounded-full bg-[#F7F8FA] border border-[#E6E8EE] text-xs font-bold text-[#2D231E] outline-none"
          />
        </div>
      </div>

      {/* Floating Success Toast */}
      {toastMsg && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#E6F1EA] border border-[#F5D6C6] text-[#1F5E47] text-sm font-bold animate-editorial-in">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {mode === 'ai' ? (
        <div className="flex flex-col gap-4">
          {/* Top: Photo Capture & Dropzone + 跟手旋转/堆叠抽卡 */}
          <SpotlightCard staggerIndex={0} className="bento-card rounded-[28px] p-4 sm:p-5 space-y-3.5">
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
                  <RippleButton
                    type="button"
                    onClick={handleTakeSnapshot}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#E06D44] text-white text-xs font-bold whitespace-nowrap shadow-lg hover:bg-[#CC5C35] cursor-pointer"
                  >
                    <Camera className="h-4 w-4 shrink-0" />
                    {translations.takeSnapshot}
                  </RippleButton>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex items-center gap-1 px-4 py-2.5 rounded-full bg-black/60 text-white text-xs font-semibold whitespace-nowrap hover:bg-black/80 transition cursor-pointer spring-press"
                  >
                    <X className="h-4 w-4 shrink-0" />
                    {translations.closeCamera}
                  </button>
                </div>
              </div>
            ) : previewUrl ? (
              <div
                onPointerDown={(e) => {
                  dragStartXRef.current = e.clientX;
                  setIsDraggingCard(true);
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (dragStartXRef.current === null) return;
                  setDragX(e.clientX - dragStartXRef.current);
                }}
                onPointerUp={() => {
                  if (Math.abs(dragX) > 95) {
                    // 滑过阈值抽走当前照片，露出下一张示例或重置
                    setPreviewUrl(null);
                    setCompressedData(null);
                    setIsDemoMode(false);
                    setAnalysisResult(null);
                    setError(null);
                    setDeckIndex((i) => (i + 1) % SWIPE_DECK_SAMPLES.length);
                  }
                  dragStartXRef.current = null;
                  setIsDraggingCard(false);
                  setDragX(0);
                }}
                onPointerCancel={() => {
                  dragStartXRef.current = null;
                  setIsDraggingCard(false);
                  setDragX(0);
                }}
                style={{
                  transform: `translateX(${dragX}px) rotate(${(dragX * 0.06).toFixed(2)}deg)`,
                  opacity: Math.max(0.45, 1 - Math.abs(dragX) / 260),
                  transition: isDraggingCard
                    ? 'none'
                    : 'transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 300ms ease',
                }}
                className="relative rounded-2xl overflow-hidden border border-[#E8EAEE] bg-[#F7F8FA] touch-pan-y select-none cursor-grab active:cursor-grabbing"
              >
                <img
                  src={previewUrl}
                  alt="Selected meal"
                  draggable={false}
                  className="w-full max-h-72 object-cover pointer-events-none"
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
                <span className="absolute bottom-2.5 left-3 px-2.5 py-0.5 rounded-full bg-[#2D231E]/65 text-white text-[10px] font-semibold backdrop-blur-xs">
                  {language === 'zh' ? '← 左右滑动照片切走 →' : '← Swipe photo to dismiss →'}
                </span>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    setPreviewUrl(null);
                    setCompressedData(null);
                    setIsDemoMode(false);
                    setAnalysisResult(null);
                    setError(null);
                  }}
                  className="absolute top-3 right-3 p-2 rounded-full bg-[#2D231E]/80 text-white hover:bg-[#CC5C35] transition cursor-pointer spring-press"
                  aria-label={translations.clearImage}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-3">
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
                  className={`rounded-[24px] border-2 border-dashed p-7 sm:p-8 text-center transition cursor-pointer ${
                    isDragging
                      ? 'border-[#E06D44] bg-[#FDF0EA]/60'
                      : 'border-[#E5D7C6] bg-[#F7F8FA]/85 hover:border-[#C9B6A1]'
                  }`}
                >
                  <div className="h-14 w-14 rounded-2xl bg-[#E06D44] text-[#FFFDF9] flex items-center justify-center mx-auto mb-3.5 shadow-sm shadow-[#E06D44]/25">
                    <Camera className="h-6 w-6" />
                  </div>
                  <p className="font-editorial text-xl font-bold text-[#2D231E]">
                    {translations.uploadImage}
                  </p>
                  <p className="text-xs text-[#7D6E66] mt-1.5 leading-relaxed">
                    {translations.dropOrPasteHint}
                  </p>
                </div>

                {/* 可滑走的堆叠体验卡：后面压着的卡露边可见 */}
                <div className="relative h-[78px] mt-1 select-none">
                  {[2, 1, 0].map((offset) => {
                    const item = SWIPE_DECK_SAMPLES[(deckIndex + offset) % SWIPE_DECK_SAMPLES.length];
                    const isFront = offset === 0;
                    return (
                      <div
                        key={item.id}
                        onPointerDown={
                          isFront
                            ? (e) => {
                                dragStartXRef.current = e.clientX;
                                setIsDraggingCard(true);
                                e.currentTarget.setPointerCapture(e.pointerId);
                              }
                            : undefined
                        }
                        onPointerMove={
                          isFront
                            ? (e) => {
                                if (dragStartXRef.current === null) return;
                                setDragX(e.clientX - dragStartXRef.current);
                              }
                            : undefined
                        }
                        onPointerUp={
                          isFront
                            ? () => {
                                if (Math.abs(dragX) > 70) {
                                  setDeckIndex((i) => (i + 1) % SWIPE_DECK_SAMPLES.length);
                                } else if (Math.abs(dragX) < 8) {
                                  handleTryDemo(item.id);
                                }
                                dragStartXRef.current = null;
                                setIsDraggingCard(false);
                                setDragX(0);
                              }
                            : undefined
                        }
                        style={{
                          transform: isFront
                            ? `translateX(${dragX}px) rotate(${(dragX * 0.05).toFixed(2)}deg)`
                            : `translateY(${offset * 6}px) scale(${1 - offset * 0.04})`,
                          zIndex: 10 - offset,
                          opacity: isFront ? Math.max(0.45, 1 - Math.abs(dragX) / 220) : 1 - offset * 0.16,
                          transition:
                            isFront && isDraggingCard
                              ? 'none'
                              : 'transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 260ms ease',
                        }}
                        className={`absolute inset-x-0 top-0 h-[64px] px-4 rounded-2xl border flex items-center justify-between touch-pan-y ${
                          isFront
                            ? 'bg-[#FFFDF9] border-[#E6E8EE] shadow-sm cursor-grab active:cursor-grabbing'
                            : 'bg-[#F6EDE3] border-[#E8DACA]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-8 w-8 rounded-xl flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: item.accent }}
                          >
                            <Layers className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#2D231E] truncate">
                              {language === 'zh' ? item.titleZh : item.titleEn}
                            </p>
                            <p className="text-[11px] text-[#7D6E66] truncate">
                              {language === 'zh' ? item.tagZh : item.tagEn}
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-[#E06D44] whitespace-nowrap shrink-0">
                          {language === 'zh' ? '滑走 / 点测' : 'Swipe / Try'}
                        </span>
                      </div>
                    );
                  })}
                </div>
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
              <RippleButton
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 py-3 px-3 rounded-full bg-[#E06D44] text-white text-xs font-bold whitespace-nowrap hover:bg-[#CC5C35] cursor-pointer"
              >
                <Upload className="h-4 w-4 shrink-0" />
                <span>{translations.uploadImage}</span>
              </RippleButton>
              <RippleButton
                type="button"
                onClick={isCameraOpen ? stopCamera : handleOpenCamera}
                rippleColor="rgba(224, 109, 68, 0.22)"
                className="inline-flex items-center justify-center gap-1.5 py-3 px-3 rounded-full bg-[#F2F3F7] text-[#2D231E] text-xs font-bold whitespace-nowrap hover:bg-[#E6E8EE] cursor-pointer"
              >
                <Camera className="h-4 w-4 shrink-0" />
                <span>{isCameraOpen ? translations.closeCamera : translations.captureImage}</span>
              </RippleButton>
            </div>

            {/* Try Demo Sample Button (works offline without API Key) */}
            {!previewUrl && (
              <RippleButton
                type="button"
                onClick={() => handleTryDemo()}
                rippleColor="rgba(224, 109, 68, 0.2)"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full border border-[#E6E8EE] bg-[#FFFDF9] text-[#E06D44] hover:bg-[#FDF0EA] text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5 shrink-0" />
                <span>{translations.tryDemoBtn}</span>
              </RippleButton>
            )}

            {compressedData && !isLoading && (
              <RippleButton
                type="button"
                onClick={() => runAnalysis(compressedData.base64, compressedData.mimeType, persona)}
                rippleColor="rgba(224, 109, 68, 0.2)"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full border border-[#E6E8EE] text-[#6D5F57] hover:bg-[#F7F8FA] text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                <span>{translations.reanalyze}</span>
              </RippleButton>
            )}
          </SpotlightCard>

          {/* Bottom: Structured AI Result + Viral Elements */}
          <div className="space-y-4">
            <SpotlightCard staggerIndex={1} className="bento-card rounded-[28px] p-4 sm:p-5 min-h-[280px]">
              {isLoading ? (
                /* 等高骨架落位：骨架高度结构与真实结果1:1对齐，到达时不跳动 */
                <div className="space-y-5" aria-busy="true" aria-label={translations.analyzingFood}>
                  <div className="h-12 w-full rounded-2xl skeleton-shimmer" />
                  <div className="space-y-2">
                    <div className="h-8 w-52 rounded-xl skeleton-shimmer" />
                    <div className="h-3.5 w-36 rounded-lg skeleton-shimmer" />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="h-[76px] rounded-2xl skeleton-shimmer" />
                    <div className="h-[76px] rounded-2xl skeleton-shimmer" />
                    <div className="h-[76px] rounded-2xl skeleton-shimmer" />
                    <div className="h-[76px] rounded-2xl skeleton-shimmer" />
                  </div>
                  <div className="h-[96px] w-full rounded-2xl skeleton-shimmer" />
                  <div className="h-[132px] w-full rounded-[22px] skeleton-shimmer" />
                  <div className="h-[104px] w-full rounded-2xl skeleton-shimmer" />
                </div>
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
                      onClick={() => handleTryDemo()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FDFBF7] border border-[#E6E8EE] text-[#2D231E] text-xs font-bold whitespace-nowrap hover:bg-[#EFEFF4] transition cursor-pointer"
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

                  {/* Dish Header + 3D 翻面切换按钮 (不折行稳居右上角) */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#2D231E] leading-snug">
                        {analysisResult.foodName}
                      </h3>
                      {analysisResult.portionDescription && (
                        <p className="text-xs text-[#7D6E66] mt-1">
                          {translations.portionLabel}: {analysisResult.portionDescription}
                        </p>
                      )}
                    </div>
                    {analysisResult.isFood && (
                      <button
                        type="button"
                        onClick={() => setIsFlipped((f) => !f)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F5ECE2] hover:bg-[#EADFD1] text-[#2D231E] text-[11px] font-bold whitespace-nowrap shrink-0 transition cursor-pointer spring-press"
                      >
                        <RotateCw
                          className={`h-3.5 w-3.5 text-[#E06D44] transition-transform duration-500 ${
                            isFlipped ? 'rotate-180' : ''
                          }`}
                        />
                        <span>
                          {isFlipped
                            ? language === 'zh'
                              ? '翻回热量卡'
                              : 'Back to Summary'
                            : language === 'zh'
                              ? '翻面看拆解'
                              : 'Flip for Macros'}
                        </span>
                      </button>
                    )}
                  </div>

                  {!analysisResult.isFood ? (
                    <div className="rounded-2xl bg-[#FBF2E7] border border-[#EBD4BC] p-4 text-sm text-[#7A3E1E] font-medium">
                      {translations.notFoodWarning}
                    </div>
                  ) : (
                    <>
                      {/* 3D 卡片翻面容器：正反两面各自把背面藏好 (backface-visibility: hidden) */}
                      <div className="flip-perspective">
                        <div className={`flip-inner ${isFlipped ? 'is-flipped' : ''}`}>
                          {/* Front Face: 热量大字 + 扎心运动换算 */}
                          <div className="flip-face space-y-4">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                              <div className="bento-forest rounded-2xl p-3.5 text-[#FFFDF9] text-center">
                                <p className="text-[11px] text-[#EAD2C3]">{translations.manualCalories}</p>
                                <p className="font-editorial text-2xl font-bold text-[#FFD1A8] mt-0.5">
                                  <AnimatedNumber value={adjustedCalories ?? 0} />
                                </p>
                              </div>
                              <div className="bg-[#FDF0EA] rounded-2xl p-3.5 text-center">
                                <p className="text-[11px] text-[#C45125] font-semibold">{translations.protein}</p>
                                <p className="font-editorial text-2xl font-bold text-[#2D231E] mt-0.5">
                                  <AnimatedNumber value={Math.round(analysisResult.macros.protein * portionMultiplier)} />g
                                </p>
                              </div>
                              <div className="bg-[#FBF0E8] rounded-2xl p-3.5 text-center">
                                <p className="text-[11px] text-[#B24C24] font-semibold">{translations.carbs}</p>
                                <p className="font-editorial text-2xl font-bold text-[#2D231E] mt-0.5">
                                  <AnimatedNumber value={Math.round(analysisResult.macros.carbs * portionMultiplier)} />g
                                </p>
                              </div>
                              <div className="bg-[#FAF3E3] rounded-2xl p-3.5 text-center">
                                <p className="text-[11px] text-[#966517] font-semibold">{translations.fat}</p>
                                <p className="font-editorial text-2xl font-bold text-[#2D231E] mt-0.5">
                                  <AnimatedNumber value={Math.round(analysisResult.macros.fat * portionMultiplier)} />g
                                </p>
                              </div>
                            </div>

                            {burnEquivalents && (
                              <div className="rounded-2xl bg-[#F7F8FA] border border-[#E8EAEE] p-4">
                                <p className="editorial-eyebrow text-[#8D897F] flex items-center gap-1.5 mb-2.5">
                                  <Flame className="h-3.5 w-3.5 text-[#E06D44]" />
                                  {translations.burnConvertTitle}
                                </p>
                                <div className="grid grid-cols-3 gap-2.5 text-center">
                                  <div className="bg-[#FFFDF9] border border-[#E8EAEE] rounded-xl py-2.5 px-2">
                                    <p className="font-editorial text-lg font-bold text-[#2D231E]">
                                      ≈ <AnimatedNumber value={burnEquivalents.riceBowls} decimals={1} />
                                    </p>
                                    <p className="text-[11px] text-[#7D6E66] font-medium mt-0.5">
                                      {translations.burnRiceUnit}
                                    </p>
                                  </div>
                                  <div className="bg-[#FFFDF9] border border-[#E8EAEE] rounded-xl py-2.5 px-2">
                                    <p className="font-editorial text-lg font-bold text-[#E06D44]">
                                      <AnimatedNumber value={burnEquivalents.jogMinutes} />
                                    </p>
                                    <p className="text-[11px] text-[#7D6E66] font-medium mt-0.5">
                                      {translations.burnJogUnit}
                                    </p>
                                  </div>
                                  <div className="bg-[#FFFDF9] border border-[#E8EAEE] rounded-xl py-2.5 px-2">
                                    <p className="font-editorial text-lg font-bold text-[#C45125]">
                                      <AnimatedNumber value={burnEquivalents.jumpRopeMinutes} />
                                    </p>
                                    <p className="text-[11px] text-[#7D6E66] font-medium mt-0.5">
                                      {translations.burnRopeUnit}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Back Face: 三大营养素供能占比进度条拆解 */}
                          <div className="flip-face flip-face-back absolute inset-0 rounded-2xl bg-[#F7F8FA] border border-[#E8EAEE] p-5 flex flex-col justify-between">
                            <div className="flex items-center justify-between">
                              <p className="editorial-eyebrow text-[#E06D44]">
                                {language === 'zh' ? '营养素供能占比拆解' : 'MACRO ENERGY BREAKDOWN'}
                              </p>
                              <span className="text-xs font-bold text-[#7D6E66]">
                                {adjustedCalories} kcal
                              </span>
                            </div>
                            {(() => {
                              const pCal = Math.round(analysisResult.macros.protein * portionMultiplier) * 4;
                              const cCal = Math.round(analysisResult.macros.carbs * portionMultiplier) * 4;
                              const fCal = Math.round(analysisResult.macros.fat * portionMultiplier) * 9;
                              const sumCal = Math.max(1, pCal + cCal + fCal);
                              const rows = [
                                { label: translations.protein, pct: Math.round((pCal / sumCal) * 100), cal: pCal, color: '#4D8B68' },
                                { label: translations.carbs, pct: Math.round((cCal / sumCal) * 100), cal: cCal, color: '#E06D44' },
                                { label: translations.fat, pct: Math.round((fCal / sumCal) * 100), cal: fCal, color: '#D98A36' },
                              ];
                              return (
                                <div className="space-y-3 my-auto">
                                  {rows.map((r) => (
                                    <div key={r.label} className="space-y-1">
                                      <div className="flex justify-between text-xs font-bold text-[#2D231E]">
                                        <span>{r.label}</span>
                                        <span className="text-[#7D6E66]">{r.cal} kcal · {r.pct}%</span>
                                      </div>
                                      <div className="h-2.5 rounded-full bg-[#EFE5D8] overflow-hidden">
                                        <div
                                          className="h-full rounded-full transition-all duration-500"
                                          style={{ width: `${r.pct}%`, backgroundColor: r.color }}
                                        />
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              );
                            })()}
                            <p className="text-[11px] text-[#7D6E66]">
                              {language === 'zh'
                                ? '点击「翻回热量卡」切回正面视图'
                                : 'Tap "Back to Summary" to flip back'}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* 3. AI Persona Roast + Practical Rescue Tip */}
                      <div className="rounded-[22px] bg-gradient-to-br from-[#FBF4EB] to-[#F6EFE2] border border-[#EBDCC7] p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4663A] text-white text-[11px] font-bold">
                            {personaOptions.find((p) => p.id === persona)?.emoji}{' '}
                            {personaOptions.find((p) => p.id === persona)?.label} ·{' '}
                            {translations.roastLabel}
                          </span>
                        </div>
                        <p className="font-editorial text-lg sm:text-xl font-bold text-[#2D231E] leading-snug">
                          “{analysisResult.personaComments?.[persona] || analysisResult.roastComment}”
                        </p>
                        {quotaInfo && !quotaInfo.isUnlimited && quotaInfo.remainingFreeCount !== null && (
                          <p className="text-[11px] text-[#8D897F] font-semibold">
                            {language === 'zh'
                              ? `今日剩余免费识别次数：${quotaInfo.remainingFreeCount}`
                              : `Free scans left today: ${quotaInfo.remainingFreeCount}`}
                          </p>
                        )}
                        {analysisResult.rescueTip && (
                          <div className="flex items-start gap-2 pt-2.5 border-t border-[#E6D6BF] text-xs text-[#1F5E47] font-semibold leading-relaxed">
                            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#E06D44]" />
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

                      {/* 液态份量滑块 (轨道、滑钮、悬浮数值三者同步) + 爆散勾选 */}
                      <div className="p-4 rounded-2xl bg-[#F7F8FA] border border-[#E8EAEE] space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#7D6E66]">
                            {translations.portionMultiplier}
                          </span>
                          <div className="flex items-center gap-1">
                            {MULTIPLIERS.map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setPortionMultiplier(m)}
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold transition cursor-pointer spring-press ${
                                  portionMultiplier === m
                                    ? 'bg-[#E06D44] text-white'
                                    : 'bg-[#FFFDF9] border border-[#E6E8EE] text-[#6D5F57]'
                                }`}
                              >
                                {m}x
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* 液态滑块轨道 + 同步滑钮 + 跟随数值气泡 */}
                        {(() => {
                          const pct = ((portionMultiplier - 0.5) / 1.5) * 100;
                          return (
                            <div className="relative pt-5 pb-1">
                              <div
                                className="pointer-events-none absolute top-0 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#3A2A24] text-[#FFFDF9] text-[10px] font-bold shadow-xs transition-all duration-150"
                                style={{
                                  left: `${pct}%`,
                                  transform: `translateX(-50%) scale(${isSlidingPortion ? 1.16 : 1})`,
                                }}
                              >
                                {portionMultiplier}× · {adjustedCalories} kcal
                              </div>
                              <div className="relative h-3 rounded-full bg-[#EADFD1] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#F09C77] to-[#E06D44] transition-all duration-150"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <div
                                className="pointer-events-none absolute bottom-0 -translate-x-1/2 h-5 w-5 rounded-full bg-[#FFFDF9] border-[2.5px] border-[#E06D44] shadow-md transition-all duration-150"
                                style={{
                                  left: `${pct}%`,
                                  transform: `translateX(-50%) scale(${isSlidingPortion ? 1.24 : 1})`,
                                }}
                              />
                              <input
                                type="range"
                                min={0.5}
                                max={2}
                                step={0.25}
                                value={portionMultiplier}
                                onPointerDown={() => setIsSlidingPortion(true)}
                                onPointerUp={() => setIsSlidingPortion(false)}
                                onBlur={() => setIsSlidingPortion(false)}
                                onChange={(e) => setPortionMultiplier(Number(e.target.value))}
                                aria-label={translations.portionMultiplier}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                              />
                            </div>
                          );
                        })()}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <RippleButton
                            type="button"
                            onClick={handleGeneratePoster}
                            disabled={isGeneratingPoster}
                            className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#3A2A24] text-[#FFFDF9] text-xs font-bold whitespace-nowrap hover:bg-[#523A30] shadow-sm disabled:opacity-50 cursor-pointer"
                          >
                            <Share2 className="h-4 w-4 shrink-0" />
                            <span>
                              {isGeneratingPoster
                                ? translations.posterGenerating
                                : translations.generatePosterBtn}
                            </span>
                          </RippleButton>
                          <div className="relative">
                            <BurstParticles triggerKey={burstKey} />
                            <RippleButton
                              type="button"
                              onClick={handleLogAiResult}
                              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#E06D44] text-white text-xs font-bold whitespace-nowrap hover:bg-[#CC5C35] shadow-sm shadow-[#E06D44]/25 cursor-pointer"
                            >
                              {justLogged ? (
                                <StrokeCheckmark className="h-4 w-4 shrink-0" />
                              ) : (
                                <Plus className="h-4 w-4 shrink-0" />
                              )}
                              <span>
                                {justLogged
                                  ? language === 'zh'
                                    ? '已记入今日！'
                                    : 'Logged!'
                                  : translations.logToDiary}
                              </span>
                            </RippleButton>
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Detailed Evaluation & Advice */}
                  {(analysisResult.evaluation || analysisResult.advice) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                      {analysisResult.evaluation && (
                        <div className="p-4 rounded-2xl bg-[#F7F8FA] border border-[#E8EAEE]">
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
                  <div className="h-16 w-16 rounded-2xl bg-[#EFEFF4] text-[#2D231E] flex items-center justify-center mb-4">
                    <Sparkles className="h-7 w-7 text-[#D4663A]" />
                  </div>
                  <p className="font-editorial text-2xl font-bold text-[#2D231E]">
                    {translations.foodAnalyzerTitle}
                  </p>
                  <p className="text-xs text-[#7A776E] mt-2 max-w-sm leading-relaxed">
                    {translations.foodAnalyzerSubtitle}
                  </p>
                  <RippleButton
                    type="button"
                    onClick={() => handleTryDemo()}
                    className="mt-5 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#E06D44] text-white text-xs font-bold hover:bg-[#CC5C35] cursor-pointer"
                  >
                    <Wand2 className="h-3.5 w-3.5 text-[#FFD1A8]" />
                    {translations.tryDemoBtn}
                  </RippleButton>
                </div>
              )}
            </SpotlightCard>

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
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#E9C37B] text-[#2D231E] text-xs font-extrabold whitespace-nowrap hover:bg-[#F3D291] transition cursor-pointer shrink-0"
                >
                  {translations.guestProfilePromptBtn}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Manual + Quick Presets View (手机单列流) */
        <div className="flex flex-col gap-4">
          {/* Manual Entry Form */}
          <form
            onSubmit={handleManualSubmit}
            className="bento-card rounded-[28px] p-5 space-y-4"
          >
            <div>
              <p className="editorial-eyebrow text-[#8D897F]">CUSTOM ENTRY</p>
              <h3 className="font-editorial text-2xl font-bold text-[#2D231E] mt-0.5">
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
                className="w-full px-4 py-3 rounded-2xl bg-[#F7F8FA] border border-[#E6E8EE] focus:bg-white focus:border-[#E06D44] outline-none text-sm text-[#2D231E]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3">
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
                  className="w-full px-4 py-3 rounded-2xl bg-[#F7F8FA] border border-[#E6E8EE] focus:bg-white focus:border-[#E06D44] outline-none text-sm font-bold text-[#2D231E]"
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
                  className="w-full px-4 py-3 rounded-2xl bg-[#F7F8FA] border border-[#E6E8EE] focus:bg-white focus:border-[#E06D44] outline-none text-sm text-[#2D231E]"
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
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FDF0EA]/60 border border-[#F5D6C6] text-sm font-bold text-[#2D231E] outline-none"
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
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FBF0E8]/70 border border-[#F0D2C2] text-sm font-bold text-[#2D231E] outline-none"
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
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF3E3]/70 border border-[#ECD9B8] text-sm font-bold text-[#2D231E] outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-[#E06D44] text-[#F9F6EE] text-sm font-bold hover:bg-[#CC5C35] shadow-md shadow-[#E06D44]/20 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {translations.addManualEntry}
            </button>
          </form>

          {/* Quick Presets Bento Grid */}
          <div className="bento-card rounded-[28px] p-5">
            <p className="editorial-eyebrow text-[#8D897F]">QUICK PRESETS</p>
            <h3 className="font-editorial text-2xl font-bold text-[#2D231E] mt-0.5 mb-5">
              {translations.quickPresetsTitle}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {QUICK_FOOD_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#F7F8FA] border border-[#E8EAEE] hover:border-[#C9BEA8] hover:bg-[#FDFBF7] transition"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#2D231E] truncate">
                      {language === 'zh' ? preset.nameZh : preset.nameEn}
                    </p>
                    <p className="text-xs text-[#7A776E] mt-1">
                      <strong className="font-editorial text-sm text-[#2D231E]">
                        {preset.calories}
                      </strong>{' '}
                      kcal · P{preset.macros.protein} C{preset.macros.carbs} F{preset.macros.fat}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleQuickPresetAdd(preset)}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#FDFBF7] border border-[#DDD4C4] text-[#2D231E] font-bold text-xs whitespace-nowrap hover:bg-[#CC5C35] hover:text-[#F9F6EE] hover:border-[#E06D44] transition cursor-pointer shrink-0"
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

      {/* Shareable Xiaohongshu 1080×1440 Poster Preview Modal */}
      <SharePoster
        posterDataUrl={posterUrl}
        foodName={analysisResult?.foodName}
        onClose={() => setPosterUrl(null)}
      />
    </div>
  );
};

export default FoodImageAnalyzer;
