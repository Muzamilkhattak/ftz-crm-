# 3D Dashboard Implementation Guide

## Overview

The CRM dashboard now includes real-time 3D visualizations powered by Three.js and React Three Fiber. These interactive 3D charts provide a modern, engaging way to visualize business metrics and sales pipeline data.

## Features

### 1. 3D Revenue Trends Chart
- **Location**: Dashboard, below standard 2D charts
- **Visualization**: Animated 3D bars representing monthly revenue
- **Features**:
  - Auto-rotating view with interactive OrbitControls
  - Color coding: Blue bars for positive trends, Red for negative
  - Smooth animations and floating effects
  - Real-time data updates every 5 seconds
- **Data Points**: 
  - Monthly revenue values
  - Comparison with previous periods
  - Trend indicators

### 2. 3D Pipeline Funnel
- **Location**: Dashboard, alongside 3D Revenue chart
- **Visualization**: Animated cone funnel representing sales stages
- **Stages**:
  - Lead (purple)
  - Prospect (blue)
  - Proposal (cyan)
  - Negotiation (green)
  - Won (amber)
- **Features**:
  - Interactive rotation visualization
  - Width proportional to deal count
  - Stage labels below each funnel section
  - Dynamic lighting and materials

### 3. 3D Deals Scatter Plot
- **Location**: Dashboard, full-width below funnel charts
- **Visualization**: 3D scatter plot showing deal metrics
- **Axes Represent**:
  - X-axis: Days in current stage
  - Y-axis: Deal probability
  - Z-axis: Deal value
  - Size: Relative deal importance
- **Features**:
  - Connected particles with animated paths
  - Color-coded by pipeline stage
  - Particle movement animation
  - Connection lines pulse with sine waves
  - Orbital controls for exploration

## Technical Stack

### Dependencies
```json
{
  "three": "^latest",
  "@react-three/fiber": "^latest",
  "@react-three/drei": "^latest"
}
```

### Key Components

#### 3D Revenue Chart Component
```typescript
// File: src/components/dashboard/3d-revenue-chart.tsx
<Chart3DRevenue data={revenueData} />
```

#### 3D Pipeline Funnel Component
```typescript
// File: src/components/dashboard/3d-pipeline-funnel.tsx
<Chart3DPipelineFunnel data={pipelineData} />
```

#### 3D Deals Scatter Component
```typescript
// File: src/components/dashboard/3d-deals-scatter.tsx
<Chart3DDealsScatter data={dealsData} />
```

## Real-Time Data Updates

### Data Flow Architecture

1. **API Endpoint**: `/api/dashboard/metrics`
   - Generates dynamic metrics based on current time
   - Returns:
     - `metrics`: KPI values and change percentages
     - `revenueData`: Historical revenue comparison
     - `pipelineData`: Deal counts by stage
     - `dealsData`: Individual deal details with 3D coordinates

2. **Hook**: `useRealtimeDashboard()`
   - File: `src/lib/hooks/use-realtime-dashboard.ts`
   - Features:
     - Fetches metrics from API on mount
     - Polls API every 5 seconds for updates
     - Updates component state with fresh data
     - Handles loading states gracefully

3. **Dashboard Integration**:
   - Dashboard component wraps 3D visualizations with real-time hook
   - Data automatically flows to chart components
   - Charts smoothly animate between data updates

## Usage

### Basic Integration

```typescript
import { Chart3DRevenue } from '@/components/dashboard/3d-revenue-chart';
import { Chart3DPipelineFunnel } from '@/components/dashboard/3d-pipeline-funnel';
import { Chart3DDealsScatter } from '@/components/dashboard/3d-deals-scatter';

export function Dashboard() {
  const { revenueData, pipelineData, dealsData } = useRealtimeDashboard();

  return (
    <div>
      <Chart3DRevenue data={revenueData} />
      <Chart3DPipelineFunnel data={pipelineData} />
      <Chart3DDealsScatter data={dealsData} />
    </div>
  );
}
```

### Data Structures

