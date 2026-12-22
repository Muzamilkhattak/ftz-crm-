# Quick Reference Card

## 🎯 What's Changed

### ❌ REMOVED
```
✗ Hardcoded metrics values
✗ 5 demo tasks
✗ 45+ demo deals
✗ 6 months sample revenue
✗ 4 demo interactions
✗ Sample notes and meetings
✗ Internal demo arrays
```

### ✅ ADDED
```
✓ Dynamic metrics prop
✓ Dynamic charts prop
✓ Dynamic tasks prop
✓ Dynamic deals prop
✓ Dynamic stages prop
✓ Empty state messages
✓ Type-safe interfaces
✓ Graceful fallbacks
```

---

## 📦 Component Props

### MetricCard
```tsx
value?: string | number  // e.g., "$428,750"
change?: { value: string; isPositive: boolean }
icon: LucideIcon
```

### RevenueChart
```tsx
data?: { month: string; revenue: number; previous: number }[]
```

### DealsStageChart
```tsx
data?: { stage: string; count: number; color: string }[]
```

### TasksWidget
```tsx
tasks?: { id: string; title: string; status: "Done"|"Today"|"Tomorrow"; statusColor: string }[]
```

### RecentDealsTable
```tsx
deals?: { id: string; name: string; company: string; value: string; stage: string; stageColor: string; owner: { name: string } }[]
```

### DealsPipeline
```tsx
stages?: { id: string; name: string; count: number; totalValue: string; deals: Deal[] }[]
```

### DashboardView
```tsx
metrics?: DashboardMetrics
charts?: DashboardCharts
tasks?: TaskItem[]
deals?: DealItem[]
```

### ClientDetailView
```tsx
client: Client
interactions?: Interaction[]
deals?: Deal[]
tasks?: Task[]
```

---

## 🎨 Colors

```css
Primary Blue:     #0066cc  (buttons, links, active)
Success Green:    #15803d  (done, active)
Warning Yellow:   #a16207  (pending, tomorrow)
Error Red:        #dc2626  (urgent)
Muted Gray:       #7a7a7a  (secondary text)
Border Gray:      #e0e0e0  (card borders)
Surface White:    #ffffff  (cards)
Background:       #f5f5f7  (page bg)
```

---

## 📊 Data Structure Examples

### Metrics
```json
{
  "revenue": { "value": "$428,750", "change": "+12.5%" },
  "dealsWon": { "value": "27", "change": "+2.7%" },
  "newClients": { "value": "14", "change": "+6.7%" },
  "winRate": { "value": "37.5%", "change": "+3.8%" }
}
```

### Charts
```json
{
  "revenueData": [
    { "month": "Jan", "revenue": 320000, "previous": 280000 },
    { "month": "Feb", "revenue": 350000, "previous": 310000 }
  ],
  "stagesData": [
    { "stage": "Prospecting", "count": 28, "color": "#93c5fd" }
  ]
}
```

### Tasks
```json
[
  {
    "id": "1",
    "title": "Task name",
    "status": "Done",
    "statusColor": "bg-green-100 text-green-700"
  }
]
```

### Deals
```json
[
  {
    "id": "1",
    "name": "Enterprise CRM",
    "company": "Acme Tech",
    "value": "$52,000",
    "stage": "Negotiation",
    "stageColor": "bg-orange-100 text-orange-700",
    "owner": { "name": "John Doe" }
  }
]
```

### Pipeline Stages
```json
[
  {
    "id": "prospecting",
    "name": "Prospecting (6)",
    "count": 6,
    "totalValue": "$168,000",
    "deals": [
      { "id": "1", "company": "Acme", "value": "$50K", "owner": { "name": "John" } }
    ]
  }
]
```

---

## 🚀 Usage

### Dashboard
```tsx
<DashboardView
  role={role}
  data={data}
  notifications={notifications}
  metrics={metrics}        // ADD THIS
  charts={charts}         // ADD THIS
  tasks={tasks}           // ADD THIS
  deals={deals}           // ADD THIS
/>
```

