// services/posterGenerator.ts
import QRCode from 'qrcode';
import { AiPersona, FoodImageAnalysisResult, TrafficLightLevel } from '../types';
import type { Language } from '../context/LanguageContext';
import { convertCaloriesToEquivalents } from './burnConverter';

export interface PosterInput {
  imageSrc: string;
  result: FoodImageAnalysisResult;
  persona: AiPersona;
  portionMultiplier: number;
  language: Language;
  shareUrl?: string;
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
 * 纯前端 Canvas 生成小红书风 3:4 超清竖版食物测评海报 (1080 x 1440)
 * 使用 qrcode 本地绘制二维码，彻底避免外部 URL 跨域污染 Canvas！
 */
export const generateReviewPoster = async ({
  imageSrc,
  result,
  persona,
  portionMultiplier,
  language,
  shareUrl,
}: PosterInput): Promise<string> => {
  const W = 1080;
  const H = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const isZh = language === 'zh';
  const serifFont = '"Georgia", "Songti SC", "STSong", "Microsoft YaHei", serif';
  const sansFont = '"PingFang SC", "Microsoft YaHei", -apple-system, sans-serif';

  // 1. 奶油杏杂志纸感画布
  ctx.fillStyle = '#FAF5EE';
  ctx.fillRect(0, 0, W, H);

  const topGlow = ctx.createRadialGradient(160, 100, 20, 160, 100, 500);
  topGlow.addColorStop(0, 'rgba(244, 178, 151, 0.28)');
  topGlow.addColorStop(1, 'rgba(250, 245, 238, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H);

  const rightGlow = ctx.createRadialGradient(980, 240, 20, 980, 240, 460);
  rightGlow.addColorStop(0, 'rgba(250, 214, 178, 0.30)');
  rightGlow.addColorStop(1, 'rgba(250, 245, 238, 0)');
  ctx.fillStyle = rightGlow;
  ctx.fillRect(0, 0, W, H);

  // 2. 顶部杂志眉标栏
  const dateStr = new Date().toLocaleDateString(isZh ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  ctx.fillStyle = '#2D231E';
  ctx.font = `700 30px ${serifFont}`;
  ctx.fillText('NutriPulse', 64, 78);

  ctx.fillStyle = '#8D897F';
  ctx.font = `700 17px ${sansFont}`;
  ctx.fillText(
    isZh ? 'FOOD ASSASSIN LAB · 食物热量测评卡' : 'FOOD ASSASSIN LAB · NUTRITION CARD',
    246,
    76,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#7A776E';
  ctx.font = `600 19px ${sansFont}`;
  ctx.fillText(dateStr, W - 64, 76);
  ctx.textAlign = 'left';

  ctx.strokeStyle = '#E2DACA';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 104);
  ctx.lineTo(W - 64, 104);
  ctx.stroke();

  // 3. 大圆角食物实拍图 (object-cover 居中裁切)
  const imgX = 64;
  const imgY = 132;
  const imgW = W - 128;
  const imgH = 528;

  ctx.save();
  drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 38);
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
  const vignette = ctx.createLinearGradient(0, imgY + imgH - 140, 0, imgY + imgH);
  vignette.addColorStop(0, 'rgba(45, 35, 30, 0)');
  vignette.addColorStop(1, 'rgba(45, 35, 30, 0.45)');
  ctx.fillStyle = vignette;
  ctx.fillRect(imgX, imgY + imgH - 140, imgW, 140);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 38);
  ctx.stroke();

  // 4. 右上角倾斜复古红绿灯印章
  const stampMeta: Record<
    TrafficLightLevel,
    { color: string; bg: string; labelZh: string; labelEn: string }
  > = {
    red: { color: '#C83E2E', bg: 'rgba(253, 245, 243, 0.95)', labelZh: '热量刺客！', labelEn: 'ASSASSIN!' },
    yellow: { color: '#B87616', bg: 'rgba(253, 249, 240, 0.95)', labelZh: '浅尝辄止', labelEn: 'WATCH OUT' },
    green: { color: '#1F6B4E', bg: 'rgba(242, 250, 245, 0.95)', labelZh: '放心炫！', labelEn: 'GUILT-FREE' },
  };
  const stamp = stampMeta[result.trafficLight] ?? stampMeta.yellow;

  ctx.save();
  ctx.translate(W - 176, imgY + 110);
  ctx.rotate((-13 * Math.PI) / 180);
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0, Math.PI * 2);
  ctx.fillStyle = stamp.bg;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = stamp.color;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = stamp.color;
  ctx.textAlign = 'center';
  ctx.font = `800 26px ${sansFont}`;
  ctx.fillText(isZh ? stamp.labelZh : stamp.labelEn, 0, 10);
  ctx.font = `700 15px ${sansFont}`;
  ctx.fillText(result.healthScore ? `${result.healthScore}/10 SCORE` : 'AI RATED', 0, 36);
  ctx.restore();
  ctx.textAlign = 'left';