**RevenueChartData**:
```typescript
interface RevenueChartData {
  month: string;        // 'Jan', 'Feb', etc.
  revenue: number;      // Current period revenue
  previous: number;     // Previous period for comparison
}
```

**PipelineStageData**:
```typescript
interface PipelineStageData {
  stage: string;    // Stage name
  count: number;    // Number of deals
  color: string;    // Hex color code
}
```

**Deal3DData**:
```typescript
interface Deal3DData {
  id: string;              // Unique deal ID
  name: string;            // Deal name
  value: number;           // Deal value
  probability: number;     // Win probability (0-100)
  daysInStage: number;     // Days in current stage
  color: string;           // Pipeline stage color
}
```

## Customization

### Modifying Chart Appearance

#### Update Colors
Edit individual chart components to change stage colors:
```typescript
// In 3d-pipeline-funnel.tsx
const stages = [
  { stage: 'Lead', color: '#YOUR_COLOR' },
  // ...
];
```

#### Adjust Animation Speed
Modify `autoRotateSpeed` in Canvas components:
```typescript
<OrbitControls autoRotate autoRotateSpeed={3} />
```

#### Change Lighting
Update light positions and intensities:
```typescript
<pointLight position={[10, 10, 10]} intensity={1} />
```

### Connecting to Real Database

Replace mock data in `/api/dashboard/metrics` with actual database queries:

```typescript
export async function GET(request: NextRequest) {
  // Replace this:
  const revenueData = months.map((month, i) => ({...}));
  
  // With actual DB query:
  const revenueData = await db.monthlyRevenue.findMany({
    where: { date: { gte: sixMonthsAgo } },
    orderBy: { date: 'desc' },
  });
}
```

## Performance Optimization

### Canvas Rendering
- Each 3D chart runs in its own canvas for performance isolation
- Material properties use `emissive` for glow effects without expensive bloom
- Geometry detail levels balanced for smooth interaction

### Update Frequency
- Default poll interval: 5 seconds
- Adjust in `useRealtimeDashboard()` hook:
```typescript
const interval = setInterval(() => {
  fetchMetrics();
}, 5000); // Change this value
```

### Browser Compatibility
- Requires WebGL support
- Tested on Chrome, Firefox, Edge, Safari
- Falls back to static view on unsupported browsers

## Troubleshooting

### Charts Not Rendering
1. Check browser console for WebGL errors
2. Verify Three.js and dependencies are installed
3. Ensure GPU hardware acceleration is enabled

### Performance Issues
1. Reduce number of particles in scatter plot
2. Lower animation frame rate by adjusting autoRotateSpeed
3. Disable connection lines in scatter plot for fewer draw calls

### Data Not Updating
1. Check Network tab for API calls to `/api/dashboard/metrics`
2. Verify hook is mounted in component tree
3. Check console for fetch errors

## Future Enhancements

### Planned Features
- WebSocket real-time updates (replace polling)
- Interactive annotations on data points
- Export visualizations as images
- Comparison mode (year-over-year, territory-based)
- Heatmap visualization for team performance
- 3D geographic sales map
- Custom drill-down on data points

### Performance Improvements
- Server-side data aggregation
- Redis caching for frequently accessed metrics
- Lazy loading of 3D canvases
- Dynamic quality adjustment based on device

## Files Reference

```
src/
├── components/dashboard/
│   ├── 3d-revenue-chart.tsx           # Revenue bars visualization
│   ├── 3d-pipeline-funnel.tsx         # Pipeline funnel visualization
│   ├── 3d-deals-scatter.tsx           # Deals scatter plot
│   └── dashboard-with-3d.tsx          # Wrapper component with real-time hook
├── lib/hooks/
│   └── use-realtime-dashboard.ts      # Real-time data fetching hook
└── app/api/dashboard/
    └── metrics/route.ts               # API endpoint for dashboard data
```

## Support

For issues or questions about the 3D dashboard:
1. Check browser console for errors
2. Verify Three.js WebGL support
3. Review data format in API endpoint
4. Test with sample data in `useRealtimeDashboard()` hook
