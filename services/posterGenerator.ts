// services/posterGenerator.ts
import { AiPersona, FoodImageAnalysisResult, TrafficLightLevel } from '../types';
import type { Language } from '../context/LanguageContext';
import { convertCaloriesToEquivalents } from './burnConverter';

export interface PosterInput {
  imageSrc: string;
  result: FoodImageAnalysisResult;
  portionMultiplier: number;
  language: Language;
}

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load poster image'));
    img.src = src;
  });

const drawRoundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

/**
 * 支持中英文混排的精确 Canvas 多行折行绘制
 */
const drawWrappedText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number => {
  const chars = Array.from(text.trim());
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < chars.length; i++) {
    const testLine = line + chars[i];
    if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
      lineCount++;
      if (lineCount >= maxLines) {
        ctx.fillText(line.slice(0, -1) + '…', x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = chars[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
};

/**
 * 纯前端 Canvas 生成小红书风 3:4 竖版食物测评海报 (900 x 1200)
 */
export const generateReviewPoster = async ({
  imageSrc,
  result,
  portionMultiplier,
  language,
}: PosterInput): Promise<string> => {
  const W = 900;
  const H = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const isZh = language === 'zh';
  const serifFont = '"Georgia", "Songti SC", "STSong", "Microsoft YaHei", serif';
  const sansFont = '"PingFang SC", "Microsoft YaHei", -apple-system, sans-serif';

  // 1. 暖白杂志纸感画布
  ctx.fillStyle = '#F6F3EC';
  ctx.fillRect(0, 0, W, H);

  // 顶部柔和光晕
  const topGlow = ctx.createRadialGradient(140, 80, 20, 140, 80, 420);
  topGlow.addColorStop(0, 'rgba(167, 204, 183, 0.28)');
  topGlow.addColorStop(1, 'rgba(246, 243, 236, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H);

  const rightGlow = ctx.createRadialGradient(820, 200, 20, 820, 200, 380);
  rightGlow.addColorStop(0, 'rgba(235, 191, 148, 0.28)');
  rightGlow.addColorStop(1, 'rgba(246, 243, 236, 0)');
  ctx.fillStyle = rightGlow;
  ctx.fillRect(0, 0, W, H);

  // 2. 顶部杂志眉标栏
  const dateStr = new Date().toLocaleDateString(isZh ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  ctx.fillStyle = '#17342A';
  ctx.font = `700 24px ${serifFont}`;
  ctx.fillText('NutriPulse', 52, 66);

  ctx.fillStyle = '#8D897F';
  ctx.font = `700 14px ${sansFont}`;
  ctx.fillText(isZh ? 'FOOD ASSASSIN LAB · 食物热量测评卡' : 'FOOD ASSASSIN LAB · NUTRITION CARD', 200, 64);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#7A776E';
  ctx.font = `600 16px ${sansFont}`;
  ctx.fillText(dateStr, W - 52, 64);
  ctx.textAlign = 'left';

  // 细分割线
  ctx.strokeStyle = '#E2DACA';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(52, 86);
  ctx.lineTo(W - 52, 86);
  ctx.stroke();

  // 3. 大圆角食物实拍图 (object-cover 居中裁切)
  const imgX = 52;
  const imgY = 110;
  const imgW = W - 104;
  const imgH = 440;

  ctx.save();
  drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 32);
  ctx.clip();
  try {
    const img = await loadImage(imageSrc);
    const scale = Math.max(imgW / img.width, imgH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, imgX + (imgW - dw) / 2, imgY + (imgH - dh) / 2, dw, dh);
  } catch {
    ctx.fillStyle = '#EAE3D5';
    ctx.fillRect(imgX, imgY, imgW, imgH);
  }
  // 底部轻微暗角以便层次清晰
  const vignette = ctx.createLinearGradient(0, imgY + imgH - 120, 0, imgY + imgH);
  vignette.addColorStop(0, 'rgba(23, 52, 42, 0)');
  vignette.addColorStop(1, 'rgba(23, 52, 42, 0.45)');
  ctx.fillStyle = vignette;
  ctx.fillRect(imgX, imgY + imgH - 120, imgW, 120);
  ctx.restore();

  // 食物图片柔边
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 32);
  ctx.stroke();

  // 4. 右上角倾斜复古红绿灯印章
  const stampMeta: Record<
    TrafficLightLevel,
    { color: string; bg: string; labelZh: string; labelEn: string }
  > = {
    red: { color: '#C83E2E', bg: 'rgba(253, 245, 243, 0.94)', labelZh: '热量刺客！', labelEn: 'ASSASSIN!' },
    yellow: { color: '#B87616', bg: 'rgba(253, 249, 240, 0.94)', labelZh: '浅尝辄止', labelEn: 'WATCH OUT' },
    green: { color: '#1F6B4E', bg: 'rgba(242, 250, 245, 0.94)', labelZh: '放心炫！', labelEn: 'GUILT-FREE' },
  };
  const stamp = stampMeta[result.trafficLight] ?? stampMeta.yellow;

  ctx.save();
  ctx.translate(W - 148, imgY + 92);
  ctx.rotate((-13 * Math.PI) / 180);
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.fillStyle = stamp.bg;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = stamp.color;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = stamp.color;
  ctx.textAlign = 'center';
  ctx.font = `800 22px ${sansFont}`;
  ctx.fillText(isZh ? stamp.labelZh : stamp.labelEn, 0, 8);
  ctx.font = `700 12px ${sansFont}`;
  ctx.fillText(
    result.healthScore ? `${result.healthScore}/10 SCORE` : 'AI RATED',
    0,
    30,
  );
  ctx.restore();
  ctx.textAlign = 'left';

  // 5. 深森林墨绿核心数据卡
  const cal = Math.round((result.estimatedCalories ?? 0) * portionMultiplier);
  const protein = Math.round(result.macros.protein * portionMultiplier);
  const carbs = Math.round(result.macros.carbs * portionMultiplier);
  const fat = Math.round(result.macros.fat * portionMultiplier);
  const burn = convertCaloriesToEquivalents(cal);

  const cardY = 576;
  const cardH = 212;
  const forestGrad = ctx.createLinearGradient(52, cardY, W - 52, cardY + cardH);
  forestGrad.addColorStop(0, '#163228');
  forestGrad.addColorStop(1, '#234A3C');
  ctx.fillStyle = forestGrad;
  drawRoundedRect(ctx, 52, cardY, W - 104, cardH, 28);
  ctx.fill();

  // 菜品名称 & 份量
  ctx.fillStyle = '#F9F6EE';
  ctx.font = `700 32px ${serifFont}`;
  const dishTitle =
    result.foodName.length > 16 ? result.foodName.slice(0, 16) + '…' : result.foodName;
  ctx.fillText(dishTitle, 84, cardY + 58);

  if (result.portionDescription) {
    ctx.fillStyle = '#AFCBBC';
    ctx.font = `500 17px ${sansFont}`;
    const portionText =
      portionMultiplier === 1
        ? result.portionDescription
        : `${result.portionDescription} ×${portionMultiplier}`;
    ctx.fillText(portionText.slice(0, 32), 84, cardY + 90);
  }

  // 右侧超大号热量数字
  ctx.textAlign = 'right';
  ctx.fillStyle = '#E9C37B';
  ctx.font = `700 62px ${serifFont}`;
  ctx.fillText(String(cal), W - 150, cardY + 78);
  ctx.fillStyle = '#B8D4C4';
  ctx.font = `700 22px ${sansFont}`;
  ctx.fillText('kcal', W - 84, cardY + 74);
  ctx.textAlign = 'left';

  // 扎心运动换算条
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  drawRoundedRect(ctx, 84, cardY + 114, W - 168, 44, 14);
  ctx.fill();

  ctx.fillStyle = '#FBE4B4';
  ctx.font = `700 18px ${sansFont}`;
  const burnText = isZh
    ? `≈ ${burn.riceBowls} 碗米饭   ·   需慢跑 ${burn.jogMinutes} 分钟   ·   或跳绳 ${burn.jumpRopeMinutes} 分钟`
    : `≈ ${burn.riceBowls} bowls rice  ·  ${burn.jogMinutes} min jog  ·  ${burn.jumpRopeMinutes} min jump rope`;
  ctx.fillText(burnText, 106, cardY + 142);

  // 底部三色宏量文字
  ctx.font = `600 17px ${sansFont}`;
  ctx.fillStyle = '#A8DFC1';
  ctx.fillText(isZh ? `蛋白质 ${protein}g` : `Protein ${protein}g`, 84, cardY + 190);
  ctx.fillStyle = '#F5B597';
  ctx.fillText(isZh ? `碳水 ${carbs}g` : `Carbs ${carbs}g`, 280, cardY + 190);
  ctx.fillStyle = '#F2D28B';
  ctx.fillText(isZh ? `脂肪 ${fat}g` : `Fat ${fat}g`, 460, cardY + 190);

  // 6. AI 人设锐评 + 补救建议暖白卡片
  const quoteY = 812;
  const quoteH = 264;
  ctx.fillStyle = '#FDFBF7';
  drawRoundedRect(ctx, 52, quoteY, W - 104, quoteH, 28);
  ctx.fill();
  ctx.strokeStyle = '#E8E1D3';
  ctx.lineWidth = 2;
  ctx.stroke();

  const personaNames: Record<AiPersona, { zh: string; en: string }> = {
    bestie: { zh: '毒舌闺蜜锐评', en: 'SASSY BESTIE ROAST' },
    coach: { zh: '严厉教练点名', en: 'STRICT COACH CALLOUT' },
    gentle: { zh: '温柔哄睡寄语', en: 'GENTLE BUDDY NOTE' },
  };
  const pName = personaNames[result.persona] ?? personaNames.bestie;

  // 人设徽章
  ctx.fillStyle = '#FBEAE2';
  drawRoundedRect(ctx, 84, quoteY + 26, 176, 32, 16);
  ctx.fill();
  ctx.fillStyle = '#C45125';
  ctx.font = `700 15px ${sansFont}`;
  ctx.fillText(isZh ? pName.zh : pName.en, 102, quoteY + 48);

  // 大号金句锐评
  ctx.fillStyle = '#17342A';
  ctx.font = `700 24px ${serifFont}`;
  drawWrappedText(
    ctx,
    `“${result.roastComment || result.evaluation}”`,
    84,
    quoteY + 96,
    W - 168,
    36,
    3,
  );

  // 补救建议小条
  ctx.fillStyle = '#E8F2EC';
  drawRoundedRect(ctx, 84, quoteY + 188, W - 168, 54, 16);
  ctx.fill();
  ctx.fillStyle = '#1F5E47';
  ctx.font = `700 17px ${sansFont}`;
  const rescuePrefix = isZh ? '补救神技：' : 'Quick Fix: ';
  drawWrappedText(
    ctx,
    rescuePrefix + (result.rescueTip || result.advice),
    104,
    quoteY + 221,
    W - 208,
    24,
    1,
  );

  // 7. 底部品牌水印栏
  ctx.fillStyle = '#17342A';
  ctx.font = `700 22px ${serifFont}`;
  ctx.fillText(
    isZh ? '拍一拍，测测是不是热量刺客' : 'Snap & Spot Calorie Assassins',
    52,
    H - 56,
  );
  ctx.fillStyle = '#8D897F';
  ctx.font = `600 15px ${sansFont}`;
  ctx.fillText('NutriPulse AI · Personal Calorie & Nutrition Lab', 52, H - 28);

  // 右下角精致品牌小徽标
  ctx.fillStyle = '#17342A';
  drawRoundedRect(ctx, W - 160, H - 82, 108, 48, 24);
  ctx.fill();
  ctx.fillStyle = '#E9C37B';
  ctx.textAlign = 'center';
  ctx.font = `700 15px ${sansFont}`;
  ctx.fillText('NUTRIPULSE', W - 106, H - 53);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png', 0.96);
};
