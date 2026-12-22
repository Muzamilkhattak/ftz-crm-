# Dashboard Architecture - Data Flow & System Design

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    CRM Dashboard Application                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │          Dashboard Page (Server Component)               │  │
│  │  File: src/app/dashboard/page.tsx                        │  │
│  │                                                           │  │
│  │  - Requires user authentication                          │  │
│  │  - Fetches initial data server-side                      │  │
│  │  - Wraps components with AppShell                        │  │
│  └──────────────────────────────────────────────────────────┘  │
│                              ↓                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │      DashboardView Component (Renders Layout)            │  │
│  │  File: src/components/dashboard/dashboard-view.tsx       │  │
│  │                                                           │  │
│  │  - Metric Cards Row                                      │  │
│  │  - 2D Charts Row (RevenueChart, DealsStageChart)         │  │
│  │  - 3D Charts Row (3D Visualizations)                     │  │
│  │  - Tasks & Onboarding Widgets                            │  │
│  │  - Recent Deals Table                                    │  │
│  │  - Notifications Widget                                  │  │
│  └──────────────────────────────────────────────────────────┘  │
│                              ↓                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │          3D Chart Components (Client)                    │  │
│  │                                                           │  │
│  │  ├─ Chart3DRevenue                                       │  │
│  │  │  File: 3d-revenue-chart.tsx                           │  │
│  │  │  Renders: 3D bar chart with animations                │  │
│  │  │                                                       │  │
│  │  ├─ Chart3DPipelineFunnel                                │  │
│  │  │  File: 3d-pipeline-funnel.tsx                         │  │
│  │  │  Renders: 3D cone funnel visualization                │  │
│  │  │                                                       │  │
│  │  └─ Chart3DDealsScatter                                  │  │
│  │     File: 3d-deals-scatter.tsx                           │  │
│  │     Renders: 3D particle scatter plot                    │  │
│  └──────────────────────────────────────────────────────────┘  │
│                              ↓                                   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
        ┌───────────────────────────────────────┐
        │  Real-Time Data Hook (Client)         │
        │  File: use-realtime-dashboard.ts      │
        │                                       │
        │  - Initializes with API fetch         │
        │  - Sets polling interval (5s)         │
        │  - Manages state updates              │
        │  - Handles loading states             │
        └───────────────────────────────────────┘
                        ↓
        ┌───────────────────────────────────────┐
        │  API Endpoint (Server)                 │
        │  File: /api/dashboard/metrics/route.ts│
        │                                       │
        │  - Generates dynamic data              │
        │  - Uses sine-wave oscillations         │
        │  - Returns JSON response               │
        │  - Ready for DB integration            │
        └───────────────────────────────────────┘
                        ↓
        ┌───────────────────────────────────────┐
        │  Response Data Structure               │
        │                                       │
        │  {                                    │
        │    timestamp: number,                 │
        │    metrics: {                         │
        │      revenue: { value, change },      │
        │      dealsWon: { value, change },     │
        │      newClients: { value, change },   │
        │      winRate: { value, change }       │
        │    },                                 │
        │    revenueData: [{month, revenue}],   │
        │    pipelineData: [{stage, count}],    │
        │    dealsData: [{id, value, ...}]      │
        │  }                                    │
        └───────────────────────────────────────┘
```

## Data Flow Timeline

### Initial Load (Page Mount)

```
1. User navigates to /dashboard
   ↓
2. Server-side page loads (page.tsx)
   - Authenticates user
   - Fetches initial dashboard data
   ↓
3. HTML rendered to client
   ↓
4. React hydration begins
   ↓
5. useRealtimeDashboard hook initializes
   ↓
6. Hook makes initial API call to /api/dashboard/metrics
   ↓
7. Data received and state updated
   ↓
8. 3D charts render with initial data
   ↓
9. Auto-rotate animations begin
```

### Real-Time Updates (Every 5 Seconds)

```
Poll Timer Tick (5000ms)
   ↓
Fetch /api/dashboard/metrics
   ↓
API generates new data based on timestamp
   ↓
JSON response returned to client
   ↓
Hook updates state with new metrics
   ↓
React re-renders affected components
   ↓
3D charts smoothly animate to new values
   ↓
Animations continue (orbit, rotation, particles)
```

## Component Hierarchy

```
Dashboard Layout
├── AppShell
│   ├── Navigation
│   ├── Sidebar
│   └── Main Content
│       └── DashboardView
│           ├── Header (Sales Overview)
│           ├── Metric Cards (4 cards)
│           │   ├── Revenue Card
│           │   ├── Deals Won Card
│           │   ├── New Clients Card
│           │   └── Win Rate Card
│           ├── 2D Charts Row
│           │   ├── RevenueChart (Recharts)
│           │   └── DealsStageChart (Recharts)
│           ├── 3D Charts Row
│           │   ├── Chart3DRevenue
│           │   │   └── Canvas (Three.js)
│           │   │       ├── Camera
│           │   │       ├── Lighting
│           │   │       ├── Bars (animated)
│           │   │       ├── Grid
│           │   │       └── OrbitControls
│           │   └── Chart3DPipelineFunnel
│           │       └── Canvas (Three.js)
│           │           ├── Camera
│           │           ├── Lighting
│           │           ├── Funnels (animated)
│           │           ├── Grid
│           │           └── OrbitControls
│           ├── 3D Deals Scatter (Full Width)
│           │   └── Canvas (Three.js)
│           │       ├── Camera
│           │       ├── Lighting
│           │       ├── Particles (animated)
│           │       ├── Connections (pulsing)
│           │       ├── Grid
│           │       └── OrbitControls
│           ├── Onboarding Widget
│           ├── Tasks Widget
│           ├── Recent Deals Table
│           └── Notifications Widget
```

## State Management

### useRealtimeDashboard Hook State

```typescript
// Metric values
metrics: {
  revenue: { value: string, change: string }
  dealsWon: { value: string, change: string }
  newClients: { value: string, change: string }
  winRate: { value: string, change: string }
}

