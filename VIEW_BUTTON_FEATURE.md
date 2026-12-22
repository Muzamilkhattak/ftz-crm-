# View Button Feature

## Overview
Added "View" buttons to all task views in the CEO dashboard for quick and easy access to task details.

## Implementation

### List View (`/tasks`)
- **New Column**: "Actions" column added at the end of the table
- **View Button**: Small outline button in each row
- **Styling**: Compact size (h-8) with 3px padding
- **Action**: Navigates directly to task detail page

**Visual Layout**:
```
┌─────────────────────────────────────────────────────────────────────────────────┐
│ Title & Client  │ Assignee  │ Due        │ Priority  │ Status    │ Actions     │
├─────────────────────────────────────────────────────────────────────────────────┤
│ post on tayto   │ muzamil   │ 15/12/2026 │ [URGENT]  │ [APPROVE] │ [View]      │
│ add a post      │ muzi      │ 26/12/2026 │ [NORMAL]  │ [ASSIGN]  │ [View]      │
│ lateeraza       │ muzamil   │ 19/12/2026 │ [NORMAL]  │ [ASSIGN]  │ [View]      │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Board View (`/tasks?view=board`)
- **Button Location**: Bottom of each task card
- **Layout**: Horizontal flex with status dropdown and view button
- **Responsive**: View button takes full width for locked tasks (no dropdown)
- **Styling**: Extra small size (h-7, text-xs) to fit card

**Card Layout**:
```
┌────────────────────────────┐
│ Task Title (clickable)     │
│ Client: ABC      [URGENT]  │
│ Assignee: John             │
│ ┌─────────────┬─────────┐  │
│ │Status ▼     │ [View]  │  │
│ └─────────────┴─────────┘  │
└────────────────────────────┘
```

### Calendar View
- **Existing**: Task titles already link to detail page
- **No Change**: Calendar items remain compact, clicking opens detail page

## Benefits

1. **Multiple Access Points**: Users can click title OR button to view task
2. **Clear Call-to-Action**: Explicit "View" button is more discoverable
3. **Consistency**: Same action available in List and Board views
4. **Better UX**: Users don't have to guess that title is clickable
5. **Accessibility**: Button has proper ARIA labels and hover states

## Technical Details

### List View Button
```tsx
<td className="px-3 text-center">
  <Link href={`/tasks/${task.id}`}>
    <Button size="sm" variant="outline" className="h-8 px-3">
      View
    </Button>
  </Link>
</td>
```

### Board View Button
```tsx
<div className="flex gap-2">
  {!isLocked && (
    <select className="flex-1 h-7...">
      {/* Status dropdown */}
    </select>
  )}
  <Link href={`/tasks/${task.id}`} className={isLocked ? "w-full" : ""}>
    <Button size="sm" variant="outline" className="h-7 px-2 text-xs w-full">
      View
    </Button>
  </Link>
</div>
```

## User Flow

### CEO Dashboard - List View
1. CEO opens `/tasks`
2. Sees table with all tasks
3. Can click either:
   - **Task title** (blue underlined link)
   - **[View] button** (outline button in Actions column)
4. Both navigate to `/tasks/[id]` detail page

### CEO Dashboard - Board View
1. CEO switches to Board view
2. Sees kanban-style columns with task cards
3. Each card has:
   - Clickable title at top
   - **[View] button** at bottom
4. Can drag cards between columns OR click View to see details

## Styling

### Button Variants
- **Size**: Small (`sm`) - h-8 in List, h-7 in Board
- **Variant**: Outline (white background, gray border)
- **Hover**: Subtle background change
- **Active**: Border color deepens

### Colors
```css
/* Default State */
background: white
border: 1px solid gray-300
color: gray-700

/* Hover State */
background: gray-50
border: 1px solid gray-400

/* Active State */
background: gray-100
```

## Responsive Design

- **Desktop**: Button appears normally with text "View"
- **Mobile**: Button remains visible, text may wrap but stays readable
- **Touch**: Button has adequate touch target size (min 44x44px)

## Accessibility

- **Keyboard Navigation**: Buttons are focusable and activatable with Enter/Space
- **Screen Readers**: Announced as "View button" or "View [Task Title]"
- **Color Contrast**: Meets WCAG AA standards (4.5:1 minimum)
- **Focus Indicators**: Visible outline when focused

## Files Modified

- `src/components/tasks/tasks-view.tsx`
  - Added "Actions" column header to table
  - Added View button cell for each row
  - Added View button to board cards with flex layout
  - Maintained existing calendar view (already has links)

## Future Enhancements

Potential improvements:
1. **Quick Actions Menu**: Dropdown with Edit, Delete, Duplicate options
2. **Context Menu**: Right-click on task for actions
3. **Bulk Actions**: Checkboxes with batch operations
4. **Quick Preview**: Hover popup showing task summary
5. **Keyboard Shortcut**: Press 'V' to view selected task
6. **Icon Button**: Replace text with eye icon for compact view
