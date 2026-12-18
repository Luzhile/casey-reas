# CASEY REAS · 二十五年的代码绘画史

> 8 幕纯横向翻页 · 100% 实时算法生成 · 文字与算法物理耦合 · 完整传记式纪录片弧线  
> 献给 Processing 联合创始人、软件艺术先驱 Casey Reas 的交互式人物专论。

---

## 一、 快速预览与项目结构

### 如何观看
- **本地开发版**：通过本地静态服务器或浏览器打开 [`index.html`](./index.html)。
- **单文件分享版**：[`casey-reas-share.html`](./casey-reas-share.html) 为便携分享版本，方便直接发送给他人独立打开。
- **翻页与控制**：支持底部极简章节进度条、键盘左右方向键、滚轮及触摸滑动；支持开启可选的生成式低频音景，也可在实验抽屉（Lab Drawer）中调节随机种子（Seed）、速度、密度、暂停或切换纯净画布模式。

### 目录结构
```text
Reas/
├── index.html              # 8 幕人物叙事主入口
├── styles.css              # 杂志编辑式排版、暗房/宣纸/钴蓝视觉切换与极简 HUD
├── casey-reas-share.html   # 单文件分享版
├── DESIGN_OUTLINE.md       # 8 幕完整传记叙事与交互物理设计大纲
├── AGENT.md                # 原始馆藏链接 + 信息层级与版面克制深度反思报告
└── js/
    ├── app.js              # 8 幕翻页调度、分拍控制、Lab 参数抽屉、版画截取与自动巡展
    ├── engine-webgl.js     # WebGL 着色器引擎（序幕潜空间折射、第六幕 Slit-Scan 光刀等）
    ├── scenes-canvas.js    # 2D Canvas 实时算法引擎（磁力场、波浪织布、X-Ray 剖面、Process 智能体、粒子排版等）
    └── engine-audio.js     # Jan St. Werner 风格生成式低频音景合成器
```

---

## 二、 创作思路

### 1. 核心理念：文字就是算法材料，而非贴在背景上的 HTML
很多创意编程网页只是“背景放一个 Canvas 粒子动画，前景盖一张毛玻璃卡片写字”。本项目反其道而行，坚持**文字与算法物理耦合**：
- 序幕的 `CASEY REAS` 直接进入 WebGL Shader 做液态折射与指针聚焦；
- 第三幕 `{SOFTWARE} STRUCTURES` 被朱红 X-Ray 光刀从正中劈开，左半是宣纸墨线，右半露出机器线框与碰撞圆环；
- 第四幕 `PROCESS` 不是字体渲染，而是由 130 余个自治智能体沿着笔画轮廓撞击、缠绕生长出的真菌/神经丝网；
- 第五幕 `FORM × BEHAVIOR` 由 340 个实时粒子组成，切换「聚合 / 排斥 / 环绕」时整组大字当场爆裂重组；
- 第六幕 `COMPRESSED CINEMA` 用 Slit-Scan 光刀把字母本身拉成横跨时间的液态胶片彩带。

### 2. 完整的人物传记弧线
严格顺着时间与思想脉络讲述 Casey Reas 的 25 年：
1. **序幕｜他是谁**：`CASEY REAS`（1972—），用软件作画的人。
2. **第一幕｜思想源头（1968–1999）**：1 颗像素 `Point(x, y)` → MIT 媒体实验室师从 John Maeda → 与 Sol LeWitt 观念指令跨越时空共鸣。
3. **第二幕｜造一支新画笔（2001）**：Processing 深钴蓝暗室，与 Ben Fry 联合创立开源素描本语言。
4. **第三幕｜艺术破局（2004）**：惠特尼美术馆 `{Software} Structures` 宣言——真正的艺术品是驱动画面的四句规则。
5. **第四幕｜黄金十年（2004–2010）**：`Process` 系列，在永动软件演化与美术馆静态版画之间建立张力（支持「截取一帧版画」）。
6. **第五幕｜个人美学语法**：UCLA 讲台与《FORM+CODE》，沉淀为 `Form × Behavior = Element`。
7. **第六幕｜当代跃迁（2018—至今）**：`Compressed Cinema`，与 Jan St. Werner 合作引入神经网络，从“编写规则”跃入“训练机器做梦”。
8. **终幕｜活体档案**：460 粒子丝绸署名 + 原始馆藏链接 + 观众亲手截取的专属版画 PNG 导出 + 「重演完整历程」自动巡展。

