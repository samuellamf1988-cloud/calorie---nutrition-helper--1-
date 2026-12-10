// services/burnConverter.ts
import { AiPersona, FoodImageAnalysisResult, TrafficLightLevel } from '../types';
import type { Language } from '../context/LanguageContext';

export interface BurnEquivalents {
  riceBowls: number;       // 1 碗米饭 (~150g) ≈ 175 kcal
  jogMinutes: number;      // 慢跑 (~8 km/h) ≈ 10 kcal / min
  jumpRopeMinutes: number; // 跳绳 ≈ 12 kcal / min
}

/**
 * 将热量换算成直观扎心的日常参照物与运动时长
 */
export const convertCaloriesToEquivalents = (calories: number): BurnEquivalents => {
  const safeCal = Math.max(0, Number(calories) || 0);
  return {
    riceBowls: Number((safeCal / 175).toFixed(1)),
    jogMinutes: Math.round(safeCal / 10),
    jumpRopeMinutes: Math.round(safeCal / 12),
  };
};

/**
 * 根据热量与健康评分兜底判定红绿灯刺客等级
 */
export const inferTrafficLight = (
  calories: number | null,
  healthScore: number | null,
): TrafficLightLevel => {
  const cal = calories ?? 0;
  const score = healthScore ?? 6;
  if (cal >= 550 || score <= 4) return 'red';
  if (cal >= 320 || score <= 6) return 'yellow';
  return 'green';
};

/**
 * 生成内置示例食物的高清插画 DataURL（用于免 Key 一键体验与海报测试）
 */
export const createDemoFoodImageDataUrl = (): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#F7ECDC"/>
        <stop offset="100%" stop-color="#EBD6BC"/>
      </linearGradient>
      <linearGradient id="tea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#DFB285"/>
        <stop offset="65%" stop-color="#B97B48"/>
        <stop offset="100%" stop-color="#6F3E1E"/>
      </linearGradient>
      <linearGradient id="foam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FFFDF8"/>
        <stop offset="100%" stop-color="#F3E5CF"/>
      </linearGradient>
    </defs>
    <rect width="800" height="600" fill="url(#bg)"/>
    <circle cx="140" cy="120" r="110" fill="#D4663A" opacity="0.08"/>
    <circle cx="670" cy="490" r="150" fill="#17342A" opacity="0.07"/>
    <ellipse cx="400" cy="515" rx="145" ry="24" fill="#8B6849" opacity="0.22"/>
    <rect x="422" y="52" width="24" height="170" rx="12" transform="rotate(9 434 130)" fill="#17342A"/>
    <path d="M275 180 L525 180 L488 492 Q485 510 465 510 L335 510 Q315 510 312 492 Z" fill="url(#tea)" stroke="#FFF9F0" stroke-width="6"/>
    <path d="M275 180 L525 180 L516 250 Q450 268 400 252 Q345 236 284 252 Z" fill="url(#foam)"/>
    <path d="M292 248 Q330 292 365 258 Q405 298 448 258 Q485 288 512 248" fill="none" stroke="#8C4B20" stroke-width="10" stroke-linecap="round" opacity="0.55"/>
    <g fill="#3B2112">
      <circle cx="348" cy="472" r="18"/><circle cx="385" cy="480" r="19"/>
      <circle cx="424" cy="474" r="18"/><circle cx="456" cy="466" r="17"/>
      <circle cx="364" cy="442" r="16"/><circle cx="405" cy="446" r="17"/>
      <circle cx="442" cy="438" r="16"/>
    </g>
    <rect x="260" y="164" width="280" height="24" rx="12" fill="#FFFDF8" stroke="#E5D7C3" stroke-width="4"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

/**
 * 免 API Key 体验示例数据（支持 3 种人设即时切换）
 */
export const getDemoAnalysisResult = (
  persona: AiPersona,
  language: Language,
): FoodImageAnalysisResult => {
  if (language === 'en') {
    const personaCopy: Record<AiPersona, { roast: string; rescue: string }> = {
      bestie: {
        roast: 'Bestie, this cup of boba just erased your entire Tuesday Pilates class—tasty crime scene!',
        rescue: 'Scoop off half the cheese foam & skip the pearls next time to save ~190 kcal instantly.',
      },
      coach: {
        roast: '580 kcal of liquid sugar with almost zero protein. Drop the straw and give me 58 minutes on the treadmill.',
        rescue: 'Drink only half now, share the rest, and pair dinner with 150g lean chicken breast + greens.',
      },
      gentle: {
        roast: 'A sweet afternoon treat can totally lift your mood—just savor it slowly without guilt.',
        rescue: 'Sip half slowly, drink a big glass of water alongside, and keep dinner light and veggie-forward.',
      },
    };
    return {
      isFood: true,
      foodName: 'Brown Sugar Cheese Boba Tea',
      portionDescription: 'Large cup (~650ml) with cheese foam & pearls',
      estimatedCalories: 580,
      macros: { protein: 7, carbs: 84, fat: 24 },
      healthScore: 3,
      trafficLight: 'red',
      roastComment: personaCopy[persona].roast,
      rescueTip: personaCopy[persona].rescue,
      persona,
      evaluation: 'High in refined sugars and saturated fat from cheese foam; low in protein and dietary fiber.',
      advice: 'Treat as an occasional dessert rather than a daily drink; opting for unsweetened tea base cuts nearly half the calories.',
    };
  }

  const personaCopyZh: Record<AiPersona, { roast: string; rescue: string }> = {
    bestie: {
      roast: '姐妹，这杯芝士波波炫下去，你昨天咬牙跳的帕梅拉直接白干，妥妥的甜蜜热量刺客！',
      rescue: '现在立刻把顶层奶盖刮掉一半，珍珠只吃几颗解馋，当场就能省下约 180 大卡！',
    },
    coach: {
      roast: '580 大卡纯糖油炸弹，蛋白质只有 7g！喝完这杯请自觉去操场慢跑 58 分钟还债。',
      rescue: '立刻分一半给同事，晚饭主食减半并补足 150g 鸡胸肉或豆腐稳住全天宏量。',
    },
    gentle: {
      roast: '辛苦工作一下午，喝口甜甜的奶茶哄哄自己也没关系，慢慢小口品尝享受当下就好呀。',
      rescue: '可以刮掉一点点奶盖、搭配一杯温水慢慢喝，晚餐清淡多吃蔬菜就能轻松平衡回来。',
    },
  };

  return {
    isFood: true,
    foodName: '黑糖芝士波波奶茶',
    portionDescription: '大杯（约 650ml，含厚芝士奶盖与珍珠）',
    estimatedCalories: 580,
    macros: { protein: 7, carbs: 84, fat: 24 },
    healthScore: 3,
    trafficLight: 'red',
    roastComment: personaCopyZh[persona].roast,
    rescueTip: personaCopyZh[persona].rescue,
    persona,
    evaluation: '添加糖与奶盖饱和脂肪偏高，升糖较快且饱腹感短，属于典型的高热量饮品刺客。',
    advice: '建议当作偶尔解馋的甜品；下次点单选「去奶盖 + 无糖/三分糖 + 仙草替代珍珠」热量可直降一半。',
  };
};
