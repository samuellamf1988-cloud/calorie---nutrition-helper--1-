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
} from 'lucide-react';
import LoadingSpinner from './LoadingSpinner';
import { analyzeFoodImage, MissingApiKeyError } from '../services/geminiService';
import { compressImageFile } from '../services/imageUtils';
import { renderSafeMarkdown } from '../services/markdownService';
import { getLocalDateString } from '../services/storageService';
import { QUICK_FOOD_PRESETS } from '../constants';
import { FoodImageAnalysisResult, FoodLogEntry, MealType } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface FoodImageAnalyzerProps {
  activeProfileId: string | null;
  selectedDate: string;
  onAddFoodLog: (entry: Omit<FoodLogEntry, 'id' | 'createdAt'>) => void;
  onOpenSettings: () => void;
}

const getDefaultMealByHour = (): MealType => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 10) return MealType.BREAKFAST;
  if (hour >= 10 && hour < 15) return MealType.LUNCH;
  if (hour >= 15 && hour < 21) return MealType.DINNER;
  return MealType.SNACK;
};

const FoodImageAnalyzer: React.FC<FoodImageAnalyzerProps> = ({
  activeProfileId,
  selectedDate,
  onAddFoodLog,
  onOpenSettings,
}) => {
  const { translations, language } = useLanguage();
  const [mode, setMode] = useState<'ai' | 'manual'>('ai');

  // AI 识图状态
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressedData, setCompressedData] = useState<{ base64: string; mimeType: string } | null>(null);
  const [analysisResult, setAnalysisResult] = useState<FoodImageAnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMissingKeyError, setIsMissingKeyError] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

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

  // 彻底停止摄像头并释放资源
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

  // 组件卸载时自动释放摄像头
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // 当 isCameraOpen 变为 true 时，将流绑定到已挂载的 video 节点（修复原版无法渲染 video 的 Bug）
  useEffect(() => {
    if (isCameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch((err) => console.error('Video play failed:', err));
    }
  }, [isCameraOpen]);

  const showToast = useCallback((text: string) => {
    setToastMsg(text);
    window.setTimeout(() => setToastMsg(null), 3000);
  }, []);

  const runAnalysis = useCallback(
    async (base64: string, mimeType: string) => {
      setIsLoading(true);
      setError(null);
      setIsMissingKeyError(false);
      setAnalysisResult(null);
      setPortionMultiplier(1);
      try {
        const result = await analyzeFoodImage(base64, mimeType, language);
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

  const processImageBlob = useCallback(
    async (blob: Blob) => {
      stopCamera();
      setError(null);
      setIsMissingKeyError(false);
      try {
        const compressed = await compressImageFile(blob, 1280, 0.85);
        setPreviewUrl(compressed.dataUrl);
        setCompressedData({ base64: compressed.base64, mimeType: compressed.mimeType });
        await runAnalysis(compressed.base64, compressed.mimeType);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    },
    [stopCamera, runAnalysis],
  );

  // 支持 Ctrl+V 粘贴图片快速识图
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
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [mode, processImageBlob]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageBlob(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      processImageBlob(file);
    }
  };

  const handleOpenCamera = async () => {
    stopCamera();
    setError(null);
    setIsMissingKeyError(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraOpen(true);
    } catch (err) {
      console.error('Camera access error:', err);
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
        if (blob) {
          processImageBlob(blob);
        }
      },
      'image/jpeg',
      0.9,
    );
  };

  const mealLabelMap: Record<MealType, string> = {
    [MealType.BREAKFAST]: translations.mealBreakfast,
    [MealType.LUNCH]: translations.mealLunch,
    [MealType.DINNER]: translations.mealDinner,
    [MealType.SNACK]: translations.mealSnack,
  };

  const handleLogAiResult = () => {
    if (!activeProfileId || !analysisResult || !analysisResult.isFood || analysisResult.estimatedCalories === null) {
      return;
    }
    onAddFoodLog({
      profileId: activeProfileId,
      date: logDate,
      mealType,
      name: analysisResult.foodName,
      calories: Math.round(analysisResult.estimatedCalories * portionMultiplier),
      macros: {
        protein: Math.round(analysisResult.macros.protein * portionMultiplier * 10) / 10,
        carbs: Math.round(analysisResult.macros.carbs * portionMultiplier * 10) / 10,
        fat: Math.round(analysisResult.macros.fat * portionMultiplier * 10) / 10,
      },
      portionDescription:
        portionMultiplier === 1
          ? analysisResult.portionDescription
          : `${analysisResult.portionDescription} (${portionMultiplier}x)`,
      healthScore: analysisResult.healthScore,
      source: 'ai',
    });
    showToast(translations.loggedSuccessToast.replace('{meal}', mealLabelMap[mealType]));
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfileId || !manualName.trim()) return;
    const cal = Math.max(0, Math.round(Number(manualCalories) || 0));
    onAddFoodLog({
      profileId: activeProfileId,
      date: logDate,
      mealType,
      name: manualName.trim(),
      calories: cal,
      macros: {
        protein: Math.max(0, Number(manualProtein) || 0),
        carbs: Math.max(0, Number(manualCarbs) || 0),
        fat: Math.max(0, Number(manualFat) || 0),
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
    if (!activeProfileId) return;
    onAddFoodLog({
      profileId: activeProfileId,
      date: logDate,
      mealType,
      name: language === 'zh' ? preset.nameZh : preset.nameEn,
      calories: preset.calories,
      macros: { ...preset.macros },
      portionDescription: language === 'zh' ? preset.portionZh : preset.portionEn,
      source: 'manual',
    });
    showToast(translations.loggedSuccessToast.replace('{meal}', mealLabelMap[mealType]));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">{translations.foodAnalyzerTitle}</h2>
          <p className="text-sm text-slate-500 mt-1">{translations.foodAnalyzerSubtitle}</p>
        </div>

        {/* Mode Switch */}
        <div className="inline-flex bg-white p-1 rounded-2xl border border-slate-200 shadow-xs self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('ai')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              mode === 'ai'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            {translations.tabAiScan}
          </button>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setMode('manual');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              mode === 'manual'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UtensilsCrossed className="h-4 w-4" />
            {translations.tabManualEntry}
          </button>
        </div>
      </div>

      {/* Shared Meal & Date Selector Strip */}
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-slate-500">{translations.selectMealType}:</span>
          {Object.values(MealType).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setMealType(type)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                mealType === type
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {mealLabelMap[type]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">{translations.selectDate}:</span>
          <input
            type="date"
            value={logDate}
            onChange={(e) => e.target.value && setLogDate(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Success Toast */}
      {toastMsg && (
        <div
          className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 text-white text-sm font-semibold shadow-md"
          role="status"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {mode === 'ai' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Upload / Camera Card */}
          <div className="lg:col-span-5 bg-white rounded-3xl p-6 shadow-xs border border-slate-100 space-y-4">
            {isCameraOpen ? (
              <div className="relative rounded-2xl overflow-hidden bg-slate-900">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-64 object-cover"
                />
                <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-3 px-4">
                  <button
                    type="button"
                    onClick={handleTakeSnapshot}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-500 text-white font-semibold text-sm shadow-lg hover:bg-emerald-600 transition cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    {translations.takeSnapshot}
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="p-2.5 rounded-full bg-slate-800/80 text-white hover:bg-slate-800 transition cursor-pointer"
                    aria-label={translations.closeCamera}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : previewUrl ? (
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                <img
                  src={previewUrl}
                  alt="Selected food"
                  className="w-full max-h-72 object-contain mx-auto"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl(null);
                    setCompressedData(null);
                    setAnalysisResult(null);
                    setError(null);
                  }}
                  className="absolute top-2.5 right-2.5 p-2 rounded-full bg-slate-900/65 text-white hover:bg-slate-900 transition cursor-pointer"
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
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`h-60 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center p-6 text-center cursor-pointer transition ${
                  isDragging
                    ? 'border-emerald-500 bg-emerald-50/70'
                    : 'border-slate-200 bg-slate-50/70 hover:border-emerald-400 hover:bg-emerald-50/30'
                }`}
              >
                <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3">
                  <Upload className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700">{translations.uploadImage}</p>
                <p className="text-xs text-slate-400 mt-1.5 max-w-xs leading-relaxed">
                  {translations.dropOrPasteHint}
                </p>
              </div>
            )}

            <canvas ref={canvasRef} className="hidden" />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                {translations.uploadImage}
              </button>
              <button
                type="button"
                onClick={isCameraOpen ? stopCamera : handleOpenCamera}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-sm font-semibold hover:bg-emerald-100 transition cursor-pointer"
              >
                <Camera className="h-4 w-4" />
                {isCameraOpen ? translations.closeCamera : translations.captureImage}
              </button>
            </div>

            {compressedData && !isLoading && (
              <button
                type="button"
                onClick={() => runAnalysis(compressedData.base64, compressedData.mimeType)}
                className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-emerald-700 hover:bg-slate-50 transition cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {translations.reanalyze}
              </button>
            )}
          </div>

          {/* Right: AI Analysis Result Card */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 shadow-xs border border-slate-100 min-h-[340px] flex flex-col justify-center">
            {isLoading ? (
              <LoadingSpinner label={translations.analyzingFood} />
            ) : error ? (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 space-y-3 text-center">
                <AlertCircle className="h-8 w-8 text-rose-500 mx-auto" />
                <p className="text-sm font-medium text-rose-700">{error}</p>
                {isMissingKeyError && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    {translations.openApiSettings}
                  </button>
                )}
              </div>
            ) : analysisResult ? (
              <div className="space-y-5">
                {!analysisResult.isFood ? (
                  <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-amber-800 text-sm font-medium">
                    {translations.notFoodWarning}
                  </div>
                ) : (
                  <>
                    {/* Food Header + Score */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-xl font-extrabold text-slate-900">
                          {analysisResult.foodName}
                        </h3>
                        {analysisResult.portionDescription && (
                          <p className="text-xs text-slate-500 mt-1">
                            {translations.portionLabel}: {analysisResult.portionDescription}
                          </p>
                        )}
                      </div>
                      {analysisResult.healthScore && (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-sm shrink-0">
                          <Award className="h-4 w-4" />
                          {analysisResult.healthScore}/10
                        </div>
                      )}
                    </div>

                    {/* Scaled Calories & Macros */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-emerald-600 text-white rounded-2xl p-3.5 text-center">
                        <div className="text-[11px] text-emerald-100">{translations.kcal}</div>
                        <div className="text-2xl font-extrabold mt-0.5">
                          {Math.round((analysisResult.estimatedCalories || 0) * portionMultiplier)}
                        </div>
                      </div>
                      <div className="bg-emerald-50 rounded-2xl p-3.5 text-center">
                        <div className="text-[11px] text-emerald-700 font-semibold">
                          {translations.protein}
                        </div>
                        <div className="text-lg font-extrabold text-emerald-900 mt-0.5">
                          {Math.round(analysisResult.macros.protein * portionMultiplier)}g
                        </div>
                      </div>
                      <div className="bg-sky-50 rounded-2xl p-3.5 text-center">
                        <div className="text-[11px] text-sky-700 font-semibold">
                          {translations.carbs}
                        </div>
                        <div className="text-lg font-extrabold text-sky-900 mt-0.5">
                          {Math.round(analysisResult.macros.carbs * portionMultiplier)}g
                        </div>
                      </div>
                      <div className="bg-amber-50 rounded-2xl p-3.5 text-center">
                        <div className="text-[11px] text-amber-700 font-semibold">
                          {translations.fat}
                        </div>
                        <div className="text-lg font-extrabold text-amber-900 mt-0.5">
                          {Math.round(analysisResult.macros.fat * portionMultiplier)}g
                        </div>
                      </div>
                    </div>

                    {/* Portion Multiplier & One-Click Log */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-slate-500">
                          {translations.portionMultiplier}:
                        </span>
                        {[0.5, 1, 1.5, 2].map((mult) => (
                          <button
                            key={mult}
                            type="button"
                            onClick={() => setPortionMultiplier(mult)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                              portionMultiplier === mult
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {mult}x
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={handleLogAiResult}
                        disabled={!activeProfileId}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 disabled:opacity-40 shadow-sm shadow-emerald-600/20 transition cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        {translations.logToDiary}
                      </button>
                    </div>
                  </>
                )}

                {/* Evaluation & Advice */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  {analysisResult.evaluation && (
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                        {translations.evaluationLabel}
                      </h4>
                      <div
                        className="markdown-body text-sm"
                        dangerouslySetInnerHTML={{
                          __html: renderSafeMarkdown(analysisResult.evaluation),
                        }}
                      />
                    </div>
                  )}
                  {analysisResult.advice && (
                    <div className="bg-emerald-50/60 border border-emerald-100 rounded-2xl p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">
                        {translations.adviceLabel}
                      </h4>
                      <div
                        className="markdown-body text-sm"
                        dangerouslySetInnerHTML={{
                          __html: renderSafeMarkdown(analysisResult.advice),
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center py-8 px-4 text-slate-400">
                <Sparkles className="h-10 w-10 text-emerald-200 mx-auto mb-3" />
                <p className="text-sm font-medium text-slate-500">
                  {translations.foodAnalyzerSubtitle}
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Manual Entry & Quick Presets Mode */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Manual Form */}
          <form
            onSubmit={handleManualSubmit}
            className="lg:col-span-5 bg-white rounded-3xl p-6 shadow-xs border border-slate-100 space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-900">{translations.addManualEntry}</h3>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {translations.manualFoodName}
              </label>
              <input
                type="text"
                required
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder={translations.manualFoodNamePlaceholder}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {translations.manualCalories}
                </label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  required
                  value={manualCalories}
                  onChange={(e) => setManualCalories(e.target.value)}
                  placeholder="350"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 outline-none text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {translations.manualPortion}
                </label>
                <input
                  type="text"
                  value={manualPortion}
                  onChange={(e) => setManualPortion(e.target.value)}
                  placeholder={translations.manualPortionPlaceholder}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 outline-none text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-emerald-700 mb-1">
                  {translations.protein} (g)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={manualProtein}
                  onChange={(e) => setManualProtein(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-sky-700 mb-1">
                  {translations.carbs} (g)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={manualCarbs}
                  onChange={(e) => setManualCarbs(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-sky-500 outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-amber-700 mb-1">
                  {translations.fat} (g)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={manualFat}
                  onChange={(e) => setManualFat(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-amber-500 outline-none text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!activeProfileId}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 disabled:opacity-40 shadow-sm shadow-emerald-600/20 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {translations.addManualEntry}
            </button>
          </form>

          {/* Quick Presets Grid */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 shadow-xs border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900 mb-4">{translations.quickPresetsTitle}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {QUICK_FOOD_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100 hover:border-emerald-200 hover:bg-emerald-50/30 transition"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-800 truncate">
                      {language === 'zh' ? preset.nameZh : preset.nameEn}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {preset.calories} kcal · P{preset.macros.protein} C{preset.macros.carbs} F
                      {preset.macros.fat}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleQuickPresetAdd(preset)}
                    disabled={!activeProfileId}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-emerald-700 font-semibold text-xs hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition cursor-pointer shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {translations.quickAddBtn}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FoodImageAnalyzer;
