// services/burnConverter.ts
import {
  AiPersona,
  FoodImageAnalysisResult,
  MacroNutrients,
  TrafficLightLevel,
} from '../types';
import type { Language } from '../context/LanguageContext';

export interface BurnEquivalents {
  riceBowls: number;       // 1 标准小碗米饭 ≈ 150 kcal
  jogMinutes: number;      // 慢跑消耗 ≈ 9 kcal / min
  jumpRopeMinutes: number; // 跳绳消耗 ≈ 12 kcal / min
}

/**
 * 将热量换算成直观扎心的日常参照物与运动时长（前端零延迟纯计算）
 */
export const convertCaloriesToEquivalents = (calories: number): BurnEquivalents => {
  const safeCal = Math.max(0, Number(calories) || 0);
  return {
    riceBowls: Number((safeCal / 150).toFixed(1)),
    jogMinutes: Math.round(safeCal / 9),
    jumpRopeMinutes: Math.round(safeCal / 12),
  };
};

/**
 * 结合单餐热量 + 宏量营养素占比判定红绿灯刺客等级（不依赖精确克重）
 * - 红灯（热量刺客）：单份 > 600 kcal，或脂肪/碳水热量占比过高且热量 > 350 kcal，或健康分 <= 4
 * - 绿灯（放心炫）：单份 <= 300 kcal，或高蛋白低脂（蛋白 >= 25g 且脂肪 <= 15g 且热量 <= 500）
 * - 黄灯（浅尝辄止）：其余 300~600 kcal 区间
 */
export const inferTrafficLight = (
  calories: number | null,
  macros?: MacroNutrients | null,
  healthScore?: number | null,
): TrafficLightLevel => {
  const cal = Math.max(0, calories ?? 0);
  const protein = Math.max(0, macros?.protein ?? 0);
  const carbs = Math.max(0, macros?.carbs ?? 0);
  const fat = Math.max(0, macros?.fat ?? 0);
  const macroCal = protein * 4 + carbs * 4 + fat * 9;

  const fatRatio = macroCal > 0 ? (fat * 9) / macroCal : 0;
  const carbRatio = macroCal > 0 ? (carbs * 4) / macroCal : 0;

  if (
    cal > 600 ||
    (healthScore !== null && healthScore !== undefined && healthScore <= 4) ||
    (cal > 350 && fatRatio > 0.45) ||
    (cal > 380 && carbRatio > 0.68 && protein < 10)
  ) {
    return 'red';
  }

  if (
    cal <= 300 ||
    (protein >= 25 && fat <= 15 && cal <= 500)
  ) {
    return 'green';
  }

  return 'yellow';
};

/**
 * 本地人设金句模板池（用于手动/快捷记账零成本生成，以及 AI 未吐出某人设时的兜底）
 */
