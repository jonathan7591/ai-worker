# 样式重构 · Foundation（Phase 0 + 1）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在现有 `packages/ui` 上建成「Indigo 设计 token 单一真源 → antd 主题 + CSS 变量」的设计系统地基，含 ThemeProvider、品牌 primitives、stylelint 防腐化卡口与四宽度视觉回归脚本，并接入 `apps/web`，使全站底色切到新品牌体系且应用可正常启动。

**Architecture:** 路线 A。`packages/ui/src/tokens/`（纯 TS，框架无关，可 build 到 dist 供 miniapp 用）定义 Indigo 原始层 + 语义层，并由同一份 token 派生 ① `buildAntdTheme()` antd `ThemeConfig`、② `buildCssVars()` CSS 变量字符串（生成 `tokens.css`）。`packages/ui/src/react/`（TSX + CSS Modules，经 Next `transpilePackages` 源码编译，子路径 `@ai-worker-market/ui/react` 暴露）提供 `ThemeProvider` 与 primitives。`apps/web` 顶层 layout 包 `ThemeProvider` 并引 `tokens.css` 一次。

**Tech Stack:** TypeScript、Ant Design 5、React 19、Next 16（Turbopack，已配 transpilePackages）、CSS Modules、lucide-react、`@ai-worker-market/shared`（状态/类目语义）、测试用 `node:test` + `tsx`（贴合现有「tsx 跑断言」习惯）、stylelint、Playwright（视觉回归）。Node v20。

**关于本计划的范围：** 本计划只覆盖 spec 的 **Phase 0（设计语言定调 + 包骨架）+ Phase 1（地基）**。Phase 2–5 的逐页迁移依赖本计划产出的真实 primitive API，将在地基落地后另行成文（每 Phase 一份计划），避免现在写成占位符。

参考 spec：`docs/superpowers/specs/2026-05-30-style-refactor-design.md`

---

## 文件结构（本计划创建/修改）

```
packages/ui/
├── package.json                         # 修改：加 react/antd peerDeps、tsx/test、子路径 exports、scripts
├── tsconfig.json                        # 修改：dist 只编译 tokens（react 留源码给 Next 转译）
├── src/
│   ├── index.ts                         # 修改：保留旧导出 + re-export 新 tokens
│   ├── tokens.ts                        # 保留（旧导出，向后兼容 miniapp）
│   ├── tokens/
│   │   ├── primitives.ts                # 创建：Indigo 原始层（palette/neutral/functional/category/gradient）
│   │   ├── semantic.ts                  # 创建：语义层 token
│   │   ├── breakpoints.ts               # 创建：断点 + 容器宽度（TS 单一真源）
│   │   ├── index.ts                     # 创建：汇出 tokens 对象
│   │   ├── antd-theme.ts                # 创建：buildAntdTheme(): ThemeConfig
│   │   ├── css-vars.ts                  # 创建：buildCssVars(): string
│   │   ├── tokens.test.ts               # 创建：token 不变量
│   │   ├── antd-theme.test.ts           # 创建：主题映射断言
│   │   ├── css-vars.test.ts             # 创建：CSS 变量输出断言
│   │   └── consistency.test.ts          # 创建：单一真源一致性
│   └── react/
│       ├── index.ts                     # 创建：导出 ThemeProvider + primitives
│       ├── tokens.css                   # 生成物（由 generate-tokens-css 写入）
│       ├── ThemeProvider.tsx            # 创建
│       └── primitives/
│           ├── StatusTag.tsx + .module.css
│           ├── PriceText.tsx + .module.css
│           ├── AgentAvatar.tsx + .module.css
│           ├── AIChip.tsx + .module.css
│           ├── BrandButton.tsx
│           ├── Surface.tsx + .module.css
│           └── PageContainer.tsx + .module.css
├── scripts/
│   └── generate-tokens-css.ts           # 创建：把 buildCssVars() 写入 src/react/tokens.css
├── .stylelintrc.json                    # 创建：禁裸 hex / 全局选择器
└── ...
apps/web/
├── src/app/layout.tsx                   # 修改：包 ThemeProvider
└── package.json                         # 修改：加 stylelint 脚本（可选，见 Task 11）
scripts/
└── visual-check.ts                      # 创建（仓库根）：四宽度截图 + 横向溢出检测
docs/superpowers/baselines/
└── css-line-baseline.md                 # 创建：重构前 CSS 行数基线
```

---

## Task 1: 准备 `packages/ui` 承载 React + antd + 测试

**Files:**
- Modify: `packages/ui/package.json`
- Modify: `packages/ui/tsconfig.json`

- [ ] **Step 1: 改 `packages/ui/package.json` 加依赖、exports 子路径与脚本**

```json
{
  "name": "@ai-worker-market/ui",
  "version": "0.2.0",
  "private": true,
  "description": "AI 数字员工任务市场共享 UI 规范",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js"
    },
    "./react": {
      "types": "./src/react/index.ts",
      "default": "./src/react/index.ts"
    },
    "./react/tokens.css": "./src/react/tokens.css",
    "./*": {
      "types": "./dist/*.d.ts",
      "default": "./dist/*.js"
    }
  },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "gen:css": "tsx scripts/generate-tokens-css.ts",
    "test": "node --import tsx --test src/tokens/tokens.test.ts src/tokens/antd-theme.test.ts src/tokens/css-vars.test.ts src/tokens/consistency.test.ts",
    "lint:style": "stylelint \"src/**/*.css\""
  },
  "peerDependencies": {
    "antd": "^5.29.3",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "antd": "^5.29.3",
    "react": "^19.2.6",
    "react-dom": "^19.2.6",
    "@types/react": "^19.2.15",
    "tsx": "^4.21.0",
    "stylelint": "^16.10.0",
    "stylelint-config-standard": "^36.0.0"
  }
}
```

