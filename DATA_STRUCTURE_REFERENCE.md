# Data Structure Reference

## Component Data Props

### MetricCard
```typescript
interface MetricCardProps {
  title: string;
  value?: string | number;  // e.g., "$428,750"
  change?: {
    value: string;          // e.g., "+12.5%"
    isPositive: boolean;
  };
  icon: LucideIcon;         // Icon from lucide-react
  iconBg?: string;          // e.g., "bg-blue-50"
}
```

**Example:**
```tsx
<MetricCard
  title="Revenue"
  value="$428,750"
  change={{ value: "+12.5%", isPositive: true }}
  icon={DollarSign}
  iconBg="bg-blue-50"
/>
```

---

### RevenueChart
```typescript
interface RevenueChartData {
  month: string;        // e.g., "Jan", "Feb", "Mar"
  revenue: number;      // e.g., 320000
  previous: number;     // e.g., 280000
}

// Props:
{ data?: RevenueChartData[] }
```

**Example:**
```tsx
<RevenueChart
  data={[
    { month: "Jan", revenue: 320000, previous: 280000 },
    { month: "Feb", revenue: 350000, previous: 310000 },
    { month: "Mar", revenue: 380000, previous: 340000 },
    // ... 6 months total
  ]}
/>
```

---

### DealsStageChart
```typescript
interface StageData {
  stage: string;        // e.g., "Prospecting"
  count: number;        // e.g., 28
  color: string;        // e.g., "#93c5fd"
}

// Props:
{ data?: StageData[] }
```

**Example:**
```tsx
<DealsStageChart
  data={[
    { stage: "Prospecting", count: 28, color: "#93c5fd" },
    { stage: "Qualification", count: 19, color: "#60a5fa" },
    { stage: "Proposal", count: 14, color: "#3b82f6" },
    { stage: "Negotiation", count: 8, color: "#2563eb" },
    { stage: "Closed Won", count: 27, color: "#1d4ed8" },
  ]}
/>
```

---

### TasksWidget
```typescript
interface Task {
  id: string;
  title: string;
  status: "Done" | "Today" | "Tomorrow";
  statusColor: string;  // CSS class: "bg-green-100 text-green-700"
}

// Props:
{ tasks?: Task[] }
```

**Example:**
```tsx
<TasksWidget
  tasks={[
    {
      id: "1",
      title: "Send proposal to Acme Tech",
      status: "Done",
      statusColor: "bg-green-100 text-green-700"
    },
    {
      id: "2",
      title: "Follow up with Nova Foods",
      status: "Today",
      statusColor: "bg-blue-100 text-blue-700"
    },
    {
      id: "3",
      title: "Review contract",
      status: "Tomorrow",
      statusColor: "bg-gray-100 text-gray-700"
    },
  ]}
/>
```

---

### RecentDealsTable
```typescript
interface Deal {
  id: string;
  name: string;              // e.g., "Enterprise CRM"
  company: string;           // e.g., "Acme Tech"
  value: string;             // e.g., "$52,000"
  stage: string;             // e.g., "Negotiation"
  stageColor: string;        // CSS class: "bg-orange-100 text-orange-700"
  owner: {
    name: string;            // e.g., "John Doe"
    avatar?: string;
  };
}

// Props:
{ deals?: Deal[] }
```

**Example:**
```tsx
<RecentDealsTable
  deals={[
    {
      id: "1",
      name: "Enterprise CRM",
      company: "Acme Tech",
      value: "$52,000",
      stage: "Negotiation",
      stageColor: "bg-orange-100 text-orange-700",
      owner: { name: "John Doe" }
    },
    {
      id: "2",
      name: "Support Platform",
      company: "Nova Foods",
      value: "$34,500",
      stage: "Proposal",
      stageColor: "bg-purple-100 text-purple-700",
      owner: { name: "Jane Smith" }
    },
  ]}
/>
```

---

### DealsPipeline
```typescript
interface Deal {
  id: string;
  company: string;
  value: string;             // e.g., "$38,900"
  owner: { name: string; avatar?: string };
  logo?: string;
}

interface Stage {
  id: string;
  name: string;              // e.g., "Prospecting (6)"
  count: number;             // e.g., 6
  totalValue: string;        // e.g., "$168,000"
  deals: Deal[];
}

// Props:
{ stages?: Stage[] }
```

**Example:**
```tsx
<DealsPipeline
  stages={[
    {
      id: "prospecting",
      name: "Prospecting (6)",
      count: 6,
      totalValue: "$168,000",
      deals: [
        {
          id: "1",
          company: "Nova Retail",
          value: "$38,900",
          owner: { name: "Sarah Connor" }
        },
        {
          id: "2",
          company: "Summit Logistics",
          value: "$42,000",
          owner: { name: "John Smith" }
        },
        // ... more deals
      ]
    },
    {
      id: "qualification",
      name: "Qualification (5)",
      // ... stage data
    },
    // ... more stages
  ]}
/>
```

---

