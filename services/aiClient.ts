// services/aiClient.ts
import {
  AiCallEnvelope,
  AiPersona,
  AiQuotaInfo,
  DailySummary,
  FoodImageAnalysisResult,
  Profile,
} from '../types';
import type { Language } from '../context/LanguageContext';
import {
  analyzeFoodImage as directAnalyzeFoodImage,
  getNutritionAdvice as directGetNutritionAdvice,
  testApiConnection as directTestApiConnection,
} from './geminiService';

export type AiClientMode = 'direct' | 'proxy';

export class QuotaExceededError extends Error {
  quota: AiQuotaInfo;
  constructor(language: Language, quota: AiQuotaInfo) {
    super(
      language === 'zh'
        ? '今日免费 AI 识别次数已用完，请明日再来或升级会员解锁无限次。'
        : 'Daily free AI quota reached. Come back tomorrow or upgrade for unlimited scans.',
    );
    this.name = 'QuotaExceededError';
    this.quota = quota;
  }
}

export interface IAiClient {
  readonly mode: AiClientMode;
  checkQuota(): Promise<AiQuotaInfo>;
  analyzeFoodImage(
    base64Image: string,
    mimeType: string,
    language: Language,
    persona?: AiPersona,
  ): Promise<AiCallEnvelope<FoodImageAnalysisResult>>;
  getNutritionAdvice(
    profile: Profile,
    userGoal: string,
    dietaryPreferences: string,
    language: Language,
    todaySummary?: DailySummary | null,
  ): Promise<AiCallEnvelope<string>>;
  testConnection(apiKey: string, modelName: string, language: Language): Promise<boolean>;
}

const UNLIMITED_QUOTA: AiQuotaInfo = {
  remainingFreeCount: null,
  dailyLimit: null,
  isUnlimited: true,
};

/**
 * 方案 A：纯前端直连 Gemini（适用于个人使用、本地开发与演示期）
 */
class DirectGeminiClient implements IAiClient {
  readonly mode: AiClientMode = 'direct';

  async checkQuota(): Promise<AiQuotaInfo> {
    return UNLIMITED_QUOTA;
  }

  async analyzeFoodImage(
    base64Image: string,
    mimeType: string,
    language: Language,
    persona: AiPersona = 'bestie',
  ): Promise<AiCallEnvelope<FoodImageAnalysisResult>> {
    const data = await directAnalyzeFoodImage(base64Image, mimeType, language, persona);
    return { data, quota: UNLIMITED_QUOTA };
  }

  async getNutritionAdvice(
    profile: Profile,
    userGoal: string,
    dietaryPreferences: string,
    language: Language,
    todaySummary?: DailySummary | null,
  ): Promise<AiCallEnvelope<string>> {
    const data = await directGetNutritionAdvice(
      profile,
      userGoal,
      dietaryPreferences,
      language,
      todaySummary,
    );
    return { data, quota: UNLIMITED_QUOTA };
  }

  async testConnection(apiKey: string, modelName: string, language: Language): Promise<boolean> {
    return directTestApiConnection(apiKey, modelName, language);
  }
}

/**
 * 方案 B：后端代理实现（预留对接 Cloudflare Worker / 云函数托管 Key 与每日免费额度控制）
 * 启用方式：在 .env.local 配置 VITE_AI_PROXY_URL=https://your-worker.example.com/api
 */
class BackendProxyClient implements IAiClient {
  readonly mode: AiClientMode = 'proxy';
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  private parseQuota(payload: any): AiQuotaInfo {
    const remaining =
      typeof payload?.remainingFreeCount === 'number' ? payload.remainingFreeCount : null;
    const dailyLimit =
      typeof payload?.dailyLimit === 'number' ? payload.dailyLimit : null;
    return {
      remainingFreeCount: remaining,
      dailyLimit,
      isUnlimited: Boolean(payload?.isUnlimited),
    };
  }

  async checkQuota(): Promise<AiQuotaInfo> {
    const res = await fetch(`${this.baseUrl}/quota`, { credentials: 'include' });
    if (!res.ok) return UNLIMITED_QUOTA;
    const json = await res.json();
    return this.parseQuota(json);
  }

  async analyzeFoodImage(
    base64Image: string,
    mimeType: string,
    language: Language,
    persona: AiPersona = 'bestie',
  ): Promise<AiCallEnvelope<FoodImageAnalysisResult>> {
    const res = await fetch(`${this.baseUrl}/analyze-food`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ base64Image, mimeType, language, persona }),
    });
    const json = await res.json();
    const quota = this.parseQuota(json);
    if (res.status === 429 || json?.code === 'QUOTA_EXCEEDED') {
      throw new QuotaExceededError(language, quota);
    }
    if (!res.ok) {
      throw new Error(json?.error || `Proxy error (${res.status})`);
    }
    return { data: json.data as FoodImageAnalysisResult, quota };
  }

  async getNutritionAdvice(
    profile: Profile,
    userGoal: string,
    dietaryPreferences: string,
    language: Language,
    todaySummary?: DailySummary | null,
  ): Promise<AiCallEnvelope<string>> {
    const res = await fetch(`${this.baseUrl}/nutrition-advice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ profile, userGoal, dietaryPreferences, language, todaySummary }),
    });
    const json = await res.json();
    const quota = this.parseQuota(json);
    if (res.status === 429 || json?.code === 'QUOTA_EXCEEDED') {
      throw new QuotaExceededError(language, quota);
    }
    if (!res.ok) {
      throw new Error(json?.error || `Proxy error (${res.status})`);
    }
    return { data: String(json.data || ''), quota };
  }

  async testConnection(): Promise<boolean> {
    const res = await fetch(`${this.baseUrl}/health`);
    return res.ok;
  }
}

const directClient = new DirectGeminiClient();

/**
 * 统一 AI 客户端工厂：如果配置了 VITE_AI_PROXY_URL 自动切后端代理，否则走直连 Gemini
 */
export const getAiClient = (): IAiClient => {
  const proxyUrl = (import.meta.env.VITE_AI_PROXY_URL || '').trim();
  if (proxyUrl) {
    return new BackendProxyClient(proxyUrl);
  }
  return directClient;
};
