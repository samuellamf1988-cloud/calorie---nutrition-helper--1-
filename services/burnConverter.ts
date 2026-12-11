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
 * 本地人设金句模板池：按四大高频纠结场景（奶茶甜品 / 轻食刺客 / 夜宵炸鸡 / 干净减脂餐）精准点名吐槽
 */
export const getFallbackPersonaComments = (
  foodName: string,
  calories: number,
  trafficLight: TrafficLightLevel,
  language: Language,
): Record<AiPersona, string> => {
  const burn = convertCaloriesToEquivalents(calories);
  const name = foodName.trim() || (language === 'zh' ? '这顿美食' : 'this meal');
  const lower = name.toLowerCase();

  const isDrinkOrDessert = /奶茶|波波|奶盖|芝士|蛋糕|甜品|布丁|冰淇淋|拿铁|可乐|雪碧|糖水|boba|tea|cake|dessert|ice|latte|donut/.test(lower);
  const isSaladOrLight = /沙拉|轻食|拌面|麻辣烫|凉皮|牛油果|波奇|salad|poke|bowl|noodle/.test(lower);
  const isLateNightFried = /炸鸡|烧烤|汉堡|薯条|披萨|烤肉|火锅|fried|burger|pizza|bbq|wings|fries/.test(lower);

  if (language === 'en') {
    if (isDrinkOrDessert && trafficLight !== 'green') {
      return {
        bestie: `Bestie, "half sugar less ice" on ${name} (${calories} kcal) fools you, not the scale—that's ${burn.riceBowls} bowls of rice!`,
        coach: `${calories} kcal of liquid sugar & cream! Drop the straw—you owe ${burn.jogMinutes} minutes on the treadmill.`,
        gentle: `Sweet ${name} is a little hug for your mood—sip half, save half, and keep things light later.`,
      };
    }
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

  // 1. 奶茶 / 甜品刺客场景
  if (isDrinkOrDessert && trafficLight !== 'green') {
    return {
      bestie: `姐妹，点${name}选“去冰三分糖”的心理安慰骗得了自己骗不了秤！${calories} 大卡（≈${burn.riceBowls}碗米饭）下去，早上帕梅拉白跳啦！`,
      coach: `${name} 直接干进 ${calories} 大卡糖油快乐水！现在把吸管放下还来得及，不然慢跑 ${burn.jogMinutes} 分钟还债。`,
      gentle: `辛苦了这么久，用甜甜的${name}抱抱自己也没关系呀～喝一半留一半，快乐和轻盈我们都要。`,
    };
  }

  // 2. 假装健康的轻食 / 沙拉 / 拌面 / 麻辣烫场景
  if (isSaladOrLight && trafficLight !== 'green') {
    return {
      bestie: `别被${name}绿油油的外表骗了！${calories} 大卡里，多半刺客都藏在酱料和配菜里，妥妥背刺减脂人！`,
      coach: `表面轻食、实际 ${calories} 大卡热量偏高！下次点外卖记得让商家酱料单放、汤底别喝。`,
      gentle: `已经很努力在选健康外卖啦～这顿${name}把高热量的酱汁拨开一点，就是很棒的一餐。`,
    };
  }

  // 3. 夜宵 / 炸鸡 / 烧烤 / 汉堡场景
  if (isLateNightFried && trafficLight === 'red') {
    return {
      bestie: `嘴上说着要瘦，手却很诚实地拆开了${name}是吧？${calories} 大卡香是真香，明天上秤的眼泪也是真的！`,
      coach: `高脂炸弹${name}（${calories} 大卡）已入账！明天早上多喝水、午餐主食减半，立刻跑 ${burn.jogMinutes} 分钟补救！`,
      gentle: `深夜的快乐很治愈对不对？吃完${name}就安心睡个好觉，别带着愧疚感入睡，明天我们再慢慢调整。`,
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
      bestie: `哇塞这么自律？${name}才 ${calories} 大卡，照你这个吃法，今年夏天小吊带直接焊在身上好吧！`,
      coach: `漂亮！${name} 仅 ${calories} 大卡，高蛋白低脂模范餐，保持这个节奏体脂稳稳往下掉。`,
      gentle: `今天也有好好照顾身体呢～清爽又没负担的${name}，给你刚刚好的能量，超棒！`,
    };
  }

  return {
    bestie: `${name} 约 ${calories} 大卡，不算刺客但也别贪多，浅尝辄止最聪明！`,
    coach: `${name} 记账 ${calories} 大卡，热量适中，注意控制主食和油脂，补足优质蛋白。`,
    gentle: `刚刚好的一餐，慢慢吃这份${name}，配一杯温水会更有满足感哦。`,
  };
};

/**
 * 生成内置示例食物的高清插画 DataURL（支持多款样本：黑糖奶茶 / 牛油果轻食碗 / 脆皮炸鸡）
 */
export type DemoSampleId = 'boba' | 'salad' | 'fried';

export const createDemoFoodImageDataUrl = (sampleId: DemoSampleId = 'boba'): string => {
  if (sampleId === 'salad') {
    const saladSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
      <defs>
        <linearGradient id="sbg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#F6F7EE"/>
          <stop offset="100%" stop-color="#E7EFE0"/>
        </linearGradient>
      </defs>
      <rect width="800" height="600" fill="url(#sbg)"/>
      <circle cx="400" cy="310" r="215" fill="#FFFDF9" stroke="#E5DEC9" stroke-width="10"/>
      <circle cx="400" cy="310" r="185" fill="#DCEBD2"/>
      <ellipse cx="330" cy="270" rx="85" ry="62" fill="#84B86E" transform="rotate(-18 330 270)"/>
      <ellipse cx="470" cy="260" rx="75" ry="54" fill="#6AA158" transform="rotate(20 470 260)"/>
      <ellipse cx="360" cy="370" rx="78" ry="52" fill="#9BC983" transform="rotate(10 360 370)"/>
      <path d="M410 315 Q490 285 520 350 Q490 420 410 390 Z" fill="#C2DC78" stroke="#5E8E3E" stroke-width="8"/>
      <circle cx="455" cy="348" r="22" fill="#7D5432"/>
      <rect x="275" y="290" width="125" height="65" rx="22" fill="#E8B884" stroke="#D1945A" stroke-width="4" transform="rotate(-12 335 322)"/>
      <circle cx="385" cy="230" r="18" fill="#E65F45"/>
      <circle cx="435" cy="238" r="16" fill="#E65F45"/>
      <circle cx="315" cy="365" r="17" fill="#E65F45"/>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(saladSvg)}`;
  }

  if (sampleId === 'fried') {
    const friedSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
      <defs>
        <linearGradient id="fbg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FDF1E8"/>
          <stop offset="100%" stop-color="#F6D9C7"/>
        </linearGradient>
      </defs>
      <rect width="800" height="600" fill="url(#fbg)"/>
      <ellipse cx="400" cy="485" rx="235" ry="34" fill="#D2B59D" opacity="0.4"/>
      <path d="M220 260 L530 260 L495 470 Q490 492 465 492 L285 492 Q260 492 255 470 Z" fill="#E05D3B"/>
      <rect x="220" y="260" width="310" height="24" rx="8" fill="#FFFDF9"/>
      <ellipse cx="320" cy="240" rx="74" ry="56" fill="#D9822B" stroke="#B66216" stroke-width="6"/>
      <ellipse cx="425" cy="232" rx="78" ry="58" fill="#E89A3C" stroke="#B66216" stroke-width="6"/>
      <ellipse cx="375" cy="200" rx="68" ry="50" fill="#DFA048" stroke="#B66216" stroke-width="5"/>
      <rect x="498" y="135" width="128" height="330" rx="18" fill="#C83E2E" stroke="#FFFDF9" stroke-width="6"/>
      <rect x="554" y="65" width="16" height="80" rx="8" fill="#FFFDF9"/>
      <rect x="490" y="128" width="144" height="20" rx="10" fill="#FFFDF9"/>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(friedSvg)}`;
  }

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
 * 免 API Key 体验示例数据（支持 3 张堆叠卡分别展示对应菜品的真实评级与人设金句）
 */
export const getDemoAnalysisResult = (
  persona: AiPersona,
  language: Language,
  sampleId: DemoSampleId = 'boba',
): FoodImageAnalysisResult => {
  if (sampleId === 'salad') {
    if (language === 'en') {
      const personaComments: Record<AiPersona, string> = {
        bestie: 'Look at this clean bowl! 340 kcal & 34g protein—summer crop top season is officially yours!',
        coach: 'Textbook clean meal: 34g lean protein, healthy avocado fats, only 340 kcal. Keep stacking wins!',
        gentle: 'Fresh greens and tender chicken—a light, nourishing bowl that treats your body kindly.',
      };
      return {
        isFood: true,
        foodName: 'Avocado Chicken Power Bowl',
        portionDescription: '1 bowl (~360g, 150g chicken + half avocado)',
        estimatedCalories: 340,
        macros: { protein: 34, carbs: 22, fat: 13 },
        healthScore: 9,
        trafficLight: 'green',
        roastComment: personaComments[persona],
        personaComments,
        rescueTip: 'Ask for dressing on the side and dip lightly—already near-perfect fat-loss fuel!',
        persona,
        evaluation: 'High lean protein and monounsaturated fats with low glycemic load and high satiety.',
        advice: 'Great lunch or dinner anchor; add extra steamed broccoli if you need more volume.',
      };
    }

    const personaCommentsZh: Record<AiPersona, string> = {
      bestie: '哇塞这么自律？这碗才 340 大卡还带 34g 蛋白，今年夏天小吊带直接焊在身上好吧！',
      coach: '漂亮！34g 优质蛋白搭配牛油果好脂肪，热量仅 340 大卡，标准的模范减脂餐！',
      gentle: '今天也有好好照顾身体呢～清爽又有饱腹感的一碗轻食，给你刚刚好的能量，超棒！',
    };
    return {
      isFood: true,
      foodName: '牛油果鸡胸轻食碗',
      portionDescription: '1碗（约 360g，含香煎鸡胸与半颗牛油果）',
      estimatedCalories: 340,
      macros: { protein: 34, carbs: 22, fat: 13 },
      healthScore: 9,
      trafficLight: 'green',
      roastComment: personaCommentsZh[persona],
      personaComments: personaCommentsZh,
      rescueTip: '如果配了油醋汁或芝麻酱记得蘸着吃别全倒进去，就已经是满分减脂餐啦！',
      persona,
      evaluation: '高蛋白、优质单不饱和脂肪配比均衡，饱腹感强且升糖平稳，非常适合减脂期。',
      advice: '这顿吃得很稳！如果下午容易饿，可以额外加一小把圣女果或无糖豆浆。',
    };
  }

  if (sampleId === 'fried') {
    if (language === 'en') {
      const personaComments: Record<AiPersona, string> = {
        bestie: 'Bestie, talking about dieting all day then ordering fried chicken & cola? 760 kcal tastes amazing—so will tomorrow’s scale tears!',
        coach: '760 kcal high-fat bomb logged! Hydrate tomorrow morning, halve lunch carbs, and owe me 84 min jogging!',
        gentle: 'Late-night comfort hits different, right? Enjoy it mindfully without guilt—we will rebalance tomorrow.',
      };
      return {
        isFood: true,
        foodName: 'Crispy Fried Chicken & Cola',
        portionDescription: '3 fried chicken pieces + regular cola',
        estimatedCalories: 760,
        macros: { protein: 32, carbs: 64, fat: 42 },
        healthScore: 2,
        trafficLight: 'red',
        roastComment: personaComments[persona],
        personaComments,
        rescueTip: 'Peel off half the crispy skin and swap the regular cola for zero-sugar to save ~260 kcal!',
        persona,
        evaluation: 'Deep-fried coating plus sugary soda pushes fat and refined carbs above 80% of meal calories.',
        advice: 'Drink extra water to flush sodium and aim for high-fiber veggies + lean protein tomorrow.',
      };
    }

    const personaCommentsZh: Record<AiPersona, string> = {
      bestie: '嘴上说着要瘦到 90 斤，手却很诚实地拆开了炸鸡配可乐是吧？760 大卡香是真香，明天上秤的眼泪也是真的！',
      coach: '760 大卡高脂碳水炸弹已入账！明天早上多喝水、午餐主食减半，自觉慢跑 84 分钟还债！',
      gentle: '偶尔的快乐炸鸡很治愈对不对？吃完好好睡一觉，别带着愧疚感入睡，明天我们再清淡调整。',
    };
    return {
      isFood: true,
      foodName: '脆皮炸鸡配冰可乐',
      portionDescription: '炸鸡块 3 块 + 中杯含糖冰可乐',
      estimatedCalories: 760,
      macros: { protein: 32, carbs: 64, fat: 42 },
      healthScore: 2,
      trafficLight: 'red',
      roastComment: personaCommentsZh[persona],
      personaComments: personaCommentsZh,
      rescueTip: '把最厚的那层脆皮撕掉一半，冰可乐换成无糖零度，当场就能省下约 260 大卡！',
      persona,
      evaluation: '油炸面衣叠加精制糖饮料，脂肪与精制碳水双双爆表，钠含量也偏高容易水肿。',
      advice: '今晚多喝温水促排水肿，明天早餐选黑咖啡+水煮蛋+高纤维蔬菜帮助平衡回来。',
    };
  }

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
    bestie: '姐妹，去冰三分糖的心理安慰骗得了自己骗不了秤！这一口下去，今天早上的帕梅拉直接白跳！',
    coach: '580 大卡纯糖油快乐水，蛋白质只有 7g！现在把吸管放下还来得及，不然慢跑 64 分钟还债。',
    gentle: '辛苦工作一下午，喝口甜甜的奶茶抱抱自己也没关系呀～喝一半留一半，开心和轻盈我都要。',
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
