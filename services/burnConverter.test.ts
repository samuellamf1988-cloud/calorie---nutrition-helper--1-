// services/burnConverter.test.ts
import { describe, expect, it } from 'vitest';
import {
  convertCaloriesToEquivalents,
  getDemoAnalysisResult,
  inferTrafficLight,
} from './burnConverter';

describe('burnConverter', () => {
  it('converts calories to rice bowls, jogging and jump rope minutes accurately', () => {
    const res = convertCaloriesToEquivalents(580);
    expect(res.riceBowls).toBe(3.3);
    expect(res.jogMinutes).toBe(58);
    expect(res.jumpRopeMinutes).toBe(48);
  });

  it('infers traffic light rating properly', () => {
    expect(inferTrafficLight(240, 9)).toBe('green');
    expect(inferTrafficLight(420, 7)).toBe('yellow');
    expect(inferTrafficLight(620, 4)).toBe('red');
    expect(inferTrafficLight(280, 3)).toBe('red');
  });

  it('returns persona-specific demo results for both languages', () => {
    const zhBestie = getDemoAnalysisResult('bestie', 'zh');
    const zhCoach = getDemoAnalysisResult('coach', 'zh');
    const enGentle = getDemoAnalysisResult('gentle', 'en');
    expect(zhBestie.trafficLight).toBe('red');
    expect(zhBestie.roastComment).not.toBe(zhCoach.roastComment);
    expect(enGentle.foodName).toContain('Boba');
  });
});