### DashboardView (Complete)
```typescript
interface DashboardMetrics {
  revenue?: { value: string; change?: string };
  dealsWon?: { value: string; change?: string };
  newClients?: { value: string; change?: string };
  winRate?: { value: string; change?: string };
}

interface DashboardCharts {
  revenueData?: Array<{ month: string; revenue: number; previous: number }>;
  stagesData?: Array<{ stage: string; count: number; color: string }>;
}

interface TaskItem {
  id: string;
  title: string;
  status: "Done" | "Today" | "Tomorrow";
  statusColor: string;
}

interface DealItem {
  id: string;
  name: string;
  company: string;
  value: string;
  stage: string;
  stageColor: string;
  owner: { name: string; avatar?: string };
}

// Props:
{
  role: Role;
  data?: DashboardDataMap;
  notifications?: DashboardNotification[];
  metrics?: DashboardMetrics;
  charts?: DashboardCharts;
  tasks?: TaskItem[];
  deals?: DealItem[];
}
```

**Complete Example:**
```tsx
<DashboardView
  role={role}
  data={data}
  notifications={notifications}
  metrics={{
    revenue: { value: "$428,750", change: "+12.5%" },
    dealsWon: { value: "27", change: "+2.7%" },
    newClients: { value: "14", change: "+6.7%" },
    winRate: { value: "37.5%", change: "+3.8%" }
  }}
  charts={{
    revenueData: [
      { month: "Jan", revenue: 320000, previous: 280000 },
      { month: "Feb", revenue: 350000, previous: 310000 },
      // ... 6 months total
    ],
    stagesData: [
      { stage: "Prospecting", count: 28, color: "#93c5fd" },
      { stage: "Qualification", count: 19, color: "#60a5fa" },
      // ... all stages
    ]
  }}
  tasks={[
    {
      id: "1",
      title: "Send proposal to Acme Tech",
      status: "Done",
      statusColor: "bg-green-100 text-green-700"
    },
    // ... more tasks
  ]}
  deals={[
    {
      id: "1",
      name: "Enterprise CRM",
      company: "Acme Tech",
      value: "$52,000",
      stage: "Negotiation",
      stageColor: "bg-orange-100 text-orange-700",
      owner: { name: "John Doe" }
    },
    // ... more deals
  ]}
/>
```

---

### ClientDetailView
```typescript
interface Client {
  id: string;
  company: string;
  status: string;            // e.g., "Active", "Pending"
  services: string[];        // e.g., ["Consulting", "Development"]
  email?: string;
  phone?: string;
  website?: string;
  location?: string;
  since?: string;            // e.g., "Apr 2024"
}

interface Interaction {
  id: string;
  type: "email" | "call" | "meeting" | "note";
  title: string;             // e.g., "Email - Proposal Sent"
  description: string;       // Brief summary
  date: string;              // e.g., "Jun 18, 2024"
  participants?: string[];
}

// Props:
{
  client: Client;
  interactions?: Interaction[];
  deals?: any[];             // Same as DealItem[]
  tasks?: any[];             // Same as TaskItem[]
}
```

**Example:**
```tsx
<ClientDetailView
  client={{
    id: "1",
    company: "Acme Tech",
    status: "Active",
    services: ["Consulting", "Development"],
    email: "contact@acmetech.com",
    phone: "+1 (415) 555-0186",
    website: "www.acmetech.com",
    location: "San Francisco, CA, USA",
    since: "Apr 2024"
  }}
  interactions={[
    {
      id: "1",
      type: "email",
      title: "Email - Proposal Sent",
      description: "Sent initial proposal for CRM implementation.",
      date: "Jun 18, 2024",
      participants: ["Lisa Brooks"]
    },
    {
      id: "2",
      type: "call",
      title: "Call - Discovery Discussion",
      description: "Discussed client needs and pain points.",
      date: "Jun 12, 2024",
      participants: ["John Anderson"]
    },
    // ... more interactions
  ]}
  deals={[...]}
  tasks={[...]}
/>
```

---

## Color Classes Reference

### Status Colors
```css
/* Success / Done */
"bg-green-100 text-green-700"

/* Information / Today */
"bg-blue-100 text-blue-700"

/* Warning / Tomorrow */
"bg-yellow-100 text-yellow-700"

/* Alternative / Pending */
"bg-gray-100 text-gray-700"

/* Negotiation */
"bg-orange-100 text-orange-700"

/* Proposal */
"bg-purple-100 text-purple-700"

/* Urgent */
"bg-red-100 text-red-700"
```

### Icon Background Classes
```css
"bg-blue-50"      /* For Revenue */
"bg-purple-50"    /* For Deals Won */
"bg-green-50"     /* For Clients */
"bg-orange-50"    /* For Win Rate */
```

---

## Empty States

All components display user-friendly messages when data is empty:

| Component | Empty Message |
|-----------|---------------|
| MetricCard | "No data available" |
| RevenueChart | "No data available" |
| DealsStageChart | "No data available" |
| TasksWidget | "No tasks available" |
| RecentDealsTable | "No deals available" |
| DealsPipeline | "No deals data available" |
| ClientDetailView | "No interactions/notes/deals" |

---

## Key Points

1. **All data is optional** - Components render empty states gracefully
2. **String formatting** - Values like "$X,XXX" should be formatted strings
3. **CSS classes** - Status colors use Tailwind CSS utility classes
4. **Dates** - Should be human-readable format (e.g., "Jun 18, 2024")
5. **Counts** - Stage names include counts (e.g., "Prospecting (6)")
6. **Colors for stages** - Use hex or Tailwind color values

---

## Tips for Integration

1. **Format numbers with commas** when displaying as strings
2. **Use consistent date format** across all displays
3. **Calculate percentages** at API level for change indicators
4. **Include owner names** for deals and tasks (required for display)
5. **Use proper stage terminology** matching your business domain
6. **Ensure all required props** are provided, even if empty arrays

