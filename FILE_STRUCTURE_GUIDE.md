# File Structure & Organization Guide

## Complete File Tree

```
e:\crm\
│
├── 📂 src/
│   ├── 📂 app/
│   │   ├── 📂 dashboard/
│   │   │   └── page.tsx                          (Main dashboard page)
│   │   │
│   │   └── 📂 api/
│   │       └── 📂 dashboard/
│   │           └── 📂 metrics/
│   │               └── route.ts ✨ NEW            (Real-time data API)
│   │
│   ├── 📂 components/
│   │   └── 📂 dashboard/
│   │       ├── 3d-revenue-chart.tsx ✨ NEW       (3D bar chart)
│   │       ├── 3d-pipeline-funnel.tsx ✨ NEW     (3D funnel)
│   │       ├── 3d-deals-scatter.tsx ✨ NEW       (3D particles)
│   │       ├── dashboard-view.tsx ⚡ UPDATED     (Main layout)
│   │       ├── dashboard-with-3d.tsx ✨ NEW      (Wrapper component)
│   │       ├── deals-stage-chart.tsx
│   │       ├── metric-card.tsx
│   │       ├── onboarding-widget.tsx
│   │       ├── recent-deals-table.tsx
│   │       ├── revenue-chart.tsx
│   │       └── tasks-widget.tsx
│   │
│   ├── 📂 lib/
│   │   └── 📂 hooks/
│   │       └── use-realtime-dashboard.ts ✨ NEW  (Data fetching hook)
│   │
│   └── 📂 server/
│       └── (existing server utilities)
│
├── 📂 public/
│   └── (static assets)
│
├── 📂 node_modules/
│   ├── three/
│   ├── @react-three/
│   └── (other dependencies)
│
├── 📄 package.json ⚡ UPDATED
│   └── Added: three, @react-three/fiber, @react-three/drei
│
├── 📄 Documentation/
│   ├── 🆕 3D_DASHBOARD_GUIDE.md
│   ├── 🆕 3D_DASHBOARD_IMPLEMENTATION.md
│   ├── 🆕 DASHBOARD_ARCHITECTURE.md
│   ├── 🆕 QUICK_START_3D_DASHBOARD.md
│   ├── 🆕 README_3D_DASHBOARD.md
│   ├── 🆕 IMPLEMENTATION_COMPLETE.md
│   ├── 🆕 IMPLEMENTATION_SUMMARY.txt
│   ├── 🆕 FILE_STRUCTURE_GUIDE.md (this file)
│   └── (existing documentation)
│
└── Other Config Files
    ├── next.config.ts
    ├── tsconfig.json
    ├── tailwind.config.ts
    ├── package-lock.json
    └── .env
```

## Key Directories

### 🎨 3D Components
```
src/components/dashboard/
│
├── 3d-revenue-chart.tsx
│   └── Renders: 3D animated bar chart
│       Uses: Canvas, useFrame, Bar meshes
│       Updates: When revenueData prop changes
│
├── 3d-pipeline-funnel.tsx
│   └── Renders: 3D cone funnel
│       Uses: Canvas, FunnelSegment meshes
│       Updates: When pipelineData prop changes
│
└── 3d-deals-scatter.tsx
    └── Renders: 3D particle scatter plot
        Uses: Canvas, Particle, ConnectionLine
        Updates: When dealsData prop changes
```

### 🔌 API Layer
```
src/app/api/dashboard/
│
└── metrics/route.ts
    └── GET /api/dashboard/metrics
        Returns: {
          timestamp: number,
          metrics: {...},
          revenueData: [...],
          pipelineData: [...],
          dealsData: [...]
        }
```

### 🪝 Hooks
```
src/lib/hooks/
│
└── use-realtime-dashboard.ts
    ├── State:
    │   ├── metrics
    │   ├── revenueData
    │   ├── pipelineData
    │   ├── dealsData
    │   └── isLoading
    └── Features:
        ├── Fetch on mount
        ├── Poll every 5 seconds
        └── Auto-update state
```

## Import Hierarchy