---

## 三、 迭代过程

这个项目经历了一次非常关键的**“先做加法炫技，再彻底推翻重构做减法”**的演进（完整记录见 [`AGENT.md`](./AGENT.md)）：

1. **第一阶段（反面教材的诞生）**：最早的草稿虽然底层 Canvas 能跑，但陷入了严重的“角落装饰癖”和“仪表盘幻觉”——四角塞满 `// 01`、`60 FPS · 75 ENTITIES`，每页挂着带红点的 `.hint-pill`（“移动鼠标试试……”），标题上加 eyebrow、下加 subtitle 再塞 4 个 tag，还用大面积毛玻璃卡片把生成艺术切成碎片。
2. **第二阶段（确立设计宪法 Design Constitution）**：对照《纽约时报》《纽约客》与瑞士国际主义平面设计复盘后，立下四条铁律：
   - **零角落废话**：删光无功能编号、假英文装饰词、闪烁红点与 FPS 计数；
   - **三级信息上限**：单屏只留 L1 主视觉/大标题、L2 1–2 句核心论点、L3 必要交互；
   - **去掉保姆式提示**：交互必须自解释，指针划过有反馈就不需要文字教用户怎么用；
   - **把 70%+ 空间还给生成艺术**：主视口上部 72% 彻底交给动态文字装置，底部用极克制的电影字幕带承载叙事。
3. **第三阶段（双引擎耦合与传记完稿）**：完成 WebGL + 2D Canvas 双引擎分工（[`engine-webgl.js`](./js/engine-webgl.js) 与 [`scenes-canvas.js`](./js/scenes-canvas.js)），把最初偏技术演示的切片重塑为 8 幕连贯纪录片，并加上第四幕「截取版画 → 终幕导出 PNG」的跨幕闭环交互，最终输出 [`casey-reas-share.html`](./casey-reas-share.html)。

---

## 四、 获得的反思

1. **“伪技术感”是创意编程网页最大的陷阱**  
   堆砌等宽小字、状态点、FPS 计数器只会暴露设计师对留白的不自信（Horror Vacui）。真正高级的生成艺术展陈，靠的是**巨大的字号级差、慷慨的负空间、以及克制的编辑判断力**。
2. **交互体验的“跨幕记忆”能极大提升参与感**  
   观众在第四幕随手截取的一帧 `Process` 演化瞬间，会一直留存到终幕作为纪念版画导出 PNG。这种把观众动作变成最终纪念品的设计，比单纯炫耀粒子数量更有情感温度。
3. **双渲染引擎的职责分离很必要**  
   把像素级光学折射、色散和 Slit-Scan 交给 `engine-webgl.js`，把几何物理场、Verlet 节点、X-Ray 剖面文字和智能体群交给 `scenes-canvas.js`，两者各司其职，代码可维护性远高于全塞进一个大文件。

---

## 五、 原始馆藏与参考资料（备忘）

- `{Software} Structures` (Whitney Artport)：<https://whitney.org/exhibitions/software-structures>
- `{Software} Structures` 源码：<https://github.com/REAS/SoftwareStructures>
- `Process` 系列：<https://reas.com/process>
- `Compressed Cinema`：<https://reas.com/compressed-cinema>
- 数字艺术博物馆（DAM）个人档案：<https://dam.org/museum/artists_ui/artists/reas-casey/>
