# NutriPulse · 热量刺客探测器与个人营养手账 (v2.0)

> **在线预览（GitHub Pages）**：[https://samuellamf1988-cloud.github.io/calorie---nutrition-helper--1-/](https://samuellamf1988-cloud.github.io/calorie---nutrition-helper--1-/)

一款以 **Apple 极简纯白液态玻璃（Liquid Glass）** 与 **430px Mobile-First 手机 App 竖屏体验** 打造的个人热量、宏量营养素与 AI 拍餐趣味助手。基于 **Vite + React 19 + TypeScript + Tailwind CSS v4 + Google Gemini API** 构建，支持免 API Key 离线体验与纯前端静态部署。

> **免责声明**：本应用中的 BMR/TDEE 公式计算及 AI 拍照识别热量均为生活化估算参考，受食材分量、烹饪用油与个体代谢差异影响，不构成任何医疗或临床营养建议。

---

## 设计与交互亮点

- **Apple 极简纯白液态玻璃 UI & 430px 手机竖屏壳**
  - 纯白画布搭配 `#F7F8FA` 手机屏内浅灰底色与纯白微边框玻璃卡片，活力焦糖橘（`#E06D44`）点亮关键动作；桌面浏览器居中呈现手机竖屏画布，真机访问自动全屏适配。
- **3D 光学液镜表盘 & Catmull-Rom 焦散曲线**
  - **今日看板**：采用带刻度与发光渐变弧的 3D 光学液镜圆环展示热量进度；近 7 天热量趋势使用平滑 **Catmull-Rom 样条焦散曲线**，支持发光节点点选与悬浮数据气泡。
- **全套物理微交互系统**（[components/MotionPrimitives.tsx](components/MotionPrimitives.tsx)）
  - **底部悬浮 Tab Bar 双层指针水波纹**：点击瞬间以真实指尖物理坐标为中心散开高光波圈，波纹留在落点而不随流体滑块移动；
  - **流体滑落导航指示器**：切 Tab 或模式时高亮胶囊呈水滴状弹性滑落；
  - **卡片追光 & 错落浮现**：指针划过卡片时边缘随指尖亮起焦糖暖光，页面滚动时标题与卡片呈阶梯错落浮现；
  - **跟手旋转 & 堆叠抽卡**：上传图或体验卡支持左右拖拽倾斜旋转与滑走切卡；
  - **3D 卡片翻面**：结果卡正反翻面切换「热量与运动换算 / 三大营养素供能占比拆解」，`backface-visibility: hidden` 零穿帮；
  - **细节手感**：按压过冲回弹、缓停数字滚动（`easeOutQuart`）、液态份量滑块三线联动、粒子爆散 + SVG 一笔画勾选、等高骨架屏、弹性拉扯开关、汉堡变叉与带微停顿关键帧的底部抽屉。

---

## 核心功能

1. **免建档游客直达「拍餐测刺客」**
   - 首屏默认游客模式（`1800 kcal` 参考预算）直接开拍，随后新建档案时自动继承游客期间的餐食记录。
   - 内置 **3 款堆叠体验卡（黑糖芝士波波奶茶 / 牛油果鸡胸轻食碗 / 脆皮炸鸡配冰可乐）**，无 API Key 也能体验红绿灯定级、扎心运动换算（米饭碗数/慢跑/跳绳）及 **毒舌闺蜜 / 严厉教练 / 温柔哄睡** 三种人设锐评秒切。
2. **小红书风 `1080×1440` 高清测评海报**
   - 纯前端 Canvas 绘制食物图、红绿灯复古印章、热量与运动换算、人设金句及 **`qrcode` 本地自绘二维码**（零跨域污染），通过 Portal 全视口弹窗支持桌面下载与手机长按保存。
3. **手动记账 / 快捷食物预设 / AI 专属营养顾问**
   - 内置中英文双语界面切换（含内置菜名双语随动）、常见餐食与奶茶外卖预设一键记账、`Ctrl+V` 粘贴截图识别，以及带今日摄入上下文的 AI 营养建议与历史记录。
4. **可扩展的 AI 客户端抽象层**（[services/aiClient.ts](services/aiClient.ts)）
   - 默认直连 Gemini（Key 仅存浏览器 `localStorage`），预留 `VITE_AI_PROXY_URL` 后端代理模式与每日免费额度占位，方便后续一键切换至 Cloudflare Worker / 云函数托管。

---

## 本地开发与构建

```bash
# 1. 安装依赖
npm install

# 2. (可选) 复制环境变量模板并填入你的 Gemini API Key
# 也可以跳过此步，直接使用内置堆叠体验卡与离线记账，或在页面右上角填入 Key
cp .env.example .env.local

# 3. 启动本地开发服务器
npm run dev

# 4. 运行单元测试 (Vitest)
npm test

# 5. 类型检查与生产构建
npm run build

# 6. 本地预览生产包
npm run preview
```

---

## 静态部署

本项目已配置相对路径打包（`base: './'`），运行 `npm run build` 后即可直接将 `dist/` 目录部署至 **Cloudflare Pages、Vercel、Netlify 或 GitHub Pages**。