```
Dashboard Page (page.tsx)
│
├── Requires User
├── Fetches Initial Data
└── Renders AppShell
    └── Renders DashboardView
        │
        ├── MetricCard (4x)
        │
        ├── RevenueChart (2D)
        └── DealsStageChart (2D)
        │
        ├── Chart3DRevenue ✨ NEW
        │   └── useRealtimeDashboard() ✨ NEW
        │       └── fetch /api/dashboard/metrics ✨ NEW
        │
        ├── Chart3DPipelineFunnel ✨ NEW
        │   └── useRealtimeDashboard() ✨ NEW
        │       └── fetch /api/dashboard/metrics ✨ NEW
        │
        ├── Chart3DDealsScatter ✨ NEW
        │   └── useRealtimeDashboard() ✨ NEW
        │       └── fetch /api/dashboard/metrics ✨ NEW
        │
        ├── OnboardingWidget
        ├── TasksWidget
        ├── RecentDealsTable
        │
        └── Notifications Widget
```

## Data Flow Files

```
Source: /api/dashboard/metrics/route.ts
   │
   └─ Generates metrics, revenueData, pipelineData, dealsData
   
      ↓
      
Fetched By: use-realtime-dashboard.ts hook
   │
   └─ Updates React state every 5 seconds
   
      ↓
      
Consumed By: 3D Chart Components
   │
   ├─ 3d-revenue-chart.tsx
   ├─ 3d-pipeline-funnel.tsx
   └─ 3d-deals-scatter.tsx
   
      ↓
      
Rendered By: Three.js Canvas
   │
   ├─ Scene setup
   ├─ Lighting & Materials
   ├─ Geometry meshes
   ├─ Animations (useFrame)
   └─ OrbitControls
```

## File Sizes

```
Components:
├── 3d-revenue-chart.tsx ............ 2.9 KB
├── 3d-pipeline-funnel.tsx ......... 3.5 KB
├── 3d-deals-scatter.tsx ........... 5.1 KB
├── dashboard-with-3d.tsx .......... 1.6 KB
└── dashboard-view.tsx ............ 6.5 KB (updated)

Hooks:
└── use-realtime-dashboard.ts ...... 4.2 KB

API:
└── metrics/route.ts ............... 2.8 KB

Documentation:
├── 3D_DASHBOARD_GUIDE.md .......... 7.9 KB
├── DASHBOARD_ARCHITECTURE.md ..... 15.2 KB
├── QUICK_START_3D_DASHBOARD.md ... 4.4 KB
├── README_3D_DASHBOARD.md ........ 5.8 KB
├── 3D_DASHBOARD_IMPLEMENTATION.md  7.0 KB
├── IMPLEMENTATION_COMPLETE.md ... 12.5 KB
├── IMPLEMENTATION_SUMMARY.txt .... 11.3 KB
└── FILE_STRUCTURE_GUIDE.md ....... (this file)

Total New Code: ~20 KB (component + hook + API)
Total Documentation: ~65 KB (7 guides)
```

## Component Dependencies

### 3D Charts
```
3d-revenue-chart.tsx
├─ Imports: React, Three, R3F, Drei
├─ Uses: Canvas, useFrame, Bar, Float
└─ Props: data: RevenueChartData[]

3d-pipeline-funnel.tsx
├─ Imports: React, Three, R3F, Drei
├─ Uses: Canvas, useFrame, FunnelSegment
└─ Props: data: PipelineStageData[]

3d-deals-scatter.tsx
├─ Imports: React, Three, R3F, Drei
├─ Uses: Canvas, useFrame, Particle, ConnectionLine
└─ Props: data: Deal3DData[]
```

### Real-Time Hook
```
use-realtime-dashboard.ts
├─ Imports: React hooks (useEffect, useState, useCallback)
├─ Exports: useRealtimeDashboard() hook
├─ Fetches: /api/dashboard/metrics
├─ Interval: 5000ms (configurable)
└─ State: metrics, revenueData, pipelineData, dealsData, isLoading
```

### API Endpoint
```
/api/dashboard/metrics/route.ts
├─ Method: GET
├─ Imports: Next types, Three.js
├─ Generates: Dynamic data using sine-wave oscillations
├─ Returns: JSON with metrics and chart data
└─ Error: NextResponse with status 500 on failure
```

## Configuration Files

