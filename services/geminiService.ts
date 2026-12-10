// services/geminiService.ts
import { GoogleGenAI, Type } from '@google/genai';
import { AI_LANGUAGE_INSTRUCTION, DEFAULT_GEMINI_MODEL } from '../constants';
import {
  ActivityLevel,
  AiPersona,
  DailySummary,
  FoodImageAnalysisResult,
  NutritionGoal,
  Profile,
  TrafficLightLevel,
} from '../types';
import { Language } from '../context/LanguageContext';
import { getEffectiveApiKey, loadApiSettings } from './storageService';
import { getFallbackPersonaComments, inferTrafficLight } from './burnConverter';

export class MissingApiKeyError extends Error {
  constructor(language: Language) {
    super(
      language === 'zh'
        ? '尚未配置 Gemini API Key，请点击右上角「设置」填入 API Key 后再试。'
        : 'Gemini API Key is not configured. Please open Settings in the top-right corner to add your key.',
    );
    this.name = 'MissingApiKeyError';
  }
}

const getClientAndModel = (language: Language) => {
  const { apiKey } = getEffectiveApiKey();
  if (!apiKey) {
    throw new MissingApiKeyError(language);
  }
  const { modelName } = loadApiSettings();
  const ai = new GoogleGenAI({ apiKey });
  return { ai, modelName: modelName || DEFAULT_GEMINI_MODEL };
};

const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  [ActivityLevel.SEDENTARY]: 'Sedentary (little or no exercise)',
  [ActivityLevel.LIGHTLY_ACTIVE]: 'Lightly active (light exercise 1-3 days/week)',
  [ActivityLevel.MODERATELY_ACTIVE]: 'Moderately active (moderate exercise 3-5 days/week)',
  [ActivityLevel.VERY_ACTIVE]: 'Very active (hard exercise 6-7 days/week)',
  [ActivityLevel.SUPER_ACTIVE]: 'Super active (intense physical job or 2x/day training)',
};

const GOAL_LABELS: Record<NutritionGoal, string> = {
  [NutritionGoal.LOSE_WEIGHT]: 'Fat loss (moderate caloric deficit)',
  [NutritionGoal.MAINTAIN]: 'Maintain weight & overall health',
  [NutritionGoal.GAIN_MUSCLE]: 'Lean muscle gain (moderate caloric surplus)',
};

/**
 * 结合档案指标与今日实际摄入情况，生成个性化营养建议
 */
export const getNutritionAdvice = async (
  profile: Profile,
  userGoal: string,
  dietaryPreferences: string,
  language: Language,
  todaySummary?: DailySummary | null,
): Promise<string> => {
  const { ai, modelName } = getClientAndModel(language);

  const todaySection =
    todaySummary && todaySummary.count > 0
      ? `\nToday's Logged Intake So Far (${todaySummary.date}, ${todaySummary.count} items):
- Consumed Calories: ${todaySummary.calories} kcal (Remaining vs target: ${profile.dailyCalorieTarget - todaySummary.calories} kcal)
- Consumed Macros: Protein ${todaySummary.macros.protein}g / ${profile.macroTargets.protein}g, Carbs ${todaySummary.macros.carbs}g / ${profile.macroTargets.carbs}g, Fat ${todaySummary.macros.fat}g / ${profile.macroTargets.fat}g
Please specifically account for what has already been eaten today and recommend how to adjust the remaining meals.`
      : `\nNo meals have been logged yet today. Provide a balanced full-day eating plan.`;

  const prompt = `User Health Profile:
- Gender: ${profile.gender}, Age: ${profile.age}, Height: ${profile.height} cm, Weight: ${profile.weight} kg
- BMI: ${profile.bmi} (${profile.bmiCategory})
- Activity Level: ${ACTIVITY_LABELS[profile.activityLevel]}
- Primary Goal: ${GOAL_LABELS[profile.goal]}
- BMR: ${profile.bmr} kcal | TDEE: ${profile.tdee} kcal | Recommended Daily Target: ${profile.dailyCalorieTarget} kcal
- Daily Macro Targets: Protein ${profile.macroTargets.protein}g, Carbs ${profile.macroTargets.carbs}g, Fat ${profile.macroTargets.fat}g
${todaySection}
${userGoal.trim() ? `\nSpecific User Request / Goal: ${userGoal.trim()}` : ''}
${dietaryPreferences.trim() ? `\nDietary Preferences / Restrictions: ${dietaryPreferences.trim()}` : ''}

Please provide a clear, structured, actionable nutrition plan using Markdown headings and bullet points:
1. Quick assessment of current targets (and today's remaining budget if provided)
2. Practical meal suggestions (with rough portions and macro highlights)
3. 2-3 sustainable daily habits or hydration/protein tips.
${AI_LANGUAGE_INSTRUCTION[language]}`;

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config: {
        systemInstruction: `You are a certified, encouraging, evidence-based registered dietitian and sports nutritionist. Keep recommendations realistic, delicious, and sustainable. Avoid extreme diets. ${AI_LANGUAGE_INSTRUCTION[language]}`,
        temperature: 0.7,
        topP: 0.95,
      },
    });

    if (response && response.text) {
      return response.text;
    }
    throw new Error(
      language === 'zh'
        ? 'AI 返回了空内容，请稍后重试。'
        : 'AI returned an empty response. Please try again.',
    );
  } catch (error) {
    if (error instanceof MissingApiKeyError) throw error;
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(
      language === 'zh'
        ? `获取营养建议失败：${msg}`
        : `Failed to get nutrition advice: ${msg}`,
    );
  }
};

