# Visual Design Guide - AUREX CRM Style

## Design Principles

### 1. Modern Minimalism
- Clean white backgrounds with subtle borders
- Generous white space and padding
- Rounded corners (12px for cards, 8px for buttons)
- Shadow on hover for depth

### 2. Blue Accent System
- Primary Blue: `#0066cc` - Main actions, links, active states
- Hover Blue: `#0055b3` - Hover states
- Light Blue: `#93c5fd` to `#1d4ed8` - Chart gradients
- Background Blue: Various opacity levels for status indicators

### 3. Typography Hierarchy
```
H1 (Page Title):     28px, font-semibold, text-[var(--foreground)]
H2 (Section):        16px, font-semibold, text-[var(--foreground)]
H3 (Card Title):     14px, font-semibold, text-[var(--foreground)]
Body:                14px, text-[var(--foreground)]
Small:               13px, text-[var(--muted-foreground)]
Micro:               12px, text-[var(--muted-foreground)]
```

### 4. Component Patterns

#### Card Container
```css
border-radius: 12px
border: 1px solid var(--border)
background: var(--surface) (white)
padding: 20px (p-5)
```

#### Button Primary
```css
background: var(--primary) (#0066cc)
color: white
border-radius: 8px
padding: 8px 16px
font-size: 14px
font-weight: medium
hover: bg-[var(--primary-hover)]
active: scale-95
```

#### Button Secondary
```css
background: var(--surface)
border: 1px solid var(--border)
color: var(--foreground)
border-radius: 8px
padding: 8px 16px
hover: bg-[var(--surface-muted)]
```

#### Status Badge
```css
border-radius: 9999px (full)
padding: 4px 12px
font-size: 13px
font-weight: medium

Colors:
- Green (Done/Active): bg-green-100 text-green-700
- Blue (In Progress): bg-blue-100 text-blue-700
- Yellow (Pending): bg-yellow-100 text-yellow-700
- Orange (Negotiation): bg-orange-100 text-orange-700
- Purple (Proposal): bg-purple-100 text-purple-700
- Gray (Inactive): bg-gray-100 text-gray-700
```

## Layout Patterns

### Dashboard Grid
```
┌─────────────────────────────────────────────────┐
│  Metric Card 1  │  Metric Card 2  │  Card 3  │  4  │
├─────────────────────────────────────────────────┤
│  Revenue Chart (50%)    │  Stage Chart (50%)    │
├─────────────────────────────────────────────────┤
│  Onboarding (50%)       │  Tasks (50%)          │
├─────────────────────────────────────────────────┤
│  Recent Deals Table (100%)                      │
├─────────────────────────────────────────────────┤
│  Notifications (100%)                           │
└─────────────────────────────────────────────────┘
```

### Pipeline Board
```
┌────────────────────────────────────────────────────────┐
│  Filters: [Owner] [Stage] [Value] [Industry] [🎯Board/List] [+New] │
├────────────────────────────────────────────────────────┤
│  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐  │
│  │Stage1│  │Stage2│  │Stage3│  │Stage4│  │Stage5│  │
│  │$168K │  │$168K │  │$138K │  │ $92K │  │$429K │  │
│  ├──────┤  ├──────┤  ├──────┤  ├──────┤  ├──────┤  │
│  │ Card │  │ Card │  │ Card │  │ Card │  │ Card │  │
│  │ Card │  │ Card │  │ Card │  │ Card │  │ Card │  │
│  │ Card │  │ Card │  │      │  │      │  │ Card │  │
│  └──────┘  └──────┘  └──────┘  └──────┘  └──────┘  │
└────────────────────────────────────────────────────────┘
```