> 注意：`"./react"` 指向 **源码** `./src/react/index.ts`，由 `apps/web` 的 Next `transpilePackages`（已含 `@ai-worker-market/ui`）编译 TSX + CSS Modules。`"."` 仍指 `dist`（纯 token，供 miniapp）。

- [ ] **Step 2: 改 `packages/ui/tsconfig.json`，dist 只编译 tokens，react 留源码**

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "composite": true,
    "declaration": true,
    "emitDeclarationOnly": false,
    "noEmit": false,
    "rootDir": "src",
    "outDir": "dist",
    "jsx": "react-jsx"
  },
  "include": ["src/index.ts", "src/tokens.ts", "src/tokens/**/*.ts"],
  "exclude": ["src/react/**", "src/**/*.test.ts", "scripts/**"]
}
```

- [ ] **Step 3: 安装依赖**

Run: `pnpm install`
Expected: 安装完成，`packages/ui` 出现 `node_modules`，无报错。

- [ ] **Step 4: 验证 tsx 可用**

Run: `pnpm --filter @ai-worker-market/ui exec tsx --version`
Expected: 打印 tsx 版本号。

- [ ] **Step 5: Commit**

```bash
git add packages/ui/package.json packages/ui/tsconfig.json pnpm-lock.yaml
git commit -m "chore(ui): prepare ui package for react + antd theme + tests"
```

---

## Task 2: Indigo 原始层 token（primitives）

**Files:**
- Create: `packages/ui/src/tokens/primitives.ts`

- [ ] **Step 1: 创建 `packages/ui/src/tokens/primitives.ts`**

```ts
// 原始层：色阶/中性/功能/类目/渐变。页面禁止直接引用，只供语义层。
export const palette = {
  indigo: {
    50: "#EEF0FF", 100: "#E0E3FF", 200: "#C7CCFE", 300: "#A5ACFB", 400: "#8B8FF7",
    500: "#6366F1", 600: "#4F46E5", 700: "#4338CA", 800: "#3730A3", 900: "#312E81"
  },
  neutral: {
    0: "#FFFFFF", 50: "#F7F7F9", 100: "#F1F1F4", 200: "#E7E7EC", 300: "#D5D6DD",
    400: "#A8AAB5", 500: "#7C7E8A", 600: "#5B5D69", 700: "#43444E", 800: "#2A2B33", 900: "#17181D"
  },
  functional: {
    success: "#099250", successSoft: "#E7F6EE",
    warning: "#B54708", warningSoft: "#FFF4E5",
    danger: "#E5484D", dangerSoft: "#FDECEC"
  },
  // 受控类目调色板（与 Indigo 谐调），供 --cat-* 使用
  category: {
    ecommerce: { base: "#2E90FA", soft: "#E7F2FF" },
    content: { base: "#7A5AF8", soft: "#EFEBFF" },
    business: { base: "#0CA5B7", soft: "#E1F6F8" },
    extraGreen: { base: "#16B364", soft: "#E6F7EF" },
    extraOrange: { base: "#FB6514", soft: "#FFF0E6" },
    extraRed: { base: "#F04438", soft: "#FEE9E7" }
  },
  gradientFrom: "#6366F1",
  gradientTo: "#8B5CF6"
} as const;
```

- [ ] **Step 2: Commit**

```bash
git add packages/ui/src/tokens/primitives.ts
git commit -m "feat(ui): add Indigo primitive color palette"
```

---

## Task 3: 断点 + 容器宽度（TS 单一真源）

**Files:**
- Create: `packages/ui/src/tokens/breakpoints.ts`

- [ ] **Step 1: 创建 `packages/ui/src/tokens/breakpoints.ts`**

```ts
// 断点是唯一不能做成 CSS 变量在 @media 里用的 token（CSS 限制）。
// 因此集中在 TS 作单一真源：JS 响应式直接用；CSS Modules 的 @media 用同样的字面值并注释来源。
export const breakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  "2xl": 1536
} as const;

export const containers = {
  content: 1200,
  wide: 1360
} as const;

export type BreakpointKey = keyof typeof breakpoints;

/** 生成 min-width 媒体查询字符串，供 JS-in-CSS 或 matchMedia 使用 */
export function up(key: BreakpointKey): string {
  return `(min-width: ${breakpoints[key]}px)`;
}
```

- [ ] **Step 2: Commit**

```bash
git add packages/ui/src/tokens/breakpoints.ts
git commit -m "feat(ui): add breakpoint and container tokens"
```

---

## Task 4: 语义层 token + 汇总 tokens 对象

**Files:**
- Create: `packages/ui/src/tokens/semantic.ts`
- Create: `packages/ui/src/tokens/index.ts`

- [ ] **Step 1: 创建 `packages/ui/src/tokens/semantic.ts`**

```ts
import { palette } from "./primitives";

