---
name: "DMobile Retail & POS System"
description: "Porcelain-and-obsidian retail design system with sunlit gold accents and WhatsApp-first commerce clarity for DMobile."
---

## Overview

DMobile ("THE BEST OF EVERYTHING") pairs flagship smartphone retail polish with high-speed counter and inventory precision. The system uses crisp porcelain surfaces, deep obsidian ink, and burnished gold accents inspired directly by the DMobile mark—conveying trust for high-ticket device purchases, pre-owned IMEI verification, and same-day repairs.

The aesthetic blends **Minimalism** and **Corporate / Modern** clarity: generous breathing room on customer storefronts paired with scannable, tabular precision in the POS register and stock admin panel.

## Colors

The palette is anchored in pure porcelain and obsidian ink, accented by burnished gold for brand distinction, emerald green for WhatsApp booking actions and healthy stock, amber for low-stock or pending repair warnings, and crimson for out-of-stock or critical alerts.

- **Primary (Obsidian Ink):** High-authority actions, active navigation, and primary CTAs.
- **Secondary (Burnished Gold):** Brand highlights, flagship badges, and premium device callouts.
- **Tertiary (Deep Teal):** Secondary technical badges, IMEI verification tags, and repair status indicators.
- **WhatsApp:** Dedicated exclusively to WhatsApp cart checkout and booking actions.

```yaml
colors:
  brand-gold: "#CA8A04"
  light:
    primary: "#000000"
    on-primary: "#FFFFFF"
    primary-container: "#1A1C1E"
    on-primary-container: "#F1F0F3"
    secondary: "#805600"
    on-secondary: "#FFFFFF"
    secondary-container: "#FEB63C"
    on-secondary-container: "#281800"
    tertiary: "#00504A"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#9CF2E8"
    on-tertiary-container: "#00201D"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD5"
    on-error-container: "#410002"
    background: "#FCF8F8"
    on-background: "#1C1B1B"
    surface: "#FCF8F8"
    surface-dim: "#DDD9D9"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F6F3F2"
    surface-container: "#F1EDED"
    surface-container-high: "#EBE7E7"
    surface-container-highest: "#E5E2E1"
    on-surface: "#1C1B1B"
    surface-variant: "#E1E2E6"
    on-surface-variant: "#45474A"
    outline: "#75777A"
    outline-variant: "#C5C6CA"
    inverse-surface: "#313030"
    inverse-on-surface: "#F4F0EF"
    inverse-primary: "#C6C6C9"
    whatsapp: "#006E2D"
    on-whatsapp: "#FFFFFF"
    whatsapp-container: "#C5FFC8"
    on-whatsapp-container: "#002109"
    warning: "#904D00"
    on-warning: "#FFFFFF"
    warning-container: "#FFDCC3"
    on-warning-container: "#2F1500"
  dark:
    primary: "#C6C6C9"
    on-primary: "#2F3133"
    primary-container: "#111315"
    on-primary-container: "#E2E2E5"
    secondary: "#FFBA46"
    on-secondary: "#442C00"
    secondary-container: "#C68700"
    on-secondary-container: "#302C29"
    tertiary: "#80D5CB"
    on-tertiary: "#003733"
    tertiary-container: "#00201D"
    on-tertiary-container: "#9CF2E8"
    error: "#FFB4AB"
    on-error: "#690004"
    error-container: "#930009"
    on-error-container: "#FFDAD5"
    background: "#141313"
    on-background: "#E5E2E1"
    surface: "#141313"
    surface-dim: "#141313"
    surface-bright: "#3A3939"
    surface-container-lowest: "#0E0E0E"
    surface-container-low: "#1C1B1B"
    surface-container: "#201F1F"
    surface-container-high: "#2A2A2A"
    surface-container-highest: "#353435"
    on-surface: "#E5E2E1"
    surface-variant: "#45474A"
    on-surface-variant: "#C5C6CA"
    outline: "#8F9194"
    outline-variant: "#45474A"
    inverse-surface: "#E5E2E1"
    inverse-on-surface: "#313030"
    inverse-primary: "#5D5E61"
    whatsapp: "#62DF7D"
    on-whatsapp: "#003914"
    whatsapp-container: "#005320"
    on-whatsapp-container: "#C5FFC8"
    warning: "#FFB77D"
    on-warning: "#4D2600"
    warning-container: "#6E3900"
    on-warning-container: "#FFDCC3"
```

## Typography

DMobile pairs **Plus Jakarta Sans** for geometric, flagship headlines with **Inter** for crisp UI labels and product descriptions, and **JetBrains Mono** for IMEI numbers, SKUs, stock counts, and POS currency figures.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0px
```

## Layout & Spacing

A strict **4px/8px** spacing scale governs both the desktop POS/admin workspace and the mobile WhatsApp storefront.

- **Desktop POS & Admin:** Fluid 12-column workspace with a fixed `72px` or `220px` left navigation rail, a central searchable product & IMEI inventory grid, and a `360px`–`400px` sticky right cashier checkout & stock-lookup drawer.
- **Mobile WhatsApp Storefront:** Single-column `390px` layout with `16px` page margins, `12px` card gutters, and a sticky bottom WhatsApp Cart bar with safe bottom padding.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

DMobile uses **Tonal Layers** paired with **Low-Contrast Hairline Outlines** (`outline-variant` at `1px`). Pure white `surface-container-lowest` cards sit cleanly over `surface` (`#FCF8F8`) and `surface-container-low` (`#F6F3F2`) backgrounds. Heavy drop shadows are avoided; only sticky checkout bars and floating drawers use subtle ambient elevation.

## Shapes

Precision Retail geometry: crisp `12px` corners on product and KPI cards, `8px` on buttons, inputs, and table rows, and `9999px` pill radii for category filters and stock status badges.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel immediate and tactile—buttons and filter chips respond in `100ms`, while drawers and cart summaries enter smoothly over `220ms` with a crisp deceleration curve.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Confident, transparent, and service-oriented. Never hype-heavy or vague.
- **Capitalisation:** Sentence case for headings, labels, and buttons; uppercase reserved only for `IMEI`, `SKU`, and `POS`.
- **Button labels:** Action + outcome (`Complete Sale`, `Send Cart to WhatsApp`, `Add IMEI Stock`).
- **Numbers:** All prices, stock counts, and IMEI serials use `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
