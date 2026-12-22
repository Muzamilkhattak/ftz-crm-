# Task Management System

## Overview

This document describes the comprehensive task management system built into the CRM, with features for task assignment, real-time notifications, task tracking, and member collaboration.

## Features

### 1. **My Tasks Page** (`/tasks/my-tasks`)
Members can view all tasks assigned to them or tasks they need to review.

**Sections:**
- **Assigned Tasks**: Tasks where the user is the assignee
- **Tasks for Review**: Tasks where the user is the reviewer

**Filters:**
- All Tasks
- Pending (Draft, Assigned)
- In Progress
- Submitted (In Review)
- Approved
- Rejected (Changes Requested)

### 2. **Task Status & Priority Badges**
Every task displays:
- **Status**: Visual badge with color coding
  - 🟨 Pending (Yellow) - Not yet started
  - 🔵 In Progress (Blue) - Being worked on
  - 🟣 Submitted (Purple) - Awaiting review
  - 🟢 Approved (Green) - Completed
  - 🔴 Rejected (Red) - Changes needed
  - ⚫ Paused (Gray) - On hold

- **Priority**: Color-coded ring indicator
  - 🟩 Low (Green)
  - 🟨 Medium (Yellow)
  - 🟧 High (Orange)
  - 🟥 Urgent (Red)

### 3. **Task Detail Modal**
Click any task to open a detailed view showing:
- Task title and description
- Status and priority
- Assigned member
- Reviewer
- Due date with overdue indicator
- Client information
- Task comments and history
- Comment input for collaboration

**Available Actions:**
- **For Assignees**: "Submit for Review" button
- **For Reviewers**: "Approve" or "Request Changes" buttons
- **For All**: View comments and add new comments

### 4. **Real-Time Notifications**
Notifications are sent to relevant users when:
- Task is assigned to them
- Task is submitted for their review
- Task is approved/rejected
- Task becomes overdue
- New comments are added

**Notification Types:**
- **Sound Alert**: Subtle audio notification
- **Browser Notification**: Desktop popup (with permission)
- **In-App Toast**: Message in the UI
- **In-App Bell Icon**: Shows unread count

### 5. **Notification Center**
Bell icon in the app header showing:
- Unread notification count (badge)
- List of all notifications
- Quick navigation to task links
- Mark as read functionality
- Mark all as read option

### 6. **Task Status Transitions**

Valid state transitions:

```
DRAFT → ASSIGNED
ASSIGNED → IN_PROGRESS or back to DRAFT
IN_PROGRESS → IN_REVIEW or back to ASSIGNED
IN_REVIEW → APPROVED or CHANGES_REQUESTED
CHANGES_REQUESTED → IN_REVIEW or back to ASSIGNED
APPROVED (final state)
```

## Database Schema

### Task Statuses
- `DRAFT` - Initial creation state
- `ASSIGNED` - Assigned to a member
- `IN_PROGRESS` - Member is working on it
- `IN_REVIEW` - Awaiting reviewer approval
- `CHANGES_REQUESTED` - Reviewer wants changes
- `APPROVED` - Task completed and approved
- `LOCKED` - Extension requested, waiting approval
- `CANCELLED` - Task cancelled

### Task Priorities
- `LOW` - Non-urgent
- `NORMAL` - Regular priority
- `HIGH` - Should be prioritized
- `URGENT` - Highest priority

### Notification Types
- `TASK_ASSIGNED` - Task assigned to user
- `TASK_SUBMITTED` - Task submitted for review
- `TASK_APPROVED` - Task was approved
- `TASK_REJECTED` - Changes requested
- `TASK_OVERDUE` - Task missed deadline

## API Endpoints

### Notifications

**Stream Real-Time Notifications**
```
GET /api/notifications/stream
```
Server-Sent Events (SSE) endpoint for real-time task notifications.

**Mark Notification as Read**
```
POST /api/notifications/{id}/read
```

**Mark All Notifications as Read**
```
POST /api/notifications/read-all
```

## Components

### TaskStatusBadge
Displays task status with icon and priority indicator.
```tsx
<TaskStatusBadge
  status="in_progress"
  priority="urgent"
  size="md"
/>
```

### MemberTaskList
Main task list component with filtering and grouping.
```tsx
<MemberTaskList
  tasks={tasks}
  currentUser={user}
  onTaskStatusChange={handleStatusChange}
  onAddComment={handleAddComment}
/>
```

### TaskDetailModal
Modal for viewing and interacting with task details.
```tsx
<TaskDetailModal
  task={task}
  isOpen={true}
  onClose={handleClose}
  currentUser={user}
  onStatusChange={handleStatusChange}
  onCommentAdd={handleAddComment}
/>
```

### NotificationCenter
Bell icon with notification dropdown.
```tsx
<NotificationCenter initialNotifications={notifications} />
```

## Hooks

### useNotifications
Hook for managing notifications:
```tsx
const {
  playSound,
  showBrowserNotification,
  showToastNotification,
  requestPermission,
  handleNotification,
} = useNotifications();
```

Automatically:
- Requests browser notification permission
- Sets up SSE connection
- Handles incoming notifications
- Plays sound alerts
- Shows browser popups

## Server Actions

### updateTaskStatus
Update task status with validation and notifications.
```tsx
await updateTaskStatus(taskId, 'IN_REVIEW');
```

### addTaskComment
Add a comment to a task.
```tsx
await addTaskComment(taskId, 'Great work so far!');
```

### getTaskDetail
Fetch full task details with access control.
```tsx
const task = await getTaskDetail(taskId);
```

## Notifications Setup

The system automatically sends notifications when:

1. **Task Assigned**
   - Recipient: Assignee
   - Action: User is assigned a new task

2. **Task Submitted**
   - Recipient: Reviewer
   - Action: Assignee submits task for review

3. **Task Approved**
   - Recipient: Assignee
   - Action: Reviewer approves the task

4. **Task Rejected**
   - Recipient: Assignee
   - Action: Reviewer requests changes

5. **Task Overdue**
   - Recipient: Assignee
   - Action: Due date has passed

## User Roles & Permissions

### Member
- View assigned tasks
- View tasks to review
- Update task status
- Add comments
- Request deadline extension
- Receive notifications

### Team Lead
- All member permissions
- View team member tasks
- Manage task reassignment (via manager/CEO)

### Manager
- All team lead permissions
- Create and assign tasks
- Modify deadlines
- Approve extensions

### CEO
- All manager permissions
- View all tasks
- Delete tasks
- Access audit logs

## Best Practices

1. **Keep Descriptions Clear**: Write clear task descriptions so members understand requirements.

2. **Set Realistic Due Dates**: Consider member workload when setting deadlines.

3. **Use Comments for Feedback**: Use task comments instead of emails for feedback trail.

4. **Review Regularly**: Managers should review submitted tasks promptly.

5. **Monitor Overdue Tasks**: Check overdue tasks regularly to unblock members.

6. **Enable Notifications**: Team members should enable browser notifications for instant alerts.

## Troubleshooting

### Notifications Not Appearing
- Check browser notification permissions
- Ensure JavaScript is enabled
- Check browser console for errors
- Verify SSE connection is active

### Sound Not Playing
- Check browser audio settings
- Verify autoplay is enabled
- Try a different browser

### Task Status Won't Change
- Check if status transition is valid
- Verify user permissions
- Try refreshing the page

## Future Enhancements

- Recurring task templates
- Task dependencies
- Time tracking
- Task analytics
- Email notifications
- Slack integration
- Mobile app
