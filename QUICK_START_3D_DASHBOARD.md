# 3D Dashboard - Quick Start Guide

## 🚀 Get Started in 2 Minutes

### 1. Start the Dev Server
```bash
npm run dev
```
Server runs at `http://localhost:3000`

### 2. Navigate to Dashboard
1. Log in with your credentials
2. Click **Dashboard** in sidebar
3. Scroll down to see **3D Visualizations**

### 3. Interact with Charts
- **Rotate**: Click and drag on any 3D chart
- **Zoom**: Mouse wheel scroll
- **Pan**: Right-click and drag (or Cmd+click on Mac)

---

## 📊 What You See

### Three 3D Charts Auto-Update Every 5 Seconds

#### 1. **3D Revenue Bars** (Top Left)
- Blue bars = Revenue increasing
- Bars auto-rotate smoothly
- Hover to see exact values

#### 2. **3D Pipeline Funnel** (Top Right)
- Cone gets narrower as deals progress
- Each stage has different color
- Shows deal count at each stage

#### 3. **3D Deals Scatter** (Full Width)
- 15 animated particles = 15 deals
- Each particle moves independently
- Particles connected to center point

---

## 🎨 Customize It

### Change Update Speed
Edit `src/lib/hooks/use-realtime-dashboard.ts`:
```typescript
}, 5000); // Change to 10000 for 10 seconds, etc
```

### Change Colors
Edit individual chart files:
- `src/components/dashboard/3d-revenue-chart.tsx`
- `src/components/dashboard/3d-pipeline-funnel.tsx`
- `src/components/dashboard/3d-deals-scatter.tsx`

Look for color hex codes like `#3b82f6` and change them.

### Speed Up/Slow Down Animations
In each chart, find `autoRotateSpeed={3}` and adjust:
```typescript
<OrbitControls autoRotate autoRotateSpeed={2} /> // Slower
<OrbitControls autoRotate autoRotateSpeed={5} /> // Faster
```

---

## 🔌 Connect Real Data

### Option 1: Database Query
In `src/app/api/dashboard/metrics/route.ts`, replace mock data:

**Before (Mock Data):**
```typescript
const revenueData = months.map((month, i) => ({
  month,
  revenue: 30000 + Math.sin(timestamp / 5000 + i) * 20000,
  previous: 28000 + Math.sin(timestamp / 6000 + i) * 15000,
}));
```

**After (Real Data):**
```typescript
const revenueData = await db.monthlyRevenue.findMany({
  where: { date: { gte: sixMonthsAgo } },
  orderBy: { date: 'asc' },
  select: { month: true, revenue: true, previous: true },
});
```

### Option 2: External API
```typescript
const response = await fetch('https://your-api.com/metrics');
const realData = await response.json();
return NextResponse.json(realData);
```

### Option 3: WebSocket (Real-Time)
In `src/lib/hooks/use-realtime-dashboard.ts`:
```typescript
useEffect(() => {
  const socket = io('/dashboard');
  socket.on('metrics', (data) => {
    setMetrics(data.metrics);
    setRevenueData(data.revenueData);
    // ... update other state
  });
  return () => socket.disconnect();
}, []);
```

---

## 🐛 Troubleshooting

### Charts Not Visible?
1. Open browser DevTools (F12)
2. Check Console for errors
3. Try a different browser (Chrome recommended)

### Data Not Updating?
1. Open DevTools Network tab
2. Look for requests to `/api/dashboard/metrics`
3. If missing, check: Is polling happening? Any fetch errors?

### Performance Slow?
1. Close other browser tabs
2. Try reducing chart rotation speed
3. Check GPU drivers are up to date

### "WebGL not supported"?
- Use Chrome, Firefox, or Edge
- Enable hardware acceleration in browser settings

---

## 📁 Important Files

| File | What it does |
|------|-------------|
| `3d-revenue-chart.tsx` | 3D bar chart |
| `3d-pipeline-funnel.tsx` | 3D funnel |
| `3d-deals-scatter.tsx` | 3D particle plot |
| `use-realtime-dashboard.ts` | Fetches data every 5s |
| `/api/dashboard/metrics/route.ts` | Generates/returns data |
| `dashboard-view.tsx` | Main layout |

---

## 🔧 Build & Deploy

### Development
```bash
npm run dev
```

### Production Build
```bash
npm run build
npm start
```

### Deploy to Vercel (Recommended for Next.js)
```bash
npm install -g vercel
vercel
```

---

## 📚 Learn More

For detailed docs, see:
- `3D_DASHBOARD_GUIDE.md` - Complete feature guide
- `DASHBOARD_ARCHITECTURE.md` - System design & data flow
- Three.js Docs: https://threejs.org/docs/
- React Three Fiber: https://docs.pmnd.rs/react-three-fiber/

---

## ✅ You're All Set!

The 3D dashboard is live and updating every 5 seconds. 

**Next steps:**
1. ✅ Verify charts are rendering
2. ✅ Check data is updating
3. ✅ Customize colors/speed if desired
4. ✅ Connect to real database
5. ✅ Deploy to production

Happy dashboarding! 🎉