### package.json Dependencies
```json
{
  "dependencies": {
    "three": "^latest",
    "@react-three/fiber": "^latest",
    "@react-three/drei": "^latest"
  }
}
```

### TypeScript Configuration
```json
{
  "compilerOptions": {
    "lib": ["dom", "dom.iterable", "esnext"],
    "jsx": "preserve",
    "strict": true
  }
}
```

## Key Entry Points

1. **Dashboard Page**
   - File: `src/app/dashboard/page.tsx`
   - Entry: User navigates to `/dashboard`
   - Renders: DashboardView with 3D components

2. **3D Rendering**
   - Files: `3d-*.tsx` components
   - Entry: When imported in DashboardView
   - Renders: Three.js Canvas with animations

3. **Real-Time Updates**
   - File: `use-realtime-dashboard.ts` hook
   - Entry: Called in component mount
   - Updates: State every 5 seconds via polling

4. **Data Source**
   - File: `/api/dashboard/metrics/route.ts`
   - Entry: HTTP GET request
   - Returns: JSON with all chart data

## Development Workflow

```
Edit Component
   ↓
Save File
   ↓
Next.js Hot Reload
   ↓
Browser Updates
   ↓
See Changes Immediately
```

## Production Build Output

```
.next/ (build output)
│
├── static/
│   ├── chunks/
│   │   ├── main-*.js (includes Three.js bundled)
│   │   └── pages/dashboard*.js
│   └── css/
│
├── server/
│   ├── app/
│   │   ├── dashboard/page.js
│   │   └── api/dashboard/metrics/route.js
│   └── lib/
│       └── hooks/use-realtime-dashboard.js
│
└── package.json
```

## Testing Files (Ready to Add)

```
📂 __tests__/
├── 3d-revenue-chart.test.tsx
├── 3d-pipeline-funnel.test.tsx
├── 3d-deals-scatter.test.tsx
├── use-realtime-dashboard.test.ts
└── dashboard-view.test.tsx
```

## Environment Variables (.env)

```
# Required for Next.js
NEXT_PUBLIC_API_URL=http://localhost:3000

# Optional for dashboard
NEXT_PUBLIC_DASHBOARD_UPDATE_INTERVAL=5000
NEXT_PUBLIC_ENABLE_3D_CHARTS=true
```

## Documentation Map

```
START HERE:
├── QUICK_START_3D_DASHBOARD.md .............. 2-min setup

FEATURES & USAGE:
├── README_3D_DASHBOARD.md .................. Overview
└── 3D_DASHBOARD_GUIDE.md ................... Complete guide

IMPLEMENTATION:
├── 3D_DASHBOARD_IMPLEMENTATION.md .......... Details
└── IMPLEMENTATION_COMPLETE.md .............. Full report

ARCHITECTURE:
├── DASHBOARD_ARCHITECTURE.md .............. System design
└── FILE_STRUCTURE_GUIDE.md ................. This file

SUMMARY:
└── IMPLEMENTATION_SUMMARY.txt ............. Quick reference
```

## Quick Navigation

### To Find Code:
```
3D Charts:        src/components/dashboard/3d-*.tsx
Real-time Hook:   src/lib/hooks/use-realtime-dashboard.ts
API Endpoint:     src/app/api/dashboard/metrics/route.ts
Main Layout:      src/components/dashboard/dashboard-view.tsx
```

### To Find Documentation:
```
Quick Start:      QUICK_START_3D_DASHBOARD.md
Features:         3D_DASHBOARD_GUIDE.md
Architecture:     DASHBOARD_ARCHITECTURE.md
Implementation:   3D_DASHBOARD_IMPLEMENTATION.md
Status:           IMPLEMENTATION_COMPLETE.md
Reference:        IMPLEMENTATION_SUMMARY.txt
```

### To Configure:
```
Update Speed:     src/lib/hooks/use-realtime-dashboard.ts (line ~50)
Chart Colors:     src/components/dashboard/3d-*.tsx (search "color:")
Animation Speed:  src/components/dashboard/3d-*.tsx (search "autoRotateSpeed")
API Data:         src/app/api/dashboard/metrics/route.ts
```

---

**Last Updated**: 2026-12-14  
**Status**: ✅ Complete  
**Files**: 9 new, 2 modified  
**Documentation**: 8 guides  
