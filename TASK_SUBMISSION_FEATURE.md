# Task Submission & Status Management Feature

## Overview
This document describes the task submission feature and enhanced status management implemented for the CRM system.

## Features Implemented

### 1. Task Submission System
When a team member completes a task, they can now submit detailed work information before sending it for review.

#### Database Schema
- **New Table**: `TaskSubmission`
  - `id`: Unique identifier
  - `taskId`: Reference to task (one-to-one relationship)
  - `description`: Required text field for work description
  - `links`: Array of URLs (images, documents, websites, etc.)
  - `createdAt` / `updatedAt`: Timestamps

#### UI Components

##### TaskSubmissionModal (`src/components/tasks/task-submission-modal.tsx`)
- Opens when user clicks "Submit for Review"
- **Required Field**: Description of work completed
- **Optional Fields**: Multiple link inputs for:
  - Image URLs
  - Document links
  - Website references
  - Any other resources
- Features:
  - Add/remove link inputs dynamically
  - Form validation
  - Error handling
  - Loading states

##### TaskDetailModal Updates (`src/components/tasks/task-detail-modal.tsx`)
- Displays submission details in a green info box
- Shows:
  - Work description
  - All attached links (clickable, open in new tab)
- CEO/Manager can change task status via dropdown in header
- Confirmation dialog before status change

##### Individual Task Page Updates (`src/app/tasks/[id]/page.tsx`)
- Shows submission details if available
- CEO/Manager see status change dropdown and button
- All users see updated status in real-time

#### Backend Implementation

##### API Actions (`src/app/tasks/my-tasks/actions.ts`)

**`addTaskSubmission(taskId, data)`**
- Creates or updates submission details
- Validates assignee permission
- Filters empty links
- Returns submission record

**`updateTaskStatus(taskId, newStatus)`** - Enhanced
- **For Members**: Follows strict workflow transitions
  - ASSIGNED → IN_PROGRESS
  - IN_PROGRESS → IN_REVIEW
  - CHANGES_REQUESTED → IN_REVIEW
  - IN_REVIEW → APPROVED/CHANGES_REQUESTED (reviewer only)
  
- **For CEO/Manager**: Can change to ANY status
  - DRAFT
  - ASSIGNED
  - IN_PROGRESS
  - IN_REVIEW
  - CHANGES_REQUESTED
  - APPROVED
  - LOCKED
  - CANCELLED

- Creates audit event log
- Sends notifications to relevant users
- Notifies assignee when management changes status

##### Server Actions (`src/app/tasks/[id]/actions.ts`)

**`changeTaskStatusAction(formData)`** - New
- CEO/Manager only action
- Validates status is valid
- Updates task status
- Creates event log with "Changed by management" reason
- Notifies assignee automatically
- Revalidates page data

### 2. Notification System

#### Status Change Notifications
When CEO/Manager changes a task status:
- Assignee receives notification
- Notification includes:
  - Task title
  - New status
  - Link to task detail
  - Timestamp

#### Notification Types
- `TASK_STATUS_CHANGED`: When management updates status
- `TASK_SUBMITTED`: When task submitted for review
- `TASK_APPROVED`: When task approved
- `TASK_REJECTED`: When changes requested

### 3. Permissions & Access Control

#### Task Status Changes
- **Members**: Can only follow workflow (ASSIGNED → IN_PROGRESS → IN_REVIEW)
- **Team Leads**: Can review tasks from their team
- **Managers/CEO**: Can change task to any status at any time

#### Task Submissions
- Only the **assignee** can create/update submission details
- Everyone with access to the task can **view** submissions

#### Task Viewing
- Assignee can view their tasks
- Reviewer can view tasks assigned for their review
- CEO/Manager can view all tasks
- Team leads can view their team's tasks

### 4. User Experience Flow

#### Member Flow
1. Member receives assigned task (status: ASSIGNED)
2. Member clicks "Start task" → status becomes IN_PROGRESS
3. Member completes work
4. Member clicks "Submit for Review"
5. Modal opens requesting:
   - Description of work (required)
   - Links to deliverables (optional)