// 语义层：页面/组件只允许引用这一层（及其派生的 CSS 变量）。
export const semantic = {
  // 品牌
  colorPrimary: palette.indigo[600],        // #4F46E5 常规实色主色
  colorPrimaryHover: palette.indigo[700],
  colorPrimaryActive: palette.indigo[800],
  colorPrimarySoft: palette.indigo[50],
  brandGradient: `linear-gradient(135deg, ${palette.gradientFrom}, ${palette.gradientTo})`,

  // 背景/文本/边框
  bgPage: palette.neutral[50],
  bgSurface: palette.neutral[0],
  bgSubtle: palette.neutral[100],
  textPrimary: palette.neutral[900],
  textSecondary: palette.neutral[600],
  textMuted: palette.neutral[500],
  border: palette.neutral[200],
  borderStrong: palette.neutral[300],

  // 功能色（与品牌色解耦）
  colorSuccess: palette.functional.success,
  colorSuccessSoft: palette.functional.successSoft,
  colorWarning: palette.functional.warning,
  colorWarningSoft: palette.functional.warningSoft,
  colorDanger: palette.functional.danger,
  colorDangerSoft: palette.functional.dangerSoft,
  // processing 复用主色浅阶
  colorProcessing: palette.indigo[600],
  colorProcessingSoft: palette.indigo[50],

  // 圆角
  radiusSm: 8,
  radiusMd: 12,
  radiusLg: 16,
  radiusPill: 999,

  // 阴影
  shadow1: "0 1px 2px rgba(23,24,29,0.06)",
  shadow2: "0 8px 24px rgba(23,24,29,0.08)",
  shadow3: "0 18px 50px rgba(23,24,29,0.12)",

  // 间距 scale（px）
  space1: 4, space2: 8, space3: 12, space4: 16, space5: 24, space6: 32, space7: 48, space8: 64,

  // 字体
  fontDisplay: `"PingFang SC", "Noto Sans SC", -apple-system, BlinkMacSystemFont, sans-serif`,
  fontBody: `"PingFang SC", "Noto Sans SC", -apple-system, BlinkMacSystemFont, sans-serif`
} as const;

export type SemanticTokens = typeof semantic;
```

> 字体先用系统/思源黑体安全栈；Phase 0 设计样张敲定 display 字体后只改这两行即可全站生效。

- [ ] **Step 2: 创建 `packages/ui/src/tokens/index.ts`**

```ts
import { palette } from "./primitives";
import { semantic } from "./semantic";
import { breakpoints, containers } from "./breakpoints";

export * from "./primitives";
export * from "./semantic";
export * from "./breakpoints";

export const tokens = { palette, semantic, breakpoints, containers } as const;
export type Tokens = typeof tokens;
```

- [ ] **Step 3: 写不变量测试 `packages/ui/src/tokens/tokens.test.ts`**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { semantic, palette } from "./index";

test("主色为 Indigo 600，不是旧蓝", () => {
  assert.equal(semantic.colorPrimary, "#4F46E5");
  assert.notEqual(semantic.colorPrimary.toLowerCase(), "#1b66ff");
});

test("功能色与品牌色解耦（danger 不等于 primary）", () => {
  assert.notEqual(semantic.colorDanger, semantic.colorPrimary);
});

test("品牌渐变由两个色阶组成", () => {
  assert.match(semantic.brandGradient, /linear-gradient\(135deg, #6366F1, #8B5CF6\)/);
});

test("所有原始色为合法 6 位 hex", () => {
  const hexes = [
    ...Object.values(palette.indigo),
    ...Object.values(palette.neutral),
    palette.functional.success, palette.functional.danger, palette.functional.warning
  ];
  for (const h of hexes) assert.match(h, /^#[0-9A-Fa-f]{6}$/);
});
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `pnpm --filter @ai-worker-market/ui exec node --import tsx --test src/tokens/tokens.test.ts`
Expected: `# pass 4`，`# fail 0`。

- [ ] **Step 5: Commit**

```bash
git add packages/ui/src/tokens/semantic.ts packages/ui/src/tokens/index.ts packages/ui/src/tokens/tokens.test.ts
git commit -m "feat(ui): add semantic token layer with invariant tests"
```

---

## Task 5: `buildAntdTheme()` — 由 token 生成 antd 主题

**Files:**
- Create: `packages/ui/src/tokens/antd-theme.ts`
- Create: `packages/ui/src/tokens/antd-theme.test.ts`

- [ ] **Step 1: 创建 `packages/ui/src/tokens/antd-theme.ts`**

```ts
import type { ThemeConfig } from "antd";
import { semantic } from "./semantic";

export function buildAntdTheme(): ThemeConfig {
  return {
    token: {
      colorPrimary: semantic.colorPrimary,
      colorSuccess: semantic.colorSuccess,
      colorWarning: semantic.colorWarning,
      colorError: semantic.colorDanger,
      colorInfo: semantic.colorPrimary,
      colorTextBase: semantic.textPrimary,
      colorBgLayout: semantic.bgPage,
      colorBgContainer: semantic.bgSurface,
      colorBorder: semantic.border,
      borderRadius: semantic.radiusMd,
      fontFamily: semantic.fontBody,
      controlHeight: 40
    },
    components: {
      Button: { borderRadius: semantic.radiusSm, controlHeight: 40, fontWeight: 600 },
      Card: { borderRadiusLG: semantic.radiusLg }
    }
  };
}
```

- [ ] **Step 2: 写测试 `packages/ui/src/tokens/antd-theme.test.ts`**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAntdTheme } from "./antd-theme";
import { semantic } from "./semantic";

