// services/storageService.ts
import {
  AdviceHistoryItem,
  ApiSettings,
  BackupPayload,
  DailySummary,
  FoodLogEntry,
  Gender,
  Profile,
} from '../types';
import { DEFAULT_GEMINI_MODEL } from '../constants';
import { buildCompleteProfile, getLocalDateKey } from './calorieService';

const STORAGE_KEYS = {
  PROFILES: 'userProfiles',
  ACTIVE_PROFILE_LEGACY: 'activeProfile',
  ACTIVE_PROFILE_ID: 'activeProfileId_v2',
  FOOD_LOGS: 'nutripulse_food_logs_v2',
  ADVICE_HISTORY: 'nutripulse_advice_history_v2',
  API_SETTINGS: 'nutripulse_api_settings_v2',
};

export const getLocalDateString = (date: Date = new Date()): string => getLocalDateKey(date);

export const getRecentDates = (days: number = 7, anchorDateStr?: string): string[] => {
  const base = anchorDateStr ? new Date(`${anchorDateStr}T12:00:00`) : new Date();
  const result: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    result.push(getLocalDateKey(d));
  }
  return result;
};

export const loadProfiles = (): Profile[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROFILES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string')
      .map((item) =>
        buildCompleteProfile({
          ...item,
          gender: item.gender === Gender.FEMALE ? Gender.FEMALE : Gender.MALE,
          age: Number(item.age) || 28,
          height: Number(item.height) || 170,
          weight: Number(item.weight) || 65,
        }),
      );
  } catch (e) {
    console.error('Failed to load profiles:', e);
    return [];
  }
};

export const saveProfiles = (profiles: Profile[]): void => {
  localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify(profiles));
};

export const loadActiveProfileId = (profiles: Profile[]): string | null => {
  try {
    const savedId = localStorage.getItem(STORAGE_KEYS.ACTIVE_PROFILE_ID);
    if (savedId && profiles.some((p) => p.id === savedId)) {
      return savedId;
    }
    const legacyRaw = localStorage.getItem(STORAGE_KEYS.ACTIVE_PROFILE_LEGACY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy?.id && profiles.some((p) => p.id === legacy.id)) {
        return legacy.id;
      }
    }
    return profiles[0]?.id ?? null;
  } catch {
    return profiles[0]?.id ?? null;
  }
};

export const saveActiveProfileId = (profileId: string | null): void => {
  if (profileId) {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_PROFILE_ID, profileId);
  } else {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_PROFILE_ID);
  }
};

export const loadFoodLogs = (): FoodLogEntry[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FOOD_LOGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      createdAt:
        typeof item.createdAt === 'string'
          ? item.createdAt
          : new Date(item.createdAt || Date.now()).toISOString(),
    }));
  } catch (e) {
    console.error('Failed to load food logs:', e);
    return [];
  }
};

export const saveFoodLogs = (logs: FoodLogEntry[]): void => {
  localStorage.setItem(STORAGE_KEYS.FOOD_LOGS, JSON.stringify(logs));
};

export const summarizeDayLogs = (
  logs: FoodLogEntry[],
  profileId: string,
  dateKey: string,
): DailySummary => {
  const matched = logs.filter((item) => item.profileId === profileId && item.date === dateKey);
  return matched.reduce<DailySummary>(
    (acc, item) => ({
      date: dateKey,
      calories: Math.round(acc.calories + (item.calories || 0)),
      macros: {
        protein: Math.round((acc.macros.protein + (item.macros?.protein || 0)) * 10) / 10,
        carbs: Math.round((acc.macros.carbs + (item.macros?.carbs || 0)) * 10) / 10,
        fat: Math.round((acc.macros.fat + (item.macros?.fat || 0)) * 10) / 10,
      },
      count: acc.count + 1,
    }),
    {
      date: dateKey,
      calories: 0,
      macros: { protein: 0, carbs: 0, fat: 0 },
      count: 0,
    },
  );
};

export const loadAdviceHistory = (): AdviceHistoryItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ADVICE_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveAdviceHistory = (records: AdviceHistoryItem[]): void => {
  localStorage.setItem(STORAGE_KEYS.ADVICE_HISTORY, JSON.stringify(records.slice(0, 20)));
};

export const loadApiSettings = (): ApiSettings => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.API_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
        modelName:
          typeof parsed.modelName === 'string' && parsed.modelName.trim()
            ? parsed.modelName.trim()
            : DEFAULT_GEMINI_MODEL,
      };
    }
  } catch {
    // ignore parse failure
  }
  return {
    apiKey: '',
    modelName: DEFAULT_GEMINI_MODEL,
  };
};

export const saveApiSettings = (settings: ApiSettings): void => {
  localStorage.setItem(
    STORAGE_KEYS.API_SETTINGS,
    JSON.stringify({
      apiKey: settings.apiKey.trim(),
      modelName: settings.modelName.trim() || DEFAULT_GEMINI_MODEL,
    }),
  );
};

export const getEffectiveApiKey = (): { apiKey: string; source: 'local' | 'env' | 'none' } => {
  const localKey = loadApiSettings().apiKey;
  if (localKey) {
    return { apiKey: localKey, source: 'local' };
  }
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY || '').trim();
  if (envKey) {
    return { apiKey: envKey, source: 'env' };
  }
  return { apiKey: '', source: 'none' };
};

export const createBackupPayload = (
  profiles: Profile[],
  activeProfileId: string | null,
  foodLogs: FoodLogEntry[],
  adviceHistory: AdviceHistoryItem[],
): BackupPayload => ({
  version: 2,
  exportedAt: new Date().toISOString(),
  profiles,
  activeProfileId,
  foodLogs,
  adviceHistory,
});

export const parseBackupPayload = (jsonText: string): BackupPayload => {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.profiles)) {
    throw new Error('INVALID_BACKUP_FORMAT');
  }
  const profiles: Profile[] = parsed.profiles
    .filter((item: unknown) => item && typeof (item as Profile).id === 'string')
    .map((item: Partial<Profile>) =>
      buildCompleteProfile({
        ...item,
        name: item.name || 'User',
        gender: item.gender === Gender.FEMALE ? Gender.FEMALE : Gender.MALE,
        age: Number(item.age) || 28,
        height: Number(item.height) || 170,
        weight: Number(item.weight) || 65,
      }),
    );

  const foodLogs: FoodLogEntry[] = Array.isArray(parsed.foodLogs) ? parsed.foodLogs : [];
  const adviceHistory: AdviceHistoryItem[] = Array.isArray(parsed.adviceHistory)
    ? parsed.adviceHistory
    : [];
  const activeProfileId =
    typeof parsed.activeProfileId === 'string' &&
    profiles.some((p) => p.id === parsed.activeProfileId)
      ? parsed.activeProfileId
      : profiles[0]?.id ?? null;

  return {
    version: 2,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    profiles,
    activeProfileId,
    foodLogs,
    adviceHistory,
  };
};