### Client Detail 3-Column
```
┌─────────────────────────────────────────────────────┐
│  [Breadcrumb] Clients / Acme Tech                   │
├─────────────────────────────────────────────────────┤
│  [🏢 Logo] Acme Tech [Active] [Edit][Activity][Deal]│
├─────────────────────────────────────────────────────┤
│  [Overview] [Interactions] [Deals] [Tasks] [Docs]   │
├─────────────────────────────────────────────────────┤
│  ┌────────────────────────┬──────────────────────┐  │
│  │                        │  Notes               │  │
│  │  Client Details        │  - Sticky note 1     │  │
│  │  📧 email              │  - Sticky note 2     │  │
│  │  📞 phone              ├──────────────────────┤  │
│  │  🌐 website            │  Next Meeting        │  │
│  │  📍 location           │  Thu, Jun 27 2024    │  │
│  │                        │  11:00 AM - 12:00 PM │  │
│  │  Interaction Timeline  ├──────────────────────┤  │
│  │  🟦 Email - Proposal   │  Deal Details        │  │
│  │  🟩 Call - Discovery   │  [View Details]      │  │
│  │  🟪 Meeting - Demo     │                      │  │
│  └────────────────────────┴──────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

## Sidebar Navigation

### Structure
```
┌─────────────────┐
│ [A] AUREX CRM [<]│  ← Dark header (#1a1a1a)
├─────────────────┤
│ 📊 Overview     │  ← Active (blue background)
│ 📈 Deals        │
│ ✓  Tasks        │
│ 🛡 Approvals    │
│ 💼 Clients      │
│ 📁 Projects     │
│ 📅 Meetings     │
│ 📝 Notes        │
│ 📄 Documents    │
│ 📋 Proposals    │
│ 📊 Reports      │
│ ⏰ Attendance   │
│ 🤖 AI Assistant │
│ 👥 Team         │
│ ⚙️ Setup        │
│ 🔒 Audit log    │
└─────────────────┘
```

### Navigation Item States
```css
Default:
- bg: transparent
- text: var(--foreground)
- hover: bg-[var(--background)]

Active:
- bg: #0066cc
- text: white
- shadow: subtle
- border-radius: 8px
```

## Color Palette

### Primary Colors
```css
--primary: #0066cc         /* Main blue */
--primary-hover: #0055b3   /* Darker blue for hover */
--primary-focus: #0071e3   /* Focus ring */
```

### Background Colors
```css
--background: #f5f5f7      /* Page background */
--surface: #ffffff         /* Card/panel background */
--surface-muted: #fafafc   /* Hover state */
--surface-black: #000000   /* Sidebar header */
```

### Text Colors
```css
--foreground: #1d1d1f      /* Primary text */
--muted-foreground: #7a7a7a /* Secondary text */
```

### Status Colors
```css
/* Success/Active */
green-100: #dcfce7
green-700: #15803d

/* Information/Today */
blue-100: #dbeafe
blue-700: #1d4ed8

/* Warning/Pending */
yellow-100: #fef3c7
yellow-700: #a16207

/* Error/Urgent */
red-600: #dc2626

/* Neutral */
gray-100: #f3f4f6
gray-700: #374151
```

## Icon System

### Icon Sizes
```css
Small:  16px (h-4 w-4)
Medium: 18px (h-[18px] w-[18px]) ← Navigation
Large:  20px (h-5 w-5)
XLarge: 24px (h-6 w-6)
```

### Icon Containers
```css
Circle Avatar:
- size: 24px, 28px, 32px, 40px
- border-radius: 50%
- bg: gray-200 or colored (blue-100, green-100, etc.)

Square Icon Box:
- size: 40px, 48px, 56px
- border-radius: 8px, 10px, 12px
- bg: colored with 10% opacity
```

## Component Library

### Metric Card
```
┌─────────────────────────────┐
│ Revenue             [💰]   │
│                             │
│ $428,750                    │
│                             │
│ ↗ +12.5%                   │
└─────────────────────────────┘

Structure:
- Icon: top-right, 48px square, colored bg
- Label: 13px, muted
- Value: 28px, semibold
- Change: 13px, colored (green/red)
```

### Deal Card
```
┌─────────────────────────────┐
│ [🏢] Acme Tech       [⋮]  │
│      $52,000               │
│                             │
│ ───────────────────────────│
│ [👤] John Doe              │
└─────────────────────────────┘

Structure:
- Logo: 40px square, colored
- Company: 14px, semibold
- Value: 13px, muted
- Divider: border-top
- Owner: 24px avatar + name
```

### Status Badge Examples
```
Active:    [●] Active     (green)
Pending:   [●] Pending    (yellow)
Done:      [●] Done       (green)
Today:     [●] Today      (blue)
Tomorrow:  [●] Tomorrow   (gray)
```

### Filter Dropdown
```
┌─────────────────────┐
│ Owner: All      [▼] │
└─────────────────────┘

Style:
- border: 1px solid var(--border)
- border-radius: 8px
- padding: 8px 12px
- font-size: 14px
- hover: bg-[var(--surface-muted)]
```

## Responsive Breakpoints

```css
/* Mobile */
< 768px:  
- Stack columns
- Full-width cards
- Hide sidebar (show bottom nav)
- Reduce padding

/* Tablet */
768px - 1024px:
- 2-column grid
- Collapsible sidebar
- Adjust chart sizes

/* Desktop */
> 1024px:
- 3-4 column grid
- Full sidebar
- Optimal spacing
```

## Animation & Transitions

### Standard Transitions
```css
transition-colors    /* Color changes (150ms) */
transition-transform /* Scale/move (150ms) */
transition-all       /* Combined (200ms) */
active:scale-95      /* Button press feedback */
```

### Hover Effects
```css
Card Hover:
- shadow-md (medium shadow)
- transition-all duration-200

Button Hover:
- bg color change
- slight lift (translateY(-1px))

Link Hover:
- underline
- color: var(--primary)
```

## Best Practices

### Do's ✅
- Use consistent spacing (4px, 8px, 12px, 16px, 20px, 24px)
- Round all corners (8px minimum)
- Add hover states to interactive elements
- Use color-coded status badges
- Include icons for visual hierarchy
- Maintain generous white space
- Use shadows sparingly (hover only)

### Don'ts ❌
- Mix different border radius values in same section
- Use too many colors (stick to blue primary + status colors)
- Forget active states on navigation
- Stack too many cards vertically
- Ignore responsive breakpoints
- Use harsh shadows
- Overcrowd with information

## Accessibility

### Color Contrast
- All text meets WCAG AA (4.5:1 ratio)
- Status badges have sufficient contrast
- Focus indicators visible (2px blue outline)

### Interactive Elements
- Minimum touch target: 44px × 44px
- Clear focus indicators
- ARIA labels on icon buttons
- Semantic HTML structure

### Keyboard Navigation
- Tab order follows visual flow
- Skip links for main content
- Escape closes modals/dropdowns
- Arrow keys navigate lists

---

**Reference**: AUREX CRM Design System
**Updated**: January 2024