test("antd colorPrimary 来自语义 token", () => {
  assert.equal(buildAntdTheme().token?.colorPrimary, semantic.colorPrimary);
});

test("antd colorError 映射 danger，不被品牌色污染", () => {
  const t = buildAntdTheme();
  assert.equal(t.token?.colorError, semantic.colorDanger);
  assert.notEqual(t.token?.colorError, t.token?.colorPrimary);
});

test("borderRadius 来自语义 token", () => {
  assert.equal(buildAntdTheme().token?.borderRadius, semantic.radiusMd);
});
```

- [ ] **Step 3: 运行测试，确认通过**

Run: `pnpm --filter @ai-worker-market/ui exec node --import tsx --test src/tokens/antd-theme.test.ts`
Expected: `# pass 3`，`# fail 0`。

- [ ] **Step 4: Commit**

```bash
git add packages/ui/src/tokens/antd-theme.ts packages/ui/src/tokens/antd-theme.test.ts
git commit -m "feat(ui): generate antd theme from tokens"
```

---

## Task 6: `buildCssVars()` — 由 token 生成 CSS 变量

**Files:**
- Create: `packages/ui/src/tokens/css-vars.ts`
- Create: `packages/ui/src/tokens/css-vars.test.ts`

- [ ] **Step 1: 创建 `packages/ui/src/tokens/css-vars.ts`**

```ts
import { semantic } from "./semantic";
import { palette } from "./primitives";

/** 生成 :root{...} CSS 变量字符串。页面/组件只消费这些变量。 */
export function buildCssVars(): string {
  const px = (n: number) => `${n}px`;
  const vars: Record<string, string> = {
    "--color-primary": semantic.colorPrimary,
    "--color-primary-hover": semantic.colorPrimaryHover,
    "--color-primary-active": semantic.colorPrimaryActive,
    "--color-primary-soft": semantic.colorPrimarySoft,
    "--brand-gradient": semantic.brandGradient,

    "--bg-page": semantic.bgPage,
    "--bg-surface": semantic.bgSurface,
    "--bg-subtle": semantic.bgSubtle,
    "--text-primary": semantic.textPrimary,
    "--text-secondary": semantic.textSecondary,
    "--text-muted": semantic.textMuted,
    "--border": semantic.border,
    "--border-strong": semantic.borderStrong,

    "--color-success": semantic.colorSuccess,
    "--color-success-soft": semantic.colorSuccessSoft,
    "--color-warning": semantic.colorWarning,
    "--color-warning-soft": semantic.colorWarningSoft,
    "--color-danger": semantic.colorDanger,
    "--color-danger-soft": semantic.colorDangerSoft,
    "--color-processing": semantic.colorProcessing,
    "--color-processing-soft": semantic.colorProcessingSoft,

    "--radius-sm": px(semantic.radiusSm),
    "--radius-md": px(semantic.radiusMd),
    "--radius-lg": px(semantic.radiusLg),
    "--radius-pill": px(semantic.radiusPill),

    "--shadow-1": semantic.shadow1,
    "--shadow-2": semantic.shadow2,
    "--shadow-3": semantic.shadow3,

    "--space-1": px(semantic.space1), "--space-2": px(semantic.space2),
    "--space-3": px(semantic.space3), "--space-4": px(semantic.space4),
    "--space-5": px(semantic.space5), "--space-6": px(semantic.space6),
    "--space-7": px(semantic.space7), "--space-8": px(semantic.space8),

    "--font-display": semantic.fontDisplay,
    "--font-body": semantic.fontBody,

    "--container-content": px(1200),
    "--container-wide": px(1360)
  };
  // 类目调色板
  for (const [key, val] of Object.entries(palette.category)) {
    vars[`--cat-${key}`] = val.base;
    vars[`--cat-${key}-soft`] = val.soft;
  }
  const body = Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`).join("\n");
  return `:root {\n${body}\n}\n`;
}
```

- [ ] **Step 2: 写测试 `packages/ui/src/tokens/css-vars.test.ts`**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCssVars } from "./css-vars";
import { semantic } from "./semantic";

test("输出包含 :root 与主色变量", () => {
  const css = buildCssVars();
  assert.match(css, /^:root \{/);
  assert.match(css, new RegExp(`--color-primary: ${semantic.colorPrimary};`));
});

test("圆角带 px 单位", () => {
  assert.match(buildCssVars(), /--radius-md: 12px;/);
});

test("含类目调色板变量", () => {
  const css = buildCssVars();
  assert.match(css, /--cat-ecommerce: #2E90FA;/);
  assert.match(css, /--cat-ecommerce-soft: #E7F2FF;/);
});

test("无裸 1b66ff 旧蓝残留", () => {
  assert.doesNotMatch(buildCssVars().toLowerCase(), /#1b66ff/);
});
```

- [ ] **Step 3: 运行测试，确认通过**

Run: `pnpm --filter @ai-worker-market/ui exec node --import tsx --test src/tokens/css-vars.test.ts`
Expected: `# pass 4`，`# fail 0`。

- [ ] **Step 4: Commit**

```bash
git add packages/ui/src/tokens/css-vars.ts packages/ui/src/tokens/css-vars.test.ts
git commit -m "feat(ui): generate CSS variables from tokens"
```

---

## Task 7: 单一真源一致性测试

**Files:**
- Create: `packages/ui/src/tokens/consistency.test.ts`

- [ ] **Step 1: 创建 `packages/ui/src/tokens/consistency.test.ts`**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAntdTheme } from "./antd-theme";
import { buildCssVars } from "./css-vars";
import { semantic } from "./semantic";

