// components/CalorieResultDisplay.tsx
import React, { useMemo } from 'react';
import { DailySummary, FoodLogEntry, MealType, Profile } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { getLocalDateString, getRecentDates, summarizeDayLogs } from '../services/storageService';
import { QUICK_FOOD_PRESETS } from '../constants';
import {
  Flame,
  Activity,
  Scale,
  Camera,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Sunrise,
  Sun,
  Moon,
  Cookie,
  Sparkles,
  TrendingUp,
  ArrowUpRight,
} from 'lucide-react';
import { AnimatedNumber, RippleButton, SpotlightCard } from './MotionPrimitives';

interface CalorieResultDisplayProps {
  profile: Profile;
  selectedDate: string;
  onChangeDate: (date: string) => void;
  foodLogs: FoodLogEntry[];
  onDeleteLog: (logId: string) => void;
  onNavigateToLog: () => void;
  onNavigateToAdvisor: () => void;
}

const DEMO_NAME_PAIRS: Array<{ zh: string; en: string; portionZh: string; portionEn: string }> = [
  {
    zh: '黑糖芝士波波奶茶',
    en: 'Brown Sugar Cheese Boba Tea',
    portionZh: '大杯（约 650ml，含厚芝士奶盖与珍珠）',
    portionEn: 'Large cup (~650ml) with cheese foam & pearls',
  },
  {
    zh: '牛油果鸡胸轻食碗',
    en: 'Avocado Chicken Power Bowl',
    portionZh: '1碗（约 360g，含香煎鸡胸与半颗牛油果）',
    portionEn: '1 bowl (~360g, 150g chicken + half avocado)',
  },
  {
    zh: '脆皮炸鸡配冰可乐',
    en: 'Crispy Fried Chicken & Cola',
    portionZh: '炸鸡块 3 块 + 中杯含糖冰可乐',
    portionEn: '3 fried chicken pieces + regular cola',
  },
];

const localizeLoggedFood = (
  item: FoodLogEntry,
  language: 'zh' | 'en',
): { name: string; portion?: string } => {
  const preset = QUICK_FOOD_PRESETS.find((p) => p.nameZh === item.name || p.nameEn === item.name);
  if (preset) {
    return {
      name: language === 'zh' ? preset.nameZh : preset.nameEn,
      portion: language === 'zh' ? preset.portionZh : preset.portionEn,
    };
  }
  const demo = DEMO_NAME_PAIRS.find((d) => d.zh === item.name || d.en === item.name);
  if (demo) {
    const multSuffix = item.portionDescription?.match(/×[\d.]+$/)?.[0];
    const basePortion = language === 'zh' ? demo.portionZh : demo.portionEn;
    return {
      name: language === 'zh' ? demo.zh : demo.en,
      portion: multSuffix ? `${basePortion} ${multSuffix}` : basePortion,
    };
  }
  return { name: item.name, portion: item.portionDescription };
};

/**
 * 计算平滑 Catmull-Rom 样条曲线路径（用于焦散趋势曲线）
 */
const buildCatmullRomPath = (pts: Array<{ x: number; y: number }>): string => {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
};