6. Member fills details and submits
7. Task status changes to IN_REVIEW
8. Reviewer is notified

#### Reviewer Flow
1. Receives notification of submitted task
2. Opens task detail
3. Sees submission details with:
   - Work description
   - All attached links
4. Reviews work
5. Can either:
   - Approve (status → APPROVED)
   - Request changes with new deadline (status → CHANGES_REQUESTED)

#### CEO/Manager Flow
1. Can view any task
2. Can change status directly via:
   - Dropdown in task detail modal (member tasks view)
   - Dropdown + button on task detail page
3. Status change triggers:
   - Audit event creation
   - Notification to assignee
   - Page refresh for all users

### 5. Real-Time Updates

#### Status Display
- Members see updated status immediately on:
  - Task list page (`/tasks/my-tasks`)
  - Task detail page (`/tasks/[id]`)
  - Task detail modal

#### Refresh Mechanism
- Server actions use `revalidatePath()` to refresh data
- Next.js automatically updates UI
- No manual page refresh needed

### 6. Audit Trail

Every status change creates an event log entry:
```typescript
TaskEvent {
  taskId: string
  actorId: string (who made the change)
  action: "STATUS_CHANGED_TO_[STATUS]"
  fromValue: string (previous status)
  toValue: string (new status)
  reason: string | null ("Changed by management" for CEO/Manager)
  createdAt: Date
}
```

## Files Modified/Created

### New Files
- `src/components/tasks/task-submission-modal.tsx` - Submission form modal
- `src/app/tasks/my-tasks/wrapper.tsx` - Client wrapper for actions
- `prisma/migrations/[timestamp]_add_task_submission/` - Database migration

### Modified Files
- `prisma/schema.prisma` - Added TaskSubmission model
- `src/components/tasks/task-detail-modal.tsx` - Added submission display & CEO controls
- `src/components/tasks/member-task-list.tsx` - Added submission handler
- `src/app/tasks/my-tasks/actions.ts` - Enhanced status change, added submission
- `src/app/tasks/my-tasks/page.tsx` - Include submission in queries
- `src/app/tasks/[id]/page.tsx` - Added CEO status controls & submission display
- `src/app/tasks/[id]/actions.ts` - Added changeTaskStatusAction
- `src/server/tasks/notifications.ts` - Fixed imports
- `src/components/notification-center.tsx` - Fixed imports
- `src/hooks/use-notifications.ts` - Fixed imports

## Testing Checklist

### Member Testing
- [ ] Can submit task with description and links
- [ ] Can see own submission details
- [ ] Receives notification when status changed by management
- [ ] Cannot change status outside workflow
- [ ] Can add/remove link fields in submission

### Reviewer Testing
- [ ] Can see submission details when reviewing
- [ ] Can click links to view attachments
- [ ] Can approve or request changes
- [ ] Cannot approve own work

### CEO/Manager Testing
- [ ] Can change any task to any status
- [ ] Status dropdown appears in task modal
- [ ] Status change form appears on task detail page
- [ ] Assignee receives notification on status change
- [ ] Audit log records management changes

### Notification Testing
- [ ] Assignee notified on status change
- [ ] Reviewer notified on submission
- [ ] Notifications include correct task link
- [ ] No duplicate notifications

## Database Migration

To apply this feature to your database:

```bash
npx prisma migrate deploy
# or in development
npx prisma migrate dev
```

This creates the `task_submission` table and updates the Task model relations.

## Future Enhancements

Potential improvements:
1. File upload support (not just links)
2. Rich text editor for descriptions
3. Submission history/versions
4. Bulk status changes
5. Status change comments for CEO/Manager
6. Email notifications for status changes
7. Status change approval workflow
8. Custom status transitions per client
9. Attachment preview in modal
10. Download all attachments as ZIP

## Notes

- Status changes by CEO/Manager bypass normal workflow rules
- All status changes are logged with reason
- Notifications use deduplication to prevent spam
- Links are validated as URLs but not checked for accessibility
- Empty links are automatically filtered out
- Submission can be updated before final approval