test("antd 主题、CSS 变量、语义 token 三者主色一致", () => {
  const antdPrimary = buildAntdTheme().token?.colorPrimary;
  const cssHasPrimary = buildCssVars().includes(`--color-primary: ${semantic.colorPrimary};`);
  assert.equal(antdPrimary, semantic.colorPrimary);
  assert.equal(cssHasPrimary, true);
});

test("danger 在三处一致", () => {
  assert.equal(buildAntdTheme().token?.colorError, semantic.colorDanger);
  assert.ok(buildCssVars().includes(`--color-danger: ${semantic.colorDanger};`));
});
```

- [ ] **Step 2: 运行 package 全部测试**

Run: `pnpm --filter @ai-worker-market/ui test`
Expected: 四个测试文件全过，`# fail 0`。

- [ ] **Step 3: Commit**

```bash
git add packages/ui/src/tokens/consistency.test.ts
git commit -m "test(ui): assert single-source token consistency"
```

---

## Task 8: 生成 `tokens.css`

**Files:**
- Create: `packages/ui/scripts/generate-tokens-css.ts`
- Create（生成物）: `packages/ui/src/react/tokens.css`

- [ ] **Step 1: 创建 `packages/ui/scripts/generate-tokens-css.ts`**

```ts
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCssVars } from "../src/tokens/css-vars";

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, "../src/react/tokens.css");
mkdirSync(dirname(out), { recursive: true });
const header = "/* 自动生成，请勿手改。改 token 后运行: pnpm --filter @ai-worker-market/ui gen:css */\n";
writeFileSync(out, header + buildCssVars(), "utf8");
console.log("written", out);
```

- [ ] **Step 2: 运行生成脚本**

Run: `pnpm --filter @ai-worker-market/ui gen:css`
Expected: 打印 `written .../src/react/tokens.css`。

- [ ] **Step 3: 核对生成内容**

Run: `head -6 packages/ui/src/react/tokens.css`
Expected: 首行为自动生成注释，随后 `:root {` 与 `--color-primary: #4F46E5;`。

- [ ] **Step 4: Commit**

```bash
git add packages/ui/scripts/generate-tokens-css.ts packages/ui/src/react/tokens.css
git commit -m "feat(ui): generate tokens.css from token source"
```

---

## Task 9: ThemeProvider

**Files:**
- Create: `packages/ui/src/react/ThemeProvider.tsx`
- Create: `packages/ui/src/react/index.ts`

- [ ] **Step 1: 创建 `packages/ui/src/react/ThemeProvider.tsx`**

```tsx
"use client";
import { ConfigProvider } from "antd";
import type { ReactNode } from "react";
import { buildAntdTheme } from "../tokens/antd-theme";
import "./tokens.css";

export function ThemeProvider({ children }: { children: ReactNode }) {
  return <ConfigProvider theme={buildAntdTheme()}>{children}</ConfigProvider>;
}
```

- [ ] **Step 2: 创建 `packages/ui/src/react/index.ts`（先只导出 ThemeProvider，primitives 在后续任务追加）**

```ts
export { ThemeProvider } from "./ThemeProvider";
```

- [ ] **Step 3: Commit**

```bash
git add packages/ui/src/react/ThemeProvider.tsx packages/ui/src/react/index.ts
git commit -m "feat(ui): add ThemeProvider wiring antd theme + tokens.css"
```

---

## Task 10: 接入 `apps/web`，验证应用启动且底色切换

**Files:**
- Modify: `apps/web/src/app/layout.tsx`

- [ ] **Step 1: 改 `apps/web/src/app/layout.tsx` 包 ThemeProvider**

```tsx
import type { Metadata } from "next";
import { ThemeProvider } from "@ai-worker-market/ui/react";
import "./globals.css";
import "../modules/guild/guild.css";

export const metadata: Metadata = {
  title: "数字员工 AI 任务交易平台",
  description: "雇佣现成数字员工，快速完成具体工作"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
```

- [ ] **Step 2: 启动 dev 并确认编译通过**

Run: `pnpm --filter @ai-worker-market/web exec next dev -p 3100`（后台）
Run: `curl -s -o /dev/null -w "%{http_code}" http://localhost:3100/`
Expected: `200`；dev 日志无类型/解析错误（`@ai-worker-market/ui/react` 经 transpilePackages 编译成功）。

- [ ] **Step 3: 验证 antd 组件已用新主色**