const CalorieResultDisplay: React.FC<CalorieResultDisplayProps> = ({
  profile,
  selectedDate,
  onChangeDate,
  foodLogs,
  onDeleteLog,
  onNavigateToLog,
  onNavigateToAdvisor,
}) => {
  const { translations, language } = useLanguage();
  const todayStr = getLocalDateString();

  const dayLogs = useMemo(
    () =>
      foodLogs
        .filter((l) => l.profileId === profile.id && l.date === selectedDate)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [foodLogs, profile.id, selectedDate],
  );

  const daySummary: DailySummary = useMemo(
    () => summarizeDayLogs(foodLogs, profile.id, selectedDate),
    [foodLogs, profile.id, selectedDate],
  );

  const weeklyStats = useMemo(() => {
    const dates = getRecentDates(7, selectedDate);
    return dates.map((d) => summarizeDayLogs(foodLogs, profile.id, d));
  }, [foodLogs, profile.id, selectedDate]);

  const remainingCalories = profile.dailyCalorieTarget - daySummary.calories;
  const isOver = remainingCalories < 0;
  const rawPct = Math.round((daySummary.calories / Math.max(1, profile.dailyCalorieTarget)) * 100);
  const progressRatio = Math.min(1, daySummary.calories / Math.max(1, profile.dailyCalorieTarget));

  // SVG 精致能量环参数
  const ringRadius = 74;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);

  const shiftDate = (delta: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + delta);
    onChangeDate(getLocalDateString(dt));
  };

  // 优雅的杂志日期眉标
  const formattedEditorialDate = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-US', {
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    });
  }, [selectedDate, language]);

  const bmiMeta = useMemo(() => {
    const map = {
      underweight: { label: translations.bmiUnderweight, cls: 'bg-[#E6F1F6] text-[#285E78]' },
      normal: { label: translations.bmiNormal, cls: 'bg-[#E5F2EA] text-[#1F5E47]' },
      overweight: { label: translations.bmiOverweight, cls: 'bg-[#FAF0E1] text-[#A26318]' },
      obese: { label: translations.bmiObese, cls: 'bg-[#FBEAE8] text-[#B23D32]' },
    };
    return map[profile.bmiCategory] ?? map.normal;
  }, [profile.bmiCategory, translations]);

  // BMI 刻度条指针百分比 (映射到 15 ~ 35 区间)
  const bmiPointerPct = Math.max(4, Math.min(96, ((profile.bmi - 15) / 20) * 100));

  const macroBars = [
    {
      key: 'protein',
      label: translations.protein,
      current: daySummary.macros.protein,
      target: profile.macroTargets.protein,
      dotCls: 'bg-[#E06D44]',
      barCls: 'bg-gradient-to-r from-[#2E6B55] to-[#4E967B]',
      trackCls: 'bg-[#E6EFE9]',
      textCls: 'text-[#1F5441]',
    },
    {
      key: 'carbs',
      label: translations.carbs,
      current: daySummary.macros.carbs,
      target: profile.macroTargets.carbs,
      dotCls: 'bg-[#D4663A]',
      barCls: 'bg-gradient-to-r from-[#D4663A] to-[#EA8E63]',
      trackCls: 'bg-[#F7EAE2]',
      textCls: 'text-[#B24C24]',
    },
    {
      key: 'fat',
      label: translations.fat,
      current: daySummary.macros.fat,
      target: profile.macroTargets.fat,
      dotCls: 'bg-[#C58A2B]',
      barCls: 'bg-gradient-to-r from-[#C58A2B] to-[#E2AD52]',
      trackCls: 'bg-[#F5EEDC]',
      textCls: 'text-[#966517]',
    },
  ];

  const mealGroups = [
    { type: MealType.BREAKFAST, label: translations.mealBreakfast, icon: Sunrise, badge: 'bg-[#FAF0DF] text-[#B8731E]' },
    { type: MealType.LUNCH, label: translations.mealLunch, icon: Sun, badge: 'bg-[#FBEAE2] text-[#C85A2F]' },
    { type: MealType.DINNER, label: translations.mealDinner, icon: Moon, badge: 'bg-[#E8ECEF] text-[#354E63]' },
    { type: MealType.SNACK, label: translations.mealSnack, icon: Cookie, badge: 'bg-[#E6F1EA] text-[#26604B]' },
  ];

  const maxWeeklyCal = Math.max(
    profile.dailyCalorieTarget * 1.18,
    ...weeklyStats.map((s) => s.calories),
    1000,
  );

  return (
    <div className="space-y-4">
      {/* Apple Health 手机单列流：顶部 Large Title + 日期切换 */}
      <div className="flex items-end justify-between gap-2 pb-1">
        <div className="min-w-0">
          <p className="editorial-eyebrow text-[#8D897F] mb-0.5">{formattedEditorialDate}</p>
          <h2 className="font-editorial text-2xl font-bold text-[#2D231E] tracking-tight truncate">
            {translations.dashboardGreeting.replace('{name}', profile.name)}
          </h2>
        </div>

        {/* Refined Date Picker Pill */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex items-center bg-white/75 backdrop-blur-xl border border-white/90 rounded-full p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => shiftDate(-1)}
              className="p-1.5 rounded-full text-[#6E6C64] hover:bg-[#F5ECE2] hover:text-[#2D231E] transition cursor-pointer"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-bold text-[#2D231E] tabular-nums">
              {selectedDate.slice(5)}
            </span>
            <button
              type="button"
              onClick={() => shiftDate(1)}
              disabled={selectedDate >= todayStr}
              className="p-1.5 rounded-full text-[#6E6C64] hover:bg-[#F5ECE2] hover:text-[#2D231E] disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
              aria-label="Next day"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {selectedDate !== todayStr && (
            <button
              type="button"
              onClick={() => onChangeDate(todayStr)}
              className="px-2.5 py-1.5 rounded-full bg-[#E06D44] text-white text-[11px] font-semibold hover:bg-[#CC5C35] transition cursor-pointer"
            >
              {translations.today}
            </button>
          )}
        </div>
      </div>

      {/* 1. 3D 光学液镜热量表盘卡 (Apple Watch Ring + Liquid Glass Lens) */}
      <SpotlightCard staggerIndex={0} className="bento-card rounded-[32px] p-5 relative overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="editorial-eyebrow text-[#E06D44]">DAILY ENERGY</p>
            <h3 className="font-editorial text-lg font-bold text-[#2D231E] mt-0.5">
              {translations.calorieBudget}
            </h3>
          </div>
          <span
            className={`text-xs font-bold px-3 py-1 rounded-full border ${
              isOver
                ? 'bg-[#FBEAE8] text-[#B23D32] border-[#F0CFCB]'
                : 'bg-white/85 text-[#E06D44] border-white shadow-xs'
            }`}
          >
            {rawPct}%
          </span>
        </div>

        {/* 居中 3D 光学液镜圆环 */}
        <div className="flex items-center justify-center my-3">
          <div className="relative h-52 w-52 rounded-full liquid-lens-ring flex items-center justify-center p-2">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 180 180">
              <defs>
                <linearGradient id="editorialRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={isOver ? '#F2946B' : '#FFAD7A'} />
                  <stop offset="100%" stopColor={isOver ? '#D94B38' : '#E06D44'} />
                </linearGradient>
                <filter id="ringGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <circle
                cx="90"
                cy="90"
                r={ringRadius + 11}
                fill="none"
                stroke="rgba(125, 110, 102, 0.22)"
                strokeWidth="2"
                strokeDasharray="1.5 10"
              />
              <circle
                cx="90"
                cy="90"
                r={ringRadius}
                fill="none"
                stroke="rgba(224, 188, 164, 0.28)"
                strokeWidth="12"
              />
              <circle
                cx="90"
                cy="90"
                r={ringRadius}
                fill="none"
                stroke="url(#editorialRingGrad)"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                filter="url(#ringGlow)"
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-bold tracking-widest uppercase text-[#8D7D74]">
                {isOver ? translations.overBudget : translations.remaining}
              </span>
              <span
                className={`font-editorial text-4xl font-bold tracking-tight mt-0.5 ${
                  isOver ? 'text-[#C83E2E]' : 'text-[#2D231E]'
                }`}
              >
                <AnimatedNumber value={Math.abs(remainingCalories)} />
              </span>
              <span className="text-[11px] font-semibold text-[#9B8B82] mt-0.5">kcal</span>
            </div>
          </div>
        </div>

        {/* 底部双玻璃胶囊 */}
        <div className="grid grid-cols-2 gap-2.5 mt-3">
          <div className="rounded-2xl bg-white/75 border border-white/90 px-3.5 py-2.5 shadow-xs">
            <p className="text-[10px] text-[#7D6E66] font-semibold">{translations.consumed}</p>
            <p className="font-editorial text-lg font-bold text-[#2D231E] mt-0.5">
              <AnimatedNumber value={daySummary.calories} />{' '}
              <span className="font-sans text-[11px] font-normal text-[#8D7D74]">kcal</span>
            </p>
          </div>
          <div className="rounded-2xl bg-white/75 border border-white/90 px-3.5 py-2.5 shadow-xs">
            <p className="text-[10px] text-[#7D6E66] font-semibold">{translations.dailyTarget}</p>
            <p className="font-editorial text-lg font-bold text-[#E06D44] mt-0.5">
              <AnimatedNumber value={profile.dailyCalorieTarget} />{' '}
              <span className="font-sans text-[11px] font-normal text-[#8D7D74]">kcal</span>
            </p>
          </div>
        </div>
      </SpotlightCard>

      {/* 2. 三大营养素 + 3 项身体指标 (手机单列) */}
      <div className="flex flex-col gap-4">
          {/* Macros Card */}
          <SpotlightCard staggerIndex={1} className="bento-card bento-card-hover rounded-[30px] p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="editorial-eyebrow text-[#8D897F]">MACRONUTRIENTS</p>
                <h3 className="font-editorial text-xl font-bold text-[#2D231E] mt-0.5">
                  {translations.macroProgressTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={onNavigateToAdvisor}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D231E] bg-[#EFEFF4] hover:bg-[#E5E7EE] px-3.5 py-2 rounded-full transition cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#D4663A]" />
                {translations.navAdvisor}
                <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
              </button>
            </div>

            <div className="space-y-4">
              {macroBars.map((macro) => {
                const rawMacroPct = Math.round((macro.current / Math.max(1, macro.target)) * 100);
                const barWidth = Math.min(100, rawMacroPct);
                const isMacroOver = rawMacroPct > 100;
                return (
                  <div key={macro.key}>
                    <div className="flex items-baseline justify-between mb-1.5">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#2A312C]">
                        <span className={`h-2.5 w-2.5 rounded-full ${macro.dotCls}`} />
                        {macro.label}
                      </span>
                      <span className="text-xs font-medium text-[#7A776E] tabular-nums">
                        <strong className={`font-editorial text-base font-bold ${isMacroOver ? 'text-[#C83E2E]' : macro.textCls}`}>
                          {macro.current}g
                        </strong>{' '}
                        / {macro.target}g ·{' '}
                        <span className={isMacroOver ? 'text-[#C83E2E] font-bold' : ''}>{rawMacroPct}%</span>
                      </span>
                    </div>
                    <div className={`h-3 w-full rounded-full overflow-hidden p-0.5 ${macro.trackCls}`}>
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${macro.barCls}`}
                        style={{ width: `${Math.max(barWidth > 0 ? 4 : 0, barWidth)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </SpotlightCard>

          {/* 3 Body Metric Compact Bento Row */}
          <div className="grid grid-cols-3 gap-2.5">
            <SpotlightCard staggerIndex={2} className="bento-card rounded-[22px] p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#8D897F]">{translations.bmiShort}</span>
                <Scale className="h-3.5 w-3.5 text-[#7D6E66]" />
              </div>
              <div className="mt-1.5">
                <span className="font-editorial text-xl font-bold text-[#2D231E]">
                  <AnimatedNumber value={profile.bmi} decimals={1} />
                </span>
                <span className={`block w-fit mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${bmiMeta.cls}`}>
                  {bmiMeta.label}
                </span>
              </div>
            </SpotlightCard>

            <SpotlightCard staggerIndex={3} className="bento-card rounded-[22px] p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#8D897F]">{translations.bmrShort}</span>
                <Flame className="h-3.5 w-3.5 text-[#E06D44]" />
              </div>
              <div className="mt-1.5">
                <p className="font-editorial text-xl font-bold text-[#2D231E]">
                  <AnimatedNumber value={profile.bmr} />
                </p>
                <p className="text-[10px] text-[#8D897F] mt-0.5">kcal/d</p>
              </div>
            </SpotlightCard>

            <SpotlightCard staggerIndex={4} className="bento-card rounded-[22px] p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#8D897F]">{translations.tdeeShort}</span>
                <Activity className="h-3.5 w-3.5 text-[#E06D44]" />
              </div>
              <div className="mt-1.5">
                <p className="font-editorial text-xl font-bold text-[#2D231E]">
                  <AnimatedNumber value={profile.tdee} />
                </p>
                <p className="text-[10px] text-[#8D897F] mt-0.5">kcal/d</p>
              </div>
            </SpotlightCard>
          </div>
      </div>

      {/* 3. Catmull-Rom 焦散平滑趋势曲线 (近 7 天热量) */}
      <SpotlightCard staggerIndex={5} className="bento-card rounded-[28px] p-5">
        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="editorial-eyebrow text-[#8D897F] flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-[#E06D44]" />
              WEEKLY RHYTHM
            </p>
            <h3 className="font-editorial text-lg font-bold text-[#2D231E] mt-0.5">
              {translations.weeklyTrendTitle}
            </h3>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/80 border border-white text-[#5D5B53] shadow-xs">
            {translations.weeklyTargetLine} {profile.dailyCalorieTarget}
          </span>
        </div>

        {(() => {
          const W = 360;
          const H = 148;
          const padX = 20;
          const padTop = 32;
          const padBot = 16;
          const plotW = W - padX * 2;
          const plotH = H - padTop - padBot;
          const pts = weeklyStats.map((day, idx) => {
            const x = padX + (idx / Math.max(1, weeklyStats.length - 1)) * plotW;
            const ratio = Math.min(1, day.calories / maxWeeklyCal);
            const y = padTop + plotH * (1 - ratio);
            return { ...day, x, y };
          });
          const linePath = buildCatmullRomPath(pts);
          const areaPath =
            pts.length > 0
              ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${H - padBot} L ${pts[0].x.toFixed(1)} ${H - padBot} Z`
              : '';
          const targetY =
            padTop + plotH * (1 - Math.min(1, profile.dailyCalorieTarget / maxWeeklyCal));
          const activePt = pts.find((p) => p.date === selectedDate) ?? pts[pts.length - 1];

          return (
            <div className="relative">
              <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-40 overflow-visible">
                <defs>
                  <linearGradient id="causticArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgba(224, 109, 68, 0.34)" />
                    <stop offset="100%" stopColor="rgba(224, 109, 68, 0.0)" />
                  </linearGradient>
                  <filter id="curveGlow" x="-15%" y="-20%" width="130%" height="140%">
                    <feGaussianBlur stdDeviation="2.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                <line
                  x1={padX}
                  y1={targetY}
                  x2={W - padX}
                  y2={targetY}
                  stroke="rgba(212, 102, 58, 0.45)"
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                />

                {areaPath && <path d={areaPath} fill="url(#causticArea)" />}

                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#E06D44"
                    strokeWidth="3"
                    strokeLinecap="round"
                    filter="url(#curveGlow)"
                  />
                )}

                {activePt && (
                  <g transform={`translate(${Math.min(Math.max(activePt.x, 56), W - 56)}, ${Math.max(activePt.y - 18, 16)})`}>
                    <rect
                      x="-46"
                      y="-14"
                      width="92"
                      height="22"
                      rx="11"
                      fill="rgba(255,253,249,0.92)"
                      stroke="rgba(224,109,68,0.35)"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="1"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#2D231E"
                    >
                      {activePt.date.slice(5)} · {activePt.calories}
                    </text>
                  </g>
                )}

                {pts.map((pt) => {
                  const isSel = pt.date === selectedDate;
                  return (
                    <g
                      key={pt.date}
                      onClick={() => onChangeDate(pt.date)}
                      className="cursor-pointer"
                    >
                      <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                      {isSel && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={9}
                          fill="rgba(224, 109, 68, 0.22)"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSel ? 5 : 3.5}
                        fill="#FFFDF9"
                        stroke="#E06D44"
                        strokeWidth={isSel ? 3 : 2}
                      />
                    </g>
                  );
                })}
              </svg>

              <div className="flex items-center justify-between px-2 mt-1">
                {pts.map((pt) => {
                  const isSel = pt.date === selectedDate;
                  return (
                    <button
                      key={pt.date}
                      type="button"
                      onClick={() => onChangeDate(pt.date)}
                      className={`text-[10px] font-bold cursor-pointer transition ${
                        isSel ? 'text-[#E06D44]' : 'text-[#8D897F]'
                      }`}
                    >
                      {pt.date.slice(5)}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}
      </SpotlightCard>

      {/* 4. Food Journal Card (手机单列) */}
      <SpotlightCard staggerIndex={6} className="bento-card rounded-[28px] p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <p className="editorial-eyebrow text-[#8D897F]">FOOD JOURNAL</p>
              <h3 className="font-editorial text-xl font-bold text-[#2D231E] mt-0.5">
                {translations.todayMealsTitle}
              </h3>
            </div>
            <RippleButton
              type="button"
              onClick={onNavigateToLog}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#E06D44] text-white text-xs font-semibold hover:bg-[#CC5C35] shadow-sm shadow-[#E06D44]/20 cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" />
              {translations.goLogFood}
            </RippleButton>
          </div>

          {dayLogs.length === 0 ? (
            <div className="py-12 px-5 text-center rounded-[24px] border border-dashed border-[#DDD4C4] bg-[#F7F3EA]/70">
              <p className="font-editorial text-lg font-semibold text-[#2D231E]">
                {translations.noMealsLogged}
              </p>
              <p className="text-xs text-[#7A776E] mt-1.5 max-w-xs mx-auto leading-relaxed">
                {translations.noMealsLoggedHint}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {mealGroups.map((group) => {
                const items = dayLogs.filter((l) => l.mealType === group.type);
                if (items.length === 0) return null;
                const mealTotal = items.reduce((s, item) => s + item.calories, 0);
                const Icon = group.icon;
                return (
                  <div key={group.type} className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <span className={`p-1.5 rounded-full ${group.badge}`}>
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-xs font-bold text-[#2D231E]">{group.label}</span>
                      </div>
                      <span className="text-xs font-bold text-[#7A776E]">{mealTotal} kcal</span>
                    </div>

                    <div className="space-y-2">
                      {items.map((item) => {
                        const localized = localizeLoggedFood(item, language);
                        return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F7F8FA] border border-[#E8EAEE] hover:border-[#D7CEBC] transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {item.imageThumbnail && (
                              <img
                                src={item.imageThumbnail}
                                alt={localized.name}
                                className="h-12 w-12 rounded-xl object-cover shrink-0 border border-[#E6E8EE]"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#1D241F] truncate">
                                {localized.name}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#7A776E] mt-1">
                                {localized.portion && (
                                  <span className="truncate max-w-[140px]">
                                    {localized.portion} ·
                                  </span>
                                )}
                                <span className="px-1.5 py-0.5 rounded-md bg-[#E6EFE9] text-[#1F5441] font-semibold">
                                  P {item.macros.protein}g
                                </span>
                                <span className="px-1.5 py-0.5 rounded-md bg-[#F7EAE2] text-[#B24C24] font-semibold">
                                  C {item.macros.carbs}g
                                </span>
                                <span className="px-1.5 py-0.5 rounded-md bg-[#F5EEDC] text-[#966517] font-semibold">
                                  F {item.macros.fat}g
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-editorial text-lg font-bold text-[#2D231E]">
                              {item.calories}{' '}
                              <span className="font-sans text-[11px] font-medium text-[#8D897F]">
                                kcal
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => onDeleteLog(item.id)}
                              className="p-1.5 rounded-full text-[#9B968B] hover:text-[#B23D32] hover:bg-[#FBEAE8] transition cursor-pointer"
                              aria-label={`${translations.delete} ${localized.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SpotlightCard>
    </div>
  );
};

export default CalorieResultDisplay;