/**
 * 使用标准多模态模型 + 严格 JSON Schema 分析食物图片
 * 单次调用同时返回 3 种人设定制短金句（毒舌闺蜜 / 严厉教练 / 温柔哄睡），零二次扣费、切换即刻生效！
 */
export const analyzeFoodImage = async (
  base64Image: string,
  mimeType: string,
  language: Language,
  persona: AiPersona = 'bestie',
): Promise<FoodImageAnalysisResult> => {
  const { ai, modelName } = getClientAndModel(language);

  const prompt = `Analyze this image as a viral-savvy professional nutritionist.
1. Determine whether the image clearly shows food or beverages ("isFood": boolean).
2. Identify the dish/food items ("foodName") and estimate the visible portion ("portionDescription").
3. Estimate total calories in kcal ("estimatedCalories") and macronutrients in grams: "protein", "carbs", "fat".
4. Give a "healthScore" from 1 to 10 (10 = very nutritious & balanced) and a traffic-light rating ("trafficLight"):
   - "green": <= 300 kcal or high-protein low-fat balanced meal
   - "yellow": 300~600 kcal moderate meal
   - "red": > 600 kcal or high sugar/oil/fat calorie assassin
5. Generate THREE ultra-short, punchy, food-specific one-liners (each <= 36 Chinese chars or <= 20 English words, specifically naming key ingredients like boba/cheese foam/fried skin):
   - "bestieComment": Sassy, witty, Xiaohongshu-style best friend roast ("毒舌闺蜜")
   - "coachComment": Strict, punchy fitness coach callout ("严厉教练")
   - "gentleComment": Warm, soothing, zero-guilt encouragement ("温柔哄睡")
6. Generate one ultra-practical "rescueTip" (e.g., "scrape off half the cream to save ~120 kcal").
7. Provide concise "evaluation" and "advice".
If the image does NOT show food, set "isFood" to false, "estimatedCalories" to 0, macros to 0, "healthScore" to 0, "trafficLight" to "yellow".
${AI_LANGUAGE_INSTRUCTION[language]}`;

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Image,
            },
          },
          { text: prompt },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isFood: { type: Type.BOOLEAN },
            foodName: { type: Type.STRING },
            portionDescription: { type: Type.STRING },
            estimatedCalories: { type: Type.NUMBER },
            protein: { type: Type.NUMBER },
            carbs: { type: Type.NUMBER },
            fat: { type: Type.NUMBER },
            healthScore: { type: Type.NUMBER },
            trafficLight: { type: Type.STRING },
            bestieComment: { type: Type.STRING },
            coachComment: { type: Type.STRING },
            gentleComment: { type: Type.STRING },
            rescueTip: { type: Type.STRING },
            evaluation: { type: Type.STRING },
            advice: { type: Type.STRING },
          },
          required: [
            'isFood',
            'foodName',
            'portionDescription',
            'estimatedCalories',
            'protein',
            'carbs',
            'fat',
            'healthScore',
            'trafficLight',
            'bestieComment',
            'coachComment',
            'gentleComment',
            'rescueTip',
            'evaluation',
            'advice',
          ],
        },
        temperature: 0.45,
      },
    });

    if (!response?.text) {
      throw new Error(
        language === 'zh'
          ? 'AI 未返回分析结果，请重试。'
          : 'AI returned an empty response for this image.',
      );
    }

    let rawText = response.text.trim();
    const fenceMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenceMatch?.[1]) {
      rawText = fenceMatch[1].trim();
    }

    const parsed = JSON.parse(rawText) as {
      isFood?: boolean;
      foodName?: string;
      portionDescription?: string;
      estimatedCalories?: number;
      protein?: number;
      carbs?: number;
      fat?: number;
      healthScore?: number;
      trafficLight?: string;
      bestieComment?: string;
      coachComment?: string;
      gentleComment?: string;
      rescueTip?: string;
      evaluation?: string;
      advice?: string;
    };

    const isFood = Boolean(parsed.isFood);
    const clampNum = (v: unknown, min = 0, max = 10000) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : 0;
    };

    const foodName =
      parsed.foodName?.trim() ||
      (language === 'zh' ? '未识别食物' : 'Unidentified Food');
    const estimatedCalories = isFood ? clampNum(parsed.estimatedCalories) : null;
    const macros = {
      protein: isFood ? clampNum(parsed.protein, 0, 500) : 0,
      carbs: isFood ? clampNum(parsed.carbs, 0, 1000) : 0,
      fat: isFood ? clampNum(parsed.fat, 0, 500) : 0,
    };
    const healthScore = isFood ? clampNum(parsed.healthScore, 1, 10) : null;
    const rawLight = String(parsed.trafficLight || '').toLowerCase();
    const trafficLight: TrafficLightLevel =
      rawLight === 'green' || rawLight === 'yellow' || rawLight === 'red'
        ? rawLight
        : inferTrafficLight(estimatedCalories, macros, healthScore);

    // AI 定制金句为主，任何缺失字段自动由本地模板池兜底
    const fallbacks = getFallbackPersonaComments(
      foodName,
      estimatedCalories ?? 0,
      trafficLight,
      language,
    );
    const personaComments: Record<AiPersona, string> = {
      bestie: parsed.bestieComment?.trim() || fallbacks.bestie,
      coach: parsed.coachComment?.trim() || fallbacks.coach,
      gentle: parsed.gentleComment?.trim() || fallbacks.gentle,
    };

    return {
      isFood,
      foodName,
      portionDescription: parsed.portionDescription?.trim() || '',
      estimatedCalories,
      macros,
      healthScore,
      trafficLight,
      roastComment: personaComments[persona],
      personaComments,
      rescueTip: parsed.rescueTip?.trim() || parsed.advice?.trim() || '',
      persona,
      evaluation: parsed.evaluation?.trim() || '',
      advice: parsed.advice?.trim() || '',
    };
  } catch (error) {
    if (error instanceof MissingApiKeyError) throw error;
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(
      language === 'zh'
        ? `图片分析失败：${msg}`
        : `Failed to analyze food image: ${msg}`,
    );
  }
};

/**
 * 测试当前 API Key 与选定模型是否连通
 */
export const testApiConnection = async (
  apiKey: string,
  modelName: string,
  language: Language,
): Promise<boolean> => {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new MissingApiKeyError(language);
  }
  const ai = new GoogleGenAI({ apiKey: trimmedKey });
  const response = await ai.models.generateContent({
    model: modelName,
    contents: 'Reply with OK only.',
    config: {
      maxOutputTokens: 16,
      temperature: 0,
    },
  });
  return Boolean(response?.text);
};