Run（确认页面引用了 antd 主色 token 变量或 ConfigProvider 生效，用脚本断言 antd cssinjs 注入了 #4F46E5）:
`node --import tsx -e "fetch('http://localhost:3100/login').then(r=>r.text()).then(t=>{const ok=t.includes('4f46e5')||t.includes('4F46E5');console.log('primary-present',ok);process.exit(ok?0:1);})"`
Expected: `primary-present true`（`/login` 用 antd 表单，主色注入页面样式）。若该页无 antd 组件，改用任一含 antd Button 的路由。
关闭后台 dev：`pkill -f "next dev"`。

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/layout.tsx
git commit -m "feat(web): wrap app in ui ThemeProvider"
```

---

## Task 11: stylelint 防腐化卡口

**Files:**
- Create: `packages/ui/.stylelintrc.json`
- Create（临时验证用，最后删）: `packages/ui/src/react/__lint_probe__.css`

- [ ] **Step 1: 创建 `packages/ui/.stylelintrc.json`**

```json
{
  "extends": ["stylelint-config-standard"],
  "rules": {
    "color-no-hex": [true, { "message": "禁止裸 hex，请用 var(--color-*) token" }],
    "selector-max-type": [0, { "ignoreTypes": ["from", "to"] }],
    "selector-max-universal": 0,
    "declaration-property-value-disallowed-list": {
      "/^color$|background|border/": ["/#[0-9a-fA-F]{3,8}/"]
    }
  },
  "ignoreFiles": ["**/tokens.css"]
}
```

> `tokens.css` 是 token 定义处，豁免；其余 CSS 一律禁裸 hex、禁类型/通配全局选择器，强制走 CSS Modules + 变量。

- [ ] **Step 2: 用一个含裸 hex 的探针文件验证规则会报错**

创建 `packages/ui/src/react/__lint_probe__.css`：
```css
.probe { color: #ff0000; }
```

Run: `pnpm --filter @ai-worker-market/ui exec stylelint "src/react/__lint_probe__.css"`
Expected: **失败**（非 0 退出），报 `color-no-hex`。

- [ ] **Step 3: 删除探针，确认干净目录通过**

Run: `rm packages/ui/src/react/__lint_probe__.css`
Run: `pnpm --filter @ai-worker-market/ui run lint:style`
Expected: 通过（当前 react 目录暂无业务 CSS 或仅 tokens.css 被豁免）。

- [ ] **Step 4: Commit**

```bash
git add packages/ui/.stylelintrc.json packages/ui/package.json
git commit -m "chore(ui): add stylelint guardrails (no raw hex / no global selectors)"
```

---

## Task 12: primitives —— StatusTag（桥接 shared 的 StatusTone）

**Files:**
- Create: `packages/ui/src/react/primitives/StatusTag.tsx`
- Create: `packages/ui/src/react/primitives/StatusTag.module.css`
- Modify: `packages/ui/src/react/index.ts`

- [ ] **Step 1: 创建 `packages/ui/src/react/primitives/StatusTag.module.css`**

```css
.tag {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  font-size: 12px;
  font-weight: 700;
  line-height: 1.4;
}
.neutral { color: var(--text-muted); background: var(--bg-subtle); }
.processing { color: var(--color-processing); background: var(--color-processing-soft); }
.success { color: var(--color-success); background: var(--color-success-soft); }
.warning { color: var(--color-warning); background: var(--color-warning-soft); }
.danger { color: var(--color-danger); background: var(--color-danger-soft); }
```

- [ ] **Step 2: 创建 `packages/ui/src/react/primitives/StatusTag.tsx`**

```tsx
import type { StatusTone } from "@ai-worker-market/shared";
import styles from "./StatusTag.module.css";

export function StatusTag({ tone, label }: { tone: StatusTone; label: string }) {
  return <span className={`${styles.tag} ${styles[tone]}`}>{label}</span>;
}
```

> 直接复用 shared 的 `StatusTone`（neutral/processing/success/warning/danger）与 `orderStatusMeta` 等；业务页用法：`<StatusTag {...orderStatusMeta[order.status]} />`。8 状态各自映射独立功能色，彻底解决「3 色硬塞 8 状态」。

- [ ] **Step 3: 追加导出到 `packages/ui/src/react/index.ts`**

```ts
export { ThemeProvider } from "./ThemeProvider";
export { StatusTag } from "./primitives/StatusTag";
```

- [ ] **Step 4: 类型检查通过**

Run: `pnpm --filter @ai-worker-market/ui exec tsc --noEmit -p tsconfig.json`
Expected: 无错误（注意：react 目录被 tsconfig exclude，此命令校验 tokens；primitives 的类型由 Task 13 的 web 构建间接校验。如需单独校验 react，下一步用 web 构建覆盖）。

- [ ] **Step 5: Commit**

```bash
git add packages/ui/src/react/primitives/StatusTag.tsx packages/ui/src/react/primitives/StatusTag.module.css packages/ui/src/react/index.ts
git commit -m "feat(ui): add StatusTag primitive bridging shared StatusTone"
```

---

## Task 13: primitives —— 其余品牌件（PriceText / AgentAvatar / AIChip / BrandButton / Surface / PageContainer）

**Files:**
- Create: `packages/ui/src/react/primitives/PriceText.tsx` + `.module.css`
- Create: `packages/ui/src/react/primitives/AgentAvatar.tsx` + `.module.css`
- Create: `packages/ui/src/react/primitives/AIChip.tsx` + `.module.css`
- Create: `packages/ui/src/react/primitives/BrandButton.tsx`
- Create: `packages/ui/src/react/primitives/Surface.tsx` + `.module.css`
- Create: `packages/ui/src/react/primitives/PageContainer.tsx` + `.module.css`
- Modify: `packages/ui/src/react/index.ts`

- [ ] **Step 1: PriceText（渐变价格）**

`PriceText.module.css`:
```css
.price {
  font-weight: 900;
  letter-spacing: -0.01em;
  background: var(--brand-gradient);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.unit { font-size: 0.6em; font-weight: 700; }
```
`PriceText.tsx`:
```tsx
import styles from "./PriceText.module.css";

export function PriceText({ amount, suffix = "起" }: { amount: number; suffix?: string }) {
  return (
    <span className={styles.price}>
      ¥{amount}
      {suffix ? <span className={styles.unit}> {suffix}</span> : null}
    </span>
  );
}
```

- [ ] **Step 2: AgentAvatar（插画优先 + 渐变首字兜底）**

`AgentAvatar.module.css`:
```css
.avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: var(--radius-md);
  color: #fff;
  font-weight: 800;
  background: var(--brand-gradient);
}
.avatar img { width: 100%; height: 100%; object-fit: cover; }
.sm { width: 36px; height: 36px; font-size: 14px; }
.md { width: 44px; height: 44px; font-size: 16px; }
.lg { width: 72px; height: 72px; font-size: 26px; }
```
`AgentAvatar.tsx`:
```tsx
import styles from "./AgentAvatar.module.css";

type Size = "sm" | "md" | "lg";

export function AgentAvatar({
  name,
  image,
  size = "md"
}: { name: string; image?: string; size?: Size }) {
  const initial = name.trim().charAt(0) || "员";
  return (
    <span className={`${styles.avatar} ${styles[size]}`} aria-label={name}>
      {image ? <img alt={name} src={image} /> : initial}
    </span>
  );
}
```

> 正式化现有 `image ? <img> : fallback` 机制：有插画用插画，无图用 Indigo 渐变首字。

- [ ] **Step 3: AIChip（AI 派发高光，唯一允许满块渐变的场景之一）**

`AIChip.module.css`:
```css
.chip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 13px;
  border-radius: var(--radius-md);
  color: #fff;
  background: var(--brand-gradient);
}
.spark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px; height: 30px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.22);
}
.title { display: block; font-size: 13px; font-weight: 700; }
.sub { font-size: 11px; opacity: 0.9; }
```
`AIChip.tsx`:
```tsx
import { Sparkles } from "lucide-react";
import styles from "./AIChip.module.css";

