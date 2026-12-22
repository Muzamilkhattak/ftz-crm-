# Task Color Scheme Documentation

## Overview
Color-coded badges have been added to all task views (List, Board, Calendar) to make status and priority instantly recognizable.

## Color Schemes

### Status Colors

| Status | Background | Text Color | Use Case |
|--------|-----------|-----------|----------|
| **DRAFT** | Slate (Light Gray) | Dark Slate | Task created but not assigned |
| **ASSIGNED** | Light Blue | Dark Blue | Task assigned to member |
| **IN_PROGRESS** | Light Cyan | Dark Cyan | Member actively working on task |
| **IN_REVIEW** | Light Purple | Dark Purple | Submitted and awaiting review |
| **CHANGES_REQUESTED** | Light Orange | Dark Orange | Reviewer requested changes |
| **APPROVED** | Light Green | Dark Green | Task approved/completed |
| **LOCKED** | Light Red | Dark Red | Task locked (deadline missed) |
| **CANCELLED** | Light Gray | Dark Gray | Task cancelled |

### Priority Colors

| Priority | Background | Text Color | Urgency Level |
|----------|-----------|-----------|---------------|
| **URGENT** | Light Red | Dark Red | Immediate attention required |
| **HIGH** | Light Orange | Dark Orange | Important, do soon |
| **NORMAL** | Light Blue | Dark Blue | Standard priority |
| **LOW** | Light Gray | Dark Gray | Can be done later |

## Visual Implementation

### List View (`/tasks`)
- **Priority Column**: Colored pill badges
- **Status Column**: Colored pill badges
- Hover effect on table rows (light gray background)

**Example**:
```
Title & Client    Assignee        Due          Priority        Status
post on tayto     muzamilkhan     15/12/2026   [RED] URGENT    [GREEN] APPROVED
add a post        muzi            26/12/2026   [BLUE] NORMAL   [BLUE] ASSIGNED
```

### Board View (`/tasks?view=board`)
- **Column Headers**: Colored with matching status colors
- **Column Background**: Light tinted backgrounds matching status
- **Task Cards**: Show priority badge on each card
- Drag and drop between columns

**Example**:
```
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│ [BLUE] ASSIGNED │  │ [CYAN] IN_PROG  │  │ [GREEN] APPROVED│
│      (3)        │  │      (2)        │  │      (5)        │
├─────────────────┤  ├─────────────────┤  ├─────────────────┤
│ Task Title      │  │ Task Title      │  │ Task Title      │
│ Client: ABC     │  │ Client: XYZ     │  │ Client: DEF     │
│ [ORANGE] HIGH   │  │ [RED] URGENT    │  │ [BLUE] NORMAL   │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

### Calendar View (`/tasks?view=calendar`)
- Each task shown as colored pill in calendar day
- Color represents task status
- Tooltip shows full details (title, status, priority)

**Example**:
```
┌────────────────┐
│ Mon         15 │
├────────────────┤
│ [GREEN]        │
│ Task completed │
│                │
│ [CYAN]         │
│ In progress    │
└────────────────┘
```

## CSS Classes Used

### Status Badge Classes
```css
/* DRAFT */
bg-slate-100 text-slate-700

/* ASSIGNED */
bg-blue-100 text-blue-700

/* IN_PROGRESS */
bg-cyan-100 text-cyan-700

/* IN_REVIEW */
bg-purple-100 text-purple-700

/* CHANGES_REQUESTED */
bg-orange-100 text-orange-700

/* APPROVED */
bg-green-100 text-green-700

/* LOCKED */
bg-red-100 text-red-700

/* CANCELLED */
bg-gray-100 text-gray-700
```

### Priority Badge Classes
```css
/* URGENT */
bg-red-100 text-red-800

/* HIGH */
bg-orange-100 text-orange-800

/* NORMAL */
bg-blue-100 text-blue-800

/* LOW */
bg-gray-100 text-gray-800
```

## Component Structure

### List View
```tsx
<td className="px-3">
  <span className={cn(
    "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium",
    // Status-based color classes
  )}>
    {task.status}
  </span>
</td>
```

### Board View
```tsx
// Column with colored header and background
<div className={cn(
  "flex flex-col rounded-[8px] border p-2.5",
  getColumnColor(status), // Light background
)}>
  <div className={getHeaderColor(status)}> // Dark text
    {label}
  </div>
</div>

// Card with priority badge
<span className={cn(
  "px-2 py-0.5 rounded-full text-xs font-medium",
  // Priority-based color classes
)}>
  {task.priority}
</span>
```

### Calendar View
```tsx
<Link className={cn(
  "block rounded px-1.5 py-1",
  // Status-based color classes
)}>
  {task.title}
</Link>
```

## Color Accessibility

All color combinations meet WCAG AA standards for contrast:
- Light backgrounds with dark text
- Minimum 4.5:1 contrast ratio
- Color is supplemented with text labels
- Shapes (pills/badges) provide additional visual cues

## Benefits

1. **Quick Visual Scanning**: Instantly spot urgent tasks or pending reviews
2. **Status at a Glance**: No need to read text to understand task state
3. **Consistent Across Views**: Same colors in List, Board, and Calendar
4. **Hierarchy Clear**: Red = Urgent/Issues, Green = Complete, Blue = In Progress
5. **Reduced Cognitive Load**: Colors follow common conventions (red = stop/urgent, green = go/done)

## Files Modified

- `src/components/tasks/tasks-view.tsx` - Added colors to all three views
  - List view: Colored badges for Status and Priority columns
  - Board view: Colored column headers and backgrounds, priority badges on cards
  - Calendar view: Colored task items

## Browser Compatibility

- Tailwind CSS classes work in all modern browsers
- Fallback: Text labels remain readable even if colors don't load
- No JavaScript required for colors (pure CSS)

## Future Enhancements

Potential improvements:
1. Custom color themes per client
2. User preference for color scheme (light/dark/high-contrast)
3. Color coding for assignees
4. Color intensity based on deadline proximity
5. Animated color transitions on status change
6. Exportable color legend for reports
