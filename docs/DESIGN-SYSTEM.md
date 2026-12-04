# HireFlow Design System

> **App Name:** HireFlow  
> **Aesthetic Direction:** Warm, calm, and focused recruiting workspace inspired by natural, tactile tones (cream, forest green, warm beige, and soft lavender).  
> **Audience:** Recruiters managing high-volume candidate pipelines and interviews daily without cognitive fatigue.

---

## 1. Principles

1. **Warm & Calm Over Cold & Clinical:**  
   Recruiting involves continuous reading, evaluation, and communication. High-contrast harsh whites (#000000 on #FFFFFF) cause eye strain. HireFlow uses a warm cream base (`#FEFDF0`), crisp white elevated cards, and natural earthy accents to feel grounded, calm, and premium.

2. **Clarity Through Structure, Not Heavy Shadows:**  
   Surfaces and content hierarchies are separated by precise, delicate borders (`#E6E4D8`) and subtle background tone shifts rather than aggressive, muddy drop shadows.

3. **Consistent Tactility:**  
   Every interactive element—buttons, search fields, stage badges, and toasts—follows deliberate geometry: soft 8px rounded corners for structural containers, and fluid pill shapes for interactive toggles and status indicators.

4. **Accessible by Default:**  
   Every interactive element features unambiguous, high-visibility keyboard focus rings. Stage colors and text labels are paired to never rely solely on color to convey pipeline state.

---

## 2. Colour Palette

### 2.1 Base Surfaces & Layout

| Token Name | Hex Code | Purpose / Application |
| :--- | :--- | :--- |
| `surface-page` | `#FEFDF0` | Primary page background; warm cream canvas. |
| `surface-card` | `#FFFFFF` | Content containers, application cards, modals, dropdowns. |
| `surface-nav` | `#FFFFFF` | Top navigation bar and primary header surfaces. |
| `surface-pill` | `#ECEADF` | Warm beige for secondary surfaces, filter pills, badge backgrounds, and inactive toggles. |
| `border-subtle` | `#E6E4D8` | 1px border for cards, navigation header, dividers, and modal panels. |
| `border-dark` | `#1F1F1F` | 1px crisp outline for accent buttons and focused controls. |

### 2.2 Brand & Interactive Colours

| Token Name | Hex Code | Purpose / Application |
| :--- | :--- | :--- |
| `brand-primary` | `#0B4F43` | Deep forest green; primary CTA buttons, active navigation markers, toast background, brand icon. |
| `brand-primary-hover` | `#083B32` | Darker forest green for primary button hover/active states. |
| `accent-lavender` | `#EBDCFB` | Soft lavender accent; special action buttons, secondary highlights, key recruiter shortcuts. |
| `accent-border` | `#1F1F1F` | 1px border required on accent lavender buttons for crisp definition. |

### 2.3 Typography & Text

| Token Name | Hex Code | Purpose / Application |
| :--- | :--- | :--- |
| `text-primary` | `#1C1C1C` | Page headings, candidate names, primary body copy, button labels. |
| `text-muted` | `#6B6B6B` | Secondary metadata, dates, job department labels, helper text, empty states. |
| `text-inverse` | `#FEFDF0` | Cream text used over dark forest green surfaces (toasts, primary buttons). |
| `text-on-accent` | `#1C1C1C` | Dark readable text on lavender accent surfaces. |

### 2.4 Candidate Pipeline Stage Colours

Each candidate application belongs to one of six lifecycle stages. Each stage has a distinct, calibrated color used for column headers, status badges, and pipeline indicators:

| Stage | Hex Code | Visual Tone | Usage & Semantic Meaning |
| :--- | :--- | :--- | :--- |
| **Applied** | `#8A8A80` | Neutral Gray-Olive | Newly submitted applications awaiting review. |
| **Screening** | `#5B7DB1` | Slate Blue | Recruiter resume review and initial phone screening. |
| **Interview** | `#8E6CC9` | Soft Purple | Scheduled or in-progress interviews with hiring team. |
| **Offer** | `#C98A2B` | Warm Amber | Offer extended, pending candidate acceptance. |
| **Hired** | `#0B4F43` | Forest Green | Successfully hired candidate (matches brand primary). |
| **Rejected** | `#B4473C` | Muted Rust Red | Application archived / not moving forward. |

---

## 3. Typography

HireFlow pairs a classical, editorial serif for titles with a clean, high-legibility geometric sans-serif for UI density and tabular data.

### 3.1 Font Families

- **Display & Headings:** `EB Garamond`, Georgia, serif  
  *Feel:* Editorial, warm, trustworthy, literary.  
  *Usage:* Page titles (`h1`), section headers (`h2`), candidate profile titles, empty-state lead text.
- **Body & UI Elements:** `Inter`, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif  
  *Feel:* Crisp, neutral, highly legible at small sizes.  
  *Usage:* Navigation links, buttons, inputs, table cells, metadata, badge text, toasts.

### 3.2 Type Scale & Hierarchy

| Role | Font Family | Size | Weight | Line Height | Tracking |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Display / Page Title (H1)** | EB Garamond | `2.25rem` (36px) | SemiBold (600) | `2.5rem` (40px) | -0.02em |
| **Section Header (H2)** | EB Garamond | `1.75rem` (28px) | SemiBold (600) | `2rem` (32px) | -0.015em |
| **Subsection Header (H3)** | EB Garamond | `1.375rem` (22px) | Medium (500) | `1.75rem` (28px) | normal |
| **Card Title / Lead (H4)** | Inter | `1.125rem` (18px) | SemiBold (600) | `1.5rem` (24px) | -0.01em |
| **Body (Default)** | Inter | `0.9375rem` (15px) | Regular (400) | `1.375rem` (22px) | normal |
| **Body Small / Metadata** | Inter | `0.8125rem` (13px) | Regular (400) | `1.125rem` (18px) | normal |
| **Button / Action Label** | Inter | `0.875rem` (14px) | Medium (500) | `1.25rem` (20px) | +0.01em |
| **Badge / Tag / Overline** | Inter | `0.75rem` (12px) | SemiBold (600) | `1rem` (16px) | +0.02em |

---

## 4. Shape, Borders, Shadows & Spacing

### 4.1 Corner Radii (`border-radius`)

- **Containers & Structural Elements:** `8px` (`rounded-lg` / `0.5rem`)  
  Used for cards, dialog modals, dropdown menus, text input fields, and search boxes.
- **Pills & Status Controls:** `9999px` (`rounded-full`)  
  Used for toggles, stage badges, tag chips, filter buttons, and toast notifications.
- **Micro Elements:** `4px` (`rounded-sm` / `0.25rem`)  
  Used for checkboxes, code snippets, and keyboard shortcut chips.

### 4.2 Borders & Definition

- **Standard Border:** `1px solid #E6E4D8`  
  Applied to all cards, top navigation header, sidebar borders, table rows, and form inputs.
- **Accent Button Border:** `1px solid #1F1F1F`  
  Applied to the lavender accent button for sharp visual grounding.
- **Separators:** `1px solid #E6E4D8`  
  Used between candidate notes and pipeline stages.

### 4.3 Shadows

HireFlow prioritizes flat, tactile borders over heavy shadows:
- **Card Default:** None (`box-shadow: none`), defined purely by the `1px solid #E6E4D8` border.
- **Card Hover / Active Drag:** `0 4px 12px -2px rgba(11, 79, 67, 0.08)` (subtle brand-tinted elevation).
- **Modals & Overlays:** `0 12px 32px -4px rgba(28, 28, 28, 0.12)` accompanied by a softened warm backdrop: `rgba(28, 28, 28, 0.4)`.

### 4.4 Spacing Scale (4px Grid)

All layout dimensions, paddings, and margins strictly adhere to a **4px grid**:

| Token | Dimension | Typical Usage |
| :--- | :--- | :--- |
| `space-1` | `4px` | Badge vertical padding, icon-text gap. |
| `space-2` | `8px` | Button vertical padding, input internal padding, tight list gap. |
| `space-3` | `12px` | Card internal gap, badge horizontal padding. |
| `space-4` | `16px` | Standard card padding, button horizontal padding, field gap. |
| `space-5` | `20px` | Dialog modal gutter, stage column gap. |
| `space-6` | `24px` | Section padding, pipeline board gap. |
| `space-8` | `32px` | Page container padding, modal header spacing. |
| `space-10` | `40px` | Major section vertical rhythm. |
| `space-12` | `48px` | Page hero spacing. |

---

## 5. Components & UI Specifications

### 5.1 Toast Notification

The toast confirms user actions (e.g. "Application moved to Interview", "Note added", "Signed in successfully").

- **Shape:** Pill (`border-radius: 9999px`)
- **Background:** Forest Green (`#0B4F43`)
- **Text:** Cream (`#FEFDF0`), `0.875rem` (14px), font-weight: 500 (`Inter`)
- **Icon:** Cream checkmark (`✓` or SVG check) in a small circular container or inline
- **Padding:** `10px 20px`
- **Shadow:** `0 8px 24px -4px rgba(11, 79, 67, 0.25)`
- **Positioning:** Fixed at bottom-center or bottom-right of viewport with smooth fade-and-slide entrance.

### 5.2 Buttons

#### 1. Primary Brand Button
- **Background:** Forest Green `#0B4F43`
- **Text:** Cream `#FEFDF0`
- **Border:** None
- **Radius:** `8px`
- **Padding:** `10px 18px`
- **Hover:** Darker Forest Green `#083B32`
- **Focus:** `2px solid #0B4F43` outline with `2px` offset

#### 2. Accent Button
- **Background:** Lavender `#EBDCFB`
- **Text:** Dark Charcoal `#1C1C1C`
- **Border:** `1px solid #1F1F1F`
- **Radius:** `8px`
- **Padding:** `10px 18px`
- **Hover:** `#DFCCF3`
- **Focus:** `2px solid #1F1F1F` outline with `2px` offset

#### 3. Secondary / Surface Button
- **Background:** White `#FFFFFF` or Beige `#ECEADF`
- **Text:** Dark Charcoal `#1C1C1C`
- **Border:** `1px solid #E6E4D8`
- **Radius:** `8px`
- **Padding:** `10px 18px`
- **Hover:** `#E2E0D4`

### 5.3 Stage Badges & Pipeline Pills

Used across candidate lists and kanban board cards:

- **Shape:** Pill (`border-radius: 9999px`)
- **Height / Padding:** `24px` height, `2px 10px` padding
- **Typography:** `0.75rem` (12px), semi-bold (600), `Inter`
- **Color Styling:**
  - **Applied:** Background `rgba(138, 138, 128, 0.15)`, text `#5C5C54`, dot `#8A8A80`
  - **Screening:** Background `rgba(91, 125, 177, 0.15)`, text `#3A5680`, dot `#5B7DB1`
  - **Interview:** Background `rgba(142, 108, 201, 0.15)`, text `#644696`, dot `#8E6CC9`
  - **Offer:** Background `rgba(201, 138, 43, 0.15)`, text `#8E5E14`, dot `#C98A2B`
  - **Hired:** Background `rgba(11, 79, 67, 0.15)`, text `#0B4F43`, dot `#0B4F43`
  - **Rejected:** Background `rgba(180, 71, 60, 0.15)`, text `#882E24`, dot `#B4473C`

### 5.4 Form Inputs & Search Fields

- **Background:** White `#FFFFFF`
- **Border:** `1px solid #E6E4D8`
- **Radius:** `8px`
- **Text Color:** `#1C1C1C`
- **Placeholder:** `#6B6B6B`
- **Padding:** `10px 14px`
- **Focus State:** `1px solid #0B4F43` with a subtle ring `0 0 0 2px rgba(11, 79, 67, 0.2)`

### 5.5 Navigation & Header

- **Background:** White `#FFFFFF`
- **Bottom Border:** `1px solid #E6E4D8`
- **Height:** `64px`
- **Brand Mark:** "HireFlow" rendered in `EB Garamond` (22px, SemiBold) paired with a Forest Green leaf/node dot (`#0B4F43`).
- **Nav Links:** `Inter`, 14px, medium weight, color `#6B6B6B`, hover `#1C1C1C`, active `#0B4F43` with subtle bottom pill indicator.

---

## 6. Accessibility & Keyboard Navigation

HireFlow is designed to be fully navigable without a mouse:

1. **Visible Focus Outlines:**  
   Every focusable element (buttons, links, inputs, stage select dropdowns, note fields) possesses an unambiguous focus ring:
   ```css
   :focus-visible {
     outline: 2px solid #0B4F43;
     outline-offset: 2px;
   }
   ```
   For dark or forest green buttons, the offset outline uses `#1F1F1F` or a 2px contrasting ring.

2. **Color Contrast:**  
   - `#1C1C1C` on `#FEFDF0` (Cream background) = **14.8:1** (Far exceeds WCAG AAA 7:1).
   - `#6B6B6B` on `#FEFDF0` = **4.9:1** (Exceeds WCAG AA 4.5:1 for normal text).
   - `#FEFDF0` on `#0B4F43` (Toast / Primary CTA) = **8.1:1** (Exceeds WCAG AAA).
   - `#1C1C1C` on `#EBDCFB` (Lavender Accent) = **11.2:1** (Exceeds WCAG AAA).

3. **Screen Readers & ARIA:**  
   - Pipeline stages include `aria-label` describing candidate name and current stage.
   - Dynamic stage updates and note submissions trigger `aria-live="polite"` toast messages.

---

## 7. Implementation Tokens Reference

For quick copy-paste into Tailwind CSS configuration or CSS Variables:

```css
:root {
  /* Surfaces */
  --color-page: #FEFDF0;
  --color-card: #FFFFFF;
  --color-nav: #FFFFFF;
  --color-surface-pill: #ECEADF;
  --color-border-subtle: #E6E4D8;
  --color-border-dark: #1F1F1F;

  /* Brand & Accents */
  --color-primary: #0B4F43;
  --color-primary-hover: #083B32;
  --color-accent: #EBDCFB;
  --color-accent-border: #1F1F1F;

  /* Typography */
  --color-text-primary: #1C1C1C;
  --color-text-muted: #6B6B6B;
  --color-text-inverse: #FEFDF0;

  /* Pipeline Stages */
  --stage-applied: #8A8A80;
  --stage-screening: #5B7DB1;
  --stage-interview: #8E6CC9;
  --stage-offer: #C98A2B;
  --stage-hired: #0B4F43;
  --stage-rejected: #B4473C;

  /* Fonts */
  --font-heading: 'EB Garamond', Georgia, serif;
  --font-body: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;

  /* Geometry */
  --radius-card: 8px;
  --radius-pill: 9999px;
  --border-width-standard: 1px;
}
```

---

*Every subsequent page and component in HireFlow (Job listings, Candidate search, Pipeline Kanban, Application detail, and Recruiter notes) must faithfully reference and follow the specifications outlined in this document.*