export function AIChip({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className={styles.chip}>
      <span className={styles.spark}><Sparkles size={16} /></span>
      <span>
        <strong className={styles.title}>{title}</strong>
        {sub ? <span className={styles.sub}>{sub}</span> : null}
      </span>
    </div>
  );
}
```

- [ ] **Step 4: BrandButton（渐变态主按钮，包 antd Button）**

`BrandButton.tsx`:
```tsx
import { Button } from "antd";
import type { ButtonProps } from "antd";

// 渐变主 CTA：用 antd Button 的行为，覆盖背景为品牌渐变。
export function BrandButton(props: ButtonProps) {
  return (
    <Button
      type="primary"
      {...props}
      style={{
        background: "var(--brand-gradient)",
        border: "none",
        fontWeight: 700,
        ...props.style
      }}
    />
  );
}
```

- [ ] **Step 5: Surface（卡片容器）**

`Surface.module.css`:
```css
.surface {
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-1);
}
.pad { padding: var(--space-4); }
```
`Surface.tsx`:
```tsx
import type { ReactNode } from "react";
import styles from "./Surface.module.css";

export function Surface({ children, padded = true, className = "" }: { children: ReactNode; padded?: boolean; className?: string }) {
  return <div className={`${styles.surface} ${padded ? styles.pad : ""} ${className}`}>{children}</div>;
}
```

- [ ] **Step 6: PageContainer（统一容器宽度 + 响应式 padding，mobile-first）**

`PageContainer.module.css`:
```css
/* mobile-first：基础即手机；断点字面值来源 packages/ui/src/tokens/breakpoints.ts */
.container {
  width: 100%;
  max-width: var(--container-content);
  margin: 0 auto;
  padding-left: var(--space-4);
  padding-right: var(--space-4);
}
.wide { max-width: var(--container-wide); }
@media (min-width: 768px) {
  .container { padding-left: var(--space-5); padding-right: var(--space-5); }
}
```
`PageContainer.tsx`:
```tsx
import type { ReactNode } from "react";
import styles from "./PageContainer.module.css";