// Chart data arrays
revenueData: Array<{
  month: string
  revenue: number
  previous: number
}>

pipelineData: Array<{
  stage: string
  count: number
  color: string
}>

dealsData: Array<{
  id: string
  name: string
  value: number
  probability: number
  daysInStage: number
  color: string
}>

// Loading state
isLoading: boolean
```

## API Endpoint Design

### Request
```
GET /api/dashboard/metrics
```

### Response
```json
{
  "timestamp": 1703000000000,
  "metrics": {
    "revenue": {
      "value": "$285K",
      "change": "+12.5%"
    },
    "dealsWon": {
      "value": "42",
      "change": "+8.2%"
    },
    "newClients": {
      "value": "18",
      "change": "+5.1%"
    },
    "winRate": {
      "value": "72.5%",
      "change": "+2.3%"
    }
  },
  "revenueData": [
    {
      "month": "Jan",
      "revenue": 45000,
      "previous": 42000
    },
    // ... more months
  ],
  "pipelineData": [
    {
      "stage": "Lead",
      "count": 45,
      "color": "#8b5cf6"
    },
    // ... more stages
  ],
  "dealsData": [
    {
      "id": "deal-0",
      "name": "Deal 1",
      "value": 50000,
      "probability": 65,
      "daysInStage": 25,
      "color": "#8b5cf6"
    },
    // ... more deals
  ]
}
```

## 3D Rendering Pipeline

### Canvas Initialization
```
Create Canvas Element
   ↓
Initialize Three.js Scene
   ↓
Add Camera (PerspectiveCamera)
   ↓
Add Lighting (AmbientLight + PointLights)
   ↓
Add Grid/Axes helpers
   ↓
Render Loop Begins (60 FPS)
```

### Animation Frame Update
```
useFrame Hook Triggered
   ↓
Update particle positions
   ↓
Rotate meshes
   ↓
Pulse materials/opacity
   ↓
Render frame to canvas
   ↓
Repeat at 60 FPS
```

## Data Synchronization

### Server-to-Client Flow

```
Database (or mock data generator)
   ↓
API Endpoint processes request
   ↓
Generates metrics using:
   - Current timestamp
   - Sine-wave oscillations
   - Mathematical transformations
   ↓
Returns JSON
   ↓
Client receives response
   ↓
Hook updates all state variables
   ↓
Components re-render with new data
   ↓
3D scenes smoothly interpolate to new values
```

## Performance Considerations

### Rendering Optimization
- **Canvas Isolation**: Each 3D chart runs independently
- **Geometry Efficiency**: Reuses materials and geometries
- **Draw Call Minimization**: Batches meshes where possible
- **Frame Rate**: Maintains 60 FPS on modern hardware

### Network Optimization
- **Polling Interval**: 5 seconds (configurable)
- **Data Compression**: JSON response is lightweight
- **Response Size**: ~2-3 KB per request
- **Network Requests**: ~12 requests per minute

### Memory Management
- **State Persistence**: Keeps last N data points
- **Garbage Collection**: Cleans up old geometries
- **WebGL Memory**: Limited by GPU VRAM

## Scalability Patterns

### For Large Datasets
1. Implement pagination in scatter plot
2. Use data aggregation on server
3. Add data filtering on client
4. Consider worker threads for calculations

### For Real-Time Updates
1. Replace polling with WebSocket
2. Use delta updates instead of full data
3. Implement server-sent events (SSE)
4. Add data deduplication

### For Multiple Instances
1. Implement Redis caching
2. Add server-side state management
3. Use message queues for updates
4. Implement conflict resolution

## Error Handling

### Client-Side
```typescript
// In useRealtimeDashboard hook
try {
  const response = await fetch('/api/dashboard/metrics');
  if (!response.ok) throw new Error('Failed to fetch metrics');
  const data = await response.json();
  // Update state...
} catch (error) {
  console.error('Error fetching dashboard metrics:', error);
  // Keep existing data or show fallback
}
```

### Server-Side
```typescript
// In /api/dashboard/metrics route
export async function GET(request: NextRequest) {
  try {
    // Generate data...
    return NextResponse.json({ ... });
  } catch (error) {
    console.error('Failed to fetch dashboard metrics:', error);
    return NextResponse.json(
      { error: 'Failed to fetch metrics' },
      { status: 500 }
    );
  }
}
```

## Future Architecture Enhancements

### WebSocket Integration
```
Client connects to WebSocket server
   ↓
Server maintains active connections
   ↓
Data changes trigger broadcast
   ↓
All clients receive updates instantly
   ↓
No polling overhead
```

### Real Database Integration
```
Request arrives at API endpoint
   ↓
Query database for metrics
   ↓
Aggregate data server-side
   ↓
Return computed results
   ↓
Client receives authoritative data
```

### Caching Layer
```
Request arrives at API endpoint
   ↓
Check Redis cache
   ↓
If hit: return cached data
   ↓
If miss: query database
   ↓
Store in Redis with TTL
   ↓
Return to client
```

---

This architecture provides a solid foundation for real-time 3D visualizations with scalability options for future growth.