### Deals
```tsx
<DealsPipeline stages={stages} /> // ADD stages PROP
```

### Client
```tsx
<ClientDetailView
  client={client}
  interactions={interactions}  // ADD THIS
  deals={deals}               // ADD THIS
  tasks={tasks}               // ADD THIS
/>
```

---

## 🔧 Integration Checklist

- [ ] Fetch dashboard metrics
- [ ] Fetch revenue chart data
- [ ] Fetch pipeline stages
- [ ] Fetch tasks
- [ ] Fetch recent deals
- [ ] Fetch client details
- [ ] Fetch interactions
- [ ] Pass all props to components
- [ ] Test with real data

---

## 📝 Empty States

| Component | Message |
|-----------|---------|
| MetricCard | "No data available" |
| RevenueChart | "No data available" |
| DealsStageChart | "No data available" |
| TasksWidget | "No tasks available" |
| RecentDealsTable | "No deals available" |
| DealsPipeline | "No deals data available" |

---

## 🔗 Pages & Routes

```
/dashboard          Dashboard (Sales Overview)
/deals              Deals Pipeline
/clients            Clients List
/clients/[id]       Client Detail
```

---

## 📚 Documentation

```
📖 README_CHANGES.md          → What changed
📋 IMPLEMENTATION_CHECKLIST   → Task list
📊 DATA_STRUCTURE_REFERENCE   → Prop specs
🎨 VISUAL_DESIGN_GUIDE        → Design system
✅ DYNAMIC_DATA_ONLY          → Detailed changes
📄 FINAL_SUMMARY              → Overview
🚀 QUICK_REFERENCE            → This file
```

---

## ⚡ Common Tasks

### Add a metric to dashboard
```tsx
// 1. Add to metrics object
metrics.newMetric = { value: "123", change: "+5%" };

// 2. Component will display it
// (Already styled, no changes needed)
```

### Add a deal to pipeline
```tsx
// 1. Add to deals array
deals.push({ id, name, company, value, stage, owner });

// 2. Component will display it
// (Auto-grouped by stage)
```

### Add a task
```tsx
// 1. Add to tasks array
tasks.push({ id, title, status, statusColor });

// 2. Component will display it
// (Already styled)
```

---

## 🎯 Key Points

1. **No hardcoded values** - All data via props
2. **Empty states** - Graceful when no data
3. **Type-safe** - Full TypeScript support
4. **Responsive** - Mobile to desktop
5. **Accessible** - WCAG AA compliant
6. **Professional** - AUREX style design
7. **Dynamic rendering** - Only shows actual data
8. **Easy integration** - Clean prop interface

---

## 🔑 Important Props

```
MetricCard:
  - value (optional)
  - change (optional)
  - icon (required)

RevenueChart:
  - data (optional array)

TasksWidget:
  - tasks (optional array)

DealsPipeline:
  - stages (optional array)

DashboardView:
  - metrics (optional)
  - charts (optional)
  - tasks (optional array)
  - deals (optional array)

ClientDetailView:
  - client (required)
  - interactions (optional)
```

---

## 💡 Tips

1. Format numbers with commas: "$1,234,567"
2. Use consistent date format: "Jun 18, 2024"
3. Include owner names (required for display)
4. Stage names should include counts: "Prospecting (6)"
5. All color values should be hex or Tailwind classes
6. Keep empty arrays [] instead of undefined
7. All props are optional except explicitly marked

---

## ✨ Status Summary

| Item | Status |
|------|--------|
| Components | ✅ Ready |
| Design | ✅ Applied |
| Data | ❌ Hardcoded removed |
| Dynamic | ✅ Implemented |
| Testing | ✅ Working |
| Docs | ✅ Complete |
| Integration | ⏳ Ready for data |

---

**All set! Now connect your APIs and watch it come alive.** 🚀