export function PageContainer({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <div className={`${styles.container} ${wide ? styles.wide : ""}`}>{children}</div>;
}
```

- [ ] **Step 7: 汇出所有 primitives，更新 `packages/ui/src/react/index.ts`**

```ts
export { ThemeProvider } from "./ThemeProvider";
export { StatusTag } from "./primitives/StatusTag";
export { PriceText } from "./primitives/PriceText";
export { AgentAvatar } from "./primitives/AgentAvatar";
export { AIChip } from "./primitives/AIChip";
export { BrandButton } from "./primitives/BrandButton";
export { Surface } from "./primitives/Surface";
export { PageContainer } from "./primitives/PageContainer";
```

- [ ] **Step 8: 通过 web 构建间接校验 primitives 类型与 CSS Modules 可编译**

Run: `pnpm --filter @ai-worker-market/web exec next build --webpack 2>&1 | tail -20`
Expected: 构建成功（Next 经 transpilePackages 编译 `@ai-worker-market/ui/react` 的 TSX + CSS Modules，无类型/样式错误）。若 DB 相关页在 build 期报连接错误，记录为已知环境限制，确认错误**不来自** `@ai-worker-market/ui`。

- [ ] **Step 9: primitives CSS 过 stylelint**

Run: `pnpm --filter @ai-worker-market/ui run lint:style`
Expected: 通过（所有 primitive CSS 仅用 var(--*)，无裸 hex；注意 AIChip/AgentAvatar 里的 `#fff` 与 `rgba(255,255,255,...)` —— 若 `color-no-hex` 拦截 `#fff`，将其改为 `rgb(255 255 255)` 后重跑直至通过）。

- [ ] **Step 10: Commit**

```bash
git add packages/ui/src/react/primitives packages/ui/src/react/index.ts
git commit -m "feat(ui): add brand primitives (PriceText/AgentAvatar/AIChip/BrandButton/Surface/PageContainer)"
```

---

## Task 14: 四宽度视觉回归脚本

**Files:**
- Create: `scripts/visual-check.ts`（仓库根）

- [ ] **Step 1: 确认根可用 playwright**

Run: `pnpm dlx playwright --version`
Expected: 打印版本（首次会下载；CI 环境预装 chromium）。

- [ ] **Step 2: 创建 `scripts/visual-check.ts`**

```ts
// 用法: tsx scripts/visual-check.ts <baseUrl> <route> [outDir]
// 对 390/768/1024/1440 四宽度截图并检测横向溢出；任一溢出则退出码 1。
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const [, , baseUrl = "http://localhost:3100", route = "/", outDir = "tmp/visual"] = process.argv;
const widths = [390, 768, 1024, 1440];

const run = async () => {
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  let overflow = false;
  for (const w of widths) {
    const page = await browser.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2 });
    await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    const cw = await page.evaluate(() => document.documentElement.clientWidth);
    const bad = sw > cw + 1;
    overflow ||= bad;
    const name = `${route.replace(/\W+/g, "_") || "home"}-${w}`;
    await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: true });
    console.log(`${w}px  overflow=${bad ? "YES" : "no"}  (sw=${sw} cw=${cw})  -> ${outDir}/${name}.png`);
    await page.close();
  }
  await browser.close();
  if (overflow) { console.error("FAIL: 检测到横向溢出"); process.exit(1); }
  console.log("OK: 无横向溢出");
};
run();
```

- [ ] **Step 3: 冒烟验证脚本（对首页跑一次）**

Run（后台起 web）: `pnpm --filter @ai-worker-market/web exec next dev -p 3100`
Run: `tsx scripts/visual-check.ts http://localhost:3100 /`
Expected: 打印四宽度结果 + 截图路径；脚本以 0 退出（首页 guild.css 本就响应式）。
收尾: `pkill -f "next dev"`。

- [ ] **Step 4: Commit**

```bash
git add scripts/visual-check.ts
git commit -m "test: add four-width visual regression + overflow check script"
```

---

## Task 15: 记录重构前 CSS 基线（量化成效用）

**Files:**
- Create: `docs/superpowers/baselines/css-line-baseline.md`

- [ ] **Step 1: 采集当前全局 CSS 行数**

Run: `wc -l apps/web/src/app/globals.css apps/web/src/modules/guild/guild.css`
记录两数与合计。

- [ ] **Step 2: 创建 `docs/superpowers/baselines/css-line-baseline.md`，写入采集结果**

```markdown
# CSS 行数基线（重构前）

- 采集日期：2026-05-30
- apps/web/src/app/globals.css：3373 行
- apps/web/src/modules/guild/guild.css：11300 行
- 合计：14673 行
- 目标（迁移完成后）：全局 CSS < 1500 行（其余拆进作用域 CSS Modules）

> 迁移每页后更新对应数字；CI 死代码守卫以本基线为准，要求只减不增。
```

> 若 Step 1 实测与上表不符，以实测为准更新。

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/baselines/css-line-baseline.md
git commit -m "docs: capture pre-refactor CSS line baseline"
```

---

## Self-Review（计划自检结果）

**Spec 覆盖（Phase 0+1 部分）：**
- token 单一真源 / 语义分层 / packages/ui → Task 2–7 ✅
- Indigo 主色 + 渐变约定 → Task 2、4（semantic.brandGradient）、primitives 仅 PriceText/AgentAvatar/AIChip/BrandButton 用渐变 ✅
- antd token 驱动 → Task 5、9、10 ✅
- CSS 变量供 CSS Modules → Task 6、8 ✅
- primitives（StatusTag/PriceText/AgentAvatar/AIChip/BrandButton/Surface/PageContainer）→ Task 12、13 ✅
- StatusTag 桥接 shared StatusTone（8 状态独立色）→ Task 12 ✅
- 类目调色板 `--cat-*` → Task 2、6 ✅
- 图片 next/image、空状态/装饰插画 → **属页面迁移期落地**，本地基不涉及，留 Phase 2+ 计划
- stylelint 防腐化 → Task 11、13(step9) ✅
- mobile-first + 断点 token + PageContainer → Task 3、13(step6) ✅；三段式布局/表格转卡片属页面迁移，留 Phase 3–4 计划
- 四宽度视觉回归 → Task 14 ✅
- CSS 基线/死代码守卫 → Task 15 ✅
- 接入 apps/web 验证启动 → Task 10 ✅
- v3 删除 / 逐页迁移 → **Phase 2–5，另行成文**

**占位符扫描：** 无 TBD/TODO；每个代码步骤含完整代码与可运行命令。

**类型一致性：** `StatusTone` 来自 `@ai-worker-market/shared`（已核对真实定义）；`buildAntdTheme`/`buildCssVars`/`semantic`/`tokens` 命名跨 Task 2–9 一致；primitive props 命名（name/image/size、amount/suffix、title/sub、tone/label）在导出与用法间一致。

---

## 执行交接

Foundation 计划完成。后续 Phase 2–5（页面逐步迁移、v3 删除、表格转卡片、next/image、装饰插画）将在本地基落地后，每 Phase 各出一份独立计划。