export const getFallbackPersonaComments = (
  foodName: string,
  calories: number,
  trafficLight: TrafficLightLevel,
  language: Language,
): Record<AiPersona, string> => {
  const burn = convertCaloriesToEquivalents(calories);
  const name = foodName.trim() || (language === 'zh' ? '这顿美食' : 'this meal');

  if (language === 'en') {
    if (trafficLight === 'red') {
      return {
        bestie: `Bestie, ${name} (${calories} kcal) is a certified calorie assassin—that's ${burn.riceBowls} bowls of rice right there!`,
        coach: `${calories} kcal for ${name}! Lace up now—you owe me ${burn.jogMinutes} minutes on the treadmill.`,
        gentle: `Enjoying ${name} once in a while is totally fine—savor every bite and keep your next meal light.`,
      };
    }
    if (trafficLight === 'green') {
      return {
        bestie: `Look at you glowing! ${name} at only ${calories} kcal—guilt-free perfection, go ahead and enjoy!`,
        coach: `Clean fuel! ${name} (${calories} kcal) hits the target. Keep this discipline going.`,
        gentle: `Such a nourishing choice—${name} gives your body steady energy without any burden.`,
      };
    }
    return {
      bestie: `${name} is ${calories} kcal—not a villain, just don't sneak a second serving, bestie!`,
      coach: `${calories} kcal logged for ${name}. Portion control matters—pair it with extra veggies and protein.`,
      gentle: `A balanced pick! Enjoy ${name} mindfully and hydrate well throughout the afternoon.`,
    };
  }

  if (trafficLight === 'red') {
    return {
      bestie: `姐妹，这份${name}直接干到 ${calories} 大卡（≈${burn.riceBowls}碗米饭），妥妥的快乐热量刺客！`,
      coach: `${name} 热量高达 ${calories} 大卡！吃完自觉慢跑 ${burn.jogMinutes} 分钟还债，别偷懒。`,
      gentle: `偶尔吃一顿喜欢的${name}犒劳自己也没关系呀，细嚼慢咽享受当下，下一餐清淡点就好。`,
    };
  }

  if (trafficLight === 'green') {
    return {
      bestie: `太自律了吧！${name}才 ${calories} 大卡，放心炫完全无负担，今天稳赢！`,
      coach: `标准干净饮食！${name} 仅 ${calories} 大卡，保持这个节奏，体脂稳步下降。`,
      gentle: `很温柔又清爽的一餐呢，${name}给身体刚刚好的能量，好好享受这一刻吧。`,
    };
  }

  return {
    bestie: `${name} 约 ${calories} 大卡，不算刺客但也别贪多，浅尝辄止最聪明！`,
    coach: `${name} 记账 ${calories} 大卡，热量适中，注意控制主食和油脂，补足优质蛋白。`,
    gentle: `刚刚好的一餐，慢慢吃这份${name}，配一杯温水会更有满足感哦。`,
  };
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
 * 免 API Key 体验示例数据（一次包含全部 3 种人设，零延迟秒切换）
 */
export const getDemoAnalysisResult = (
  persona: AiPersona,
  language: Language,
): FoodImageAnalysisResult => {
  if (language === 'en') {
    const personaComments: Record<AiPersona, string> = {
      bestie: 'Bestie, this cheese boba just erased your entire Tuesday Pilates class—tasty crime scene!',
      coach: '580 kcal of liquid sugar & cream with only 7g protein. Drop the straw and run 64 minutes!',
      gentle: 'A sweet afternoon treat can totally lift your mood—savor it slowly with zero guilt.',
    };
    return {
      isFood: true,
      foodName: 'Brown Sugar Cheese Boba Tea',
      portionDescription: 'Large cup (~650ml) with cheese foam & pearls',
      estimatedCalories: 580,
      macros: { protein: 7, carbs: 84, fat: 24 },
      healthScore: 3,
      trafficLight: 'red',
      roastComment: personaComments[persona],
      personaComments,
      rescueTip: 'Scoop off half the cheese foam & leave half the pearls to save ~180 kcal right away.',
      persona,
      evaluation: 'High in refined sugars and saturated fat from cheese foam; low in protein and dietary fiber.',
      advice: 'Treat as an occasional dessert; opting for unsweetened tea base cuts nearly half the calories.',
    };
  }

  const personaCommentsZh: Record<AiPersona, string> = {
    bestie: '姐妹，这杯珍珠+奶盖炫下去，你昨天咬牙跳的帕梅拉直接白干，妥妥的甜蜜热量刺客！',
    coach: '580 大卡纯糖油炸弹，蛋白质只有 7g！喝完这杯请自觉去操场慢跑 64 分钟还债。',
    gentle: '辛苦工作一下午，喝口甜甜的奶茶哄哄自己也没关系，慢慢小口品尝享受当下就好呀。',
  };

  return {
    isFood: true,
    foodName: '黑糖芝士波波奶茶',
    portionDescription: '大杯（约 650ml，含厚芝士奶盖与珍珠）',
    estimatedCalories: 580,
    macros: { protein: 7, carbs: 84, fat: 24 },
    healthScore: 3,
    trafficLight: 'red',
    roastComment: personaCommentsZh[persona],
    personaComments: personaCommentsZh,
    rescueTip: '现在立刻把顶层奶盖刮掉一半、珍珠少吃一半，当场就能省下约 180 大卡！',
    persona,
    evaluation: '添加糖与奶盖饱和脂肪偏高，升糖较快且饱腹感短，属于典型的高热量饮品刺客。',
    advice: '建议当作偶尔解馋的甜品；下次点单选「去奶盖 + 无糖/三分糖 + 仙草替代珍珠」热量可直降一半。',
  };
};
