---
name: "MaskChess — Design System"
description: "Dark charcoal and graphite design system with lavender primary actions and flat chess illustrations for a Vietnamese blind-chess web app."
---

## Overview

MaskChess is a focused, calm, desktop-first Vietnamese chess lobby designed for quick match creation without visual noise. The interface pairs a deep charcoal canvas with restrained graphite surfaces, crisp typography in Be Vietnam Pro, and a single lavender accent reserved for the primary action and active navigation state. Flat original chess illustrations sit quietly alongside prominent, tactile controls, avoiding glossy gradients, decorative charts, or promotional clutter.

## Colors

The palette is anchored in a dark charcoal canvas (`#18191D`) and graphite containers (`#25262C`), keeping glare low during long play sessions. Primary text (`#FAFAFC`) and muted secondary text (`#C2C4CD`) maintain high legibility across all surfaces. Lavender (`#C997FF`) paired with deep plum-black text (`#19121F`) marks the main action and active states, while ivory (`#F2EDDE`) and slate (`#7892B2`) appear exclusively in flat chess board and piece illustrations.

- **Canvas & Surfaces:** `#18191D` base canvas, `#25262C` graphite cards and panels, `#2F3034` subtle hover and elevated control states.
- **Primary Action:** `#C997FF` lavender fill with `#19121F` text for high-contrast, unmistakable primary CTAs.
- **Text Hierarchy:** `#FAFAFC` for primary headings, active labels, and player names; `#C2C4CD` for secondary metadata, inactive navigation, and helper copy.
- **Dividers:** Thin `1px` borders in `#34363E` to separate sections without heavy shadows.

```yaml
colors:
  primary: "#C997FF"
  on-primary: "#19121F"
  lavender: "#C997FF"
  on-lavender: "#19121F"
  ivory: "#F2EDDE"
  slate-blue: "#7892B2"
  surface: "#18191D"
  on-surface: "#FAFAFC"
  surface-container: "#25262C"
  on-surface-container: "#FAFAFC"
  surface-container-high: "#2D2E35"
  on-surface-variant: "#B4B5C0"
  outline: "#46464B"
  outline-variant: "#34363E"
  primary-container: "#2F263D"
  on-primary-container: "#EFDBFF"
  success: "#75D6A1"
  on-success: "#0D2418"
  warning: "#F5D55D"
  on-warning: "#241E05"
  error: "#FF7474"
  on-error: "#3B0A0A"
```

## Typography

All UI copy uses **Be Vietnam Pro** (with `system-ui` fallback) for complete, natural Vietnamese diacritic rendering and balanced geometric proportions. Page titles are set at `30px` bold, section titles at `20px` semibold, body copy at `15–16px`, secondary labels at `13–14px`, and chess clocks at `30px` bold with tabular numerals (`tabular-nums`).

```yaml
typography:
  clock-lg:
    fontFamily: "Be Vietnam Pro"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Be Vietnam Pro"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
  body-lg:
    fontFamily: "Be Vietnam Pro"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
  body-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
  label-lg:
    fontFamily: "Be Vietnam Pro"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
  label-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  label-sm:
    fontFamily: "Be Vietnam Pro"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
```

## Layout & Spacing

A strict `8px` spacing rhythm governs all padding, gaps, and layout tracks. At `1440px` desktop width, a fixed `216px` left navigation sidebar pairs with `40px` content gutters and balanced main and contextual panels.

- **1024px–1279px:** Collapse the left sidebar into a `72px` icon rail with accessible tooltips.
- **Below 1024px:** Stack secondary panels below the primary play or board area, or open previews in a dismissible sheet.
- **Below 768px:** Switch to a single column with `16px` gutters, a compact top brand header, and a fixed bottom navigation bar (`Chơi / Bộ sưu tập / Hồ sơ`)—or hide global nav during active gameplay. Minimum `44px` touch targets on all interactive controls, with horizontal overflow prevented.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 40px
```

## Elevation & Depth

Surfaces rely on tonal stepping (`#18191D` canvas → `#25262C` graphite panels → `#2D2E35` elevated interactive controls), subtle `1px` borders (`#34363E`), and restrained elevation shadows rather than glossy gradients, glassmorphism, or neon glows.

## Shapes

Controls, inputs, and cards use crisp `10–14px` corners (`sm: 10px`, `DEFAULT/md: 12px`, `lg: 14px`), while avatars and status pills use `full` (`9999px`).

```yaml
rounded:
  sm: 10px
  DEFAULT: 12px
  md: 12px
  lg: 14px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and responsive (`150–250ms`). State transitions on buttons, segmented toggles, board highlights, and navigation items animate in `180ms` (`ease-out`), while sheets and reveal transitions enter in `220ms`.

```yaml
motion:
  state-change:
    duration: 180ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

All interface copy is written in natural, concise Vietnamese with accurate diacritics.

- **Tone:** Direct, calm, and friendly without marketing hype or filler.
- **Capitalisation:** Sentence case for headings, buttons, and labels (e.g., `Chơi cờ`, `Tạo bàn`, `Ván gần đây`).
- **Labels:** Action-oriented verb phrases (`Tạo bàn`, `Vào bàn`, `Đấu với máy`, `Chơi chung máy`).
- **Numbers:** Use Vietnamese dot thousand separators for ratings (`1.265 Elo`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **List** → `@components/list.html` — `list-single`, `list-two-line`, `list-leading-icon`, `list-trailing-action`, `list-interactive`, `list-interactive-2`