  // 5. 暖焦糖可可核心数据卡
  const cal = Math.round((result.estimatedCalories ?? 0) * portionMultiplier);
  const protein = Math.round(result.macros.protein * portionMultiplier);
  const carbs = Math.round(result.macros.carbs * portionMultiplier);
  const fat = Math.round(result.macros.fat * portionMultiplier);
  const burn = convertCaloriesToEquivalents(cal);

  const cardY = 690;
  const cardH = 250;
  const forestGrad = ctx.createLinearGradient(64, cardY, W - 64, cardY + cardH);
  forestGrad.addColorStop(0, '#3D2B24');
  forestGrad.addColorStop(1, '#684537');
  ctx.fillStyle = forestGrad;
  drawRoundedRect(ctx, 64, cardY, W - 128, cardH, 34);
  ctx.fill();

  ctx.fillStyle = '#FFFDF9';
  ctx.font = `700 38px ${serifFont}`;
  const dishTitle =
    result.foodName.length > 16 ? result.foodName.slice(0, 16) + '…' : result.foodName;
  ctx.fillText(dishTitle, 102, cardY + 68);

  if (result.portionDescription) {
    ctx.fillStyle = '#EAD2C3';
    ctx.font = `500 20px ${sansFont}`;
    const portionText =
      portionMultiplier === 1
        ? result.portionDescription
        : `${result.portionDescription} ×${portionMultiplier}`;
    ctx.fillText(portionText.slice(0, 34), 102, cardY + 106);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFD1A8';
  ctx.font = `700 74px ${serifFont}`;
  ctx.fillText(String(cal), W - 180, cardY + 92);
  ctx.fillStyle = '#F2D5C4';
  ctx.font = `700 26px ${sansFont}`;
  ctx.fillText('kcal', W - 102, cardY + 88);
  ctx.textAlign = 'left';

  // 扎心运动换算条
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  drawRoundedRect(ctx, 102, cardY + 134, W - 204, 52, 16);
  ctx.fill();

  ctx.fillStyle = '#FBE4B4';
  ctx.font = `700 21px ${sansFont}`;
  const burnText = isZh
    ? `≈ ${burn.riceBowls} 碗米饭   ·   需慢跑 ${burn.jogMinutes} 分钟   ·   或跳绳 ${burn.jumpRopeMinutes} 分钟`
    : `≈ ${burn.riceBowls} bowls rice  ·  ${burn.jogMinutes} min jog  ·  ${burn.jumpRopeMinutes} min jump rope`;
  ctx.fillText(burnText, 128, cardY + 168);

  // 三色宏量文字
  ctx.font = `600 21px ${sansFont}`;
  ctx.fillStyle = '#A8DFC1';
  ctx.fillText(isZh ? `蛋白质 ${protein}g` : `Protein ${protein}g`, 102, cardY + 224);
  ctx.fillStyle = '#F5B597';
  ctx.fillText(isZh ? `碳水 ${carbs}g` : `Carbs ${carbs}g`, 340, cardY + 224);
  ctx.fillStyle = '#F2D28B';
  ctx.fillText(isZh ? `脂肪 ${fat}g` : `Fat ${fat}g`, 560, cardY + 224);

  // 6. AI 人设锐评 + 补救建议暖白卡片
  const quoteY = 968;
  const quoteH = 292;
  ctx.fillStyle = '#FDFBF7';
  drawRoundedRect(ctx, 64, quoteY, W - 128, quoteH, 34);
  ctx.fill();
  ctx.strokeStyle = '#E8E1D3';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const personaNames: Record<AiPersona, { zh: string; en: string }> = {
    bestie: { zh: '💅 毒舌闺蜜锐评', en: '💅 SASSY BESTIE ROAST' },
    coach: { zh: '🏋️ 严厉教练点名', en: '🏋️ STRICT COACH CALLOUT' },
    gentle: { zh: '🌙 温柔哄睡寄语', en: '🌙 GENTLE BUDDY NOTE' },
  };
  const pName = personaNames[persona] ?? personaNames.bestie;

  ctx.fillStyle = '#FBEAE2';
  drawRoundedRect(ctx, 102, quoteY + 30, 240, 38, 19);
  ctx.fill();
  ctx.fillStyle = '#C45125';
  ctx.font = `700 18px ${sansFont}`;
  ctx.fillText(isZh ? pName.zh : pName.en, 122, quoteY + 56);

  const activeComment =
    result.personaComments?.[persona] || result.roastComment || result.evaluation;
  ctx.fillStyle = '#2D231E';
  ctx.font = `700 28px ${serifFont}`;
  drawWrappedText(
    ctx,
    `“${activeComment}”`,
    102,
    quoteY + 114,
    W - 204,
    42,
    3,
  );

  // 补救建议条
  ctx.fillStyle = '#FDF0EA';
  drawRoundedRect(ctx, 102, quoteY + 214, W - 204, 56, 18);
  ctx.fill();
  ctx.fillStyle = '#C45125';
  ctx.font = `700 20px ${sansFont}`;
  const rescuePrefix = isZh ? '补救神技：' : 'Quick Fix: ';
  drawWrappedText(
    ctx,
    rescuePrefix + (result.rescueTip || result.advice),
    124,
    quoteY + 250,
    W - 248,
    26,
    1,
  );

  // 7. 底部品牌水印 + 纯本地自绘二维码（零跨域污染）
  const footerY = 1290;
  ctx.fillStyle = '#2D231E';
  ctx.font = `700 28px ${serifFont}`;
  ctx.fillText(
    isZh ? '拍一拍，测测是不是热量刺客' : 'Snap & Spot Calorie Assassins',
    64,
    footerY + 46,
  );
  ctx.fillStyle = '#8D897F';
  ctx.font = `600 18px ${sansFont}`;
  ctx.fillText(
    isZh ? '扫码测测你手里这顿 · NutriPulse AI 热量手账' : 'Scan to test your meal · NutriPulse AI Lab',
    64,
    footerY + 82,
  );

  // 本地离屏 Canvas 生成真实二维码并贴入右下角
  const qrTargetUrl =
    shareUrl ||
    (typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://github.com/samuellamf1988-cloud/calorie---nutrition-helper--1-');
  try {
    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, qrTargetUrl, {
      width: 112,
      margin: 1,
      color: {
        dark: '#2D231E',
        light: '#FFFDF9',
      },
    });
    ctx.fillStyle = '#FFFDF9';
    drawRoundedRect(ctx, W - 186, footerY - 6, 122, 122, 18);
    ctx.fill();
    ctx.strokeStyle = '#EFE5D8';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.drawImage(qrCanvas, W - 181, footerY - 1, 112, 112);
  } catch {
    // 极端兜底：纯文字徽章
    ctx.fillStyle = '#E06D44';
    drawRoundedRect(ctx, W - 196, footerY + 20, 132, 56, 28);
    ctx.fill();
    ctx.fillStyle = '#FFFDF9';
    ctx.textAlign = 'center';
    ctx.font = `700 18px ${sansFont}`;
    ctx.fillText('NUTRIPULSE', W - 130, footerY + 55);
    ctx.textAlign = 'left';
  }

  return canvas.toDataURL('image/png', 0.96);
};
