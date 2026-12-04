# 04. UI / UX Design Brief

> **For the AI coding tool:** use these tokens and rules. Do not invent colours, fonts or decoration.

## Direction

A calm work tool that a team keeps open all day. It should feel like a well-kept ledger: clear rows, strong text, colour only where it means something. The first question on every screen is **"what is due and what is late?"**

**Never:** purple or violet, gradients, glassmorphism, glowing shadows, blobs, emoji as icons, hero sections or marketing copy inside the app, oversized rounded cards, four identical stat cards with decorative icons, animation that delays work.

## Colour tokens

Define as CSS variables and map to shadcn/ui. Version 1 is light theme only; never hard-code hex values in components. All text pairs below pass WCAG AA contrast.

```css
--background: #F7F7F4;      /* page */
--surface: #FFFFFF;         /* tables, panels */
--surface-muted: #EFEFEA;   /* header rows, hover */
--border: #DDDDD6;          /* dividers */
--input: #85857D;           /* input borders */
--foreground: #1A1D1B;      /* text */
--muted-foreground: #575C58;
--primary: #0F5C4D;         /* deep green: main action, links, active nav */
--primary-hover: #0B473B;
--primary-foreground: #FFFFFF;
--destructive: #A4161A;
--ring: #1B66C9;            /* focus outline */
```

| Status | Label | Text | Background | Icon (lucide) |
| --- | --- | --- | --- | --- |
| `DRAFT` | Draft | `#4A5058` | `#ECEEF0` | `file-pen` |
| `ASSIGNED` | Assigned | `#1D4E89` | `#E5EEF8` | `circle` |
| `IN_PROGRESS` | In progress | `#07596A` | `#DFF1F4` | `loader` (not spinning) |
| `IN_REVIEW` | In review | `#6B4E00` | `#FBEFC7` | `eye` |
| `CHANGES_REQUESTED` | Changes | `#8F3A0A` | `#FCE8DB` | `undo-2` |
| `APPROVED` | Approved | `#27601A` | `#E5F2E0` | `check` |
| `LOCKED` | Locked | `#FFFFFF` | `#A4161A` | `lock` |
| `CANCELLED` | Cancelled | `#575C58` | `#EFEFEA` | `ban` |

Status is always icon + word + colour. Solid red is reserved for Locked, so it stands out at once.

Chart series, in order: `#0F5C4D`, `#C2721B`, `#2F6DB5`, `#8A8A82`. Label values directly where possible.

## Type and spacing

- Font: **IBM Plex Sans** through `next/font`; weights 400, 500, 600. Tabular numbers for dates, money and metrics.
- Sizes: 12 (meta), 14 (body and tables), 16 (inputs on phone, section titles), 20 (page title), 28 (dashboard figures).
- Sentence case everywhere. No all-caps headings.
- Spacing scale: 4, 8, 12, 16, 24, 32.
- Radius: 6 px controls, 8 px panels. Borders, not shadows; one soft shadow for menus and dialogs only.
- Icons: lucide, 16 or 20 px.

## Layout

- Sidebar 232 px, collapsible to icons. Top bar 56 px. Content max width 1280 px; tables may use full width.
- Page header: title on the left, one primary button on the right.
- Task and client detail: two columns (main and 320 px side panel); one column on phone.
- Breakpoints: phone below 768 px (bottom bar, tables become stacked rows, touch targets 44 px), desktop from 1024 px.

## Components

| Component | Rules |
| --- | --- |
| Buttons | One primary per view. Secondary is outlined. Destructive is red and asks for confirmation. Label with a verb: "Submit for review". |
| Task table | Row height 44 px. Columns: title and client, assignee, due, priority, status. Sortable, sticky header, pagination at 25. |
| Due date | "Today, 6:00 PM", "Tomorrow, 11:00 AM", "12 Dec". Under 24 h in amber text, overdue in red with "2 h late". |
| Board | Columns by status, count in header, compact cards: title, client, avatar, due. |
| Calendar | Month and week. Week starts Monday. |
| Forms | Label above field, error below in plain words, required fields marked, keep input after an error. |
| Dialogs | For short decisions: reason, new deadline. Long forms get a page. |
| Toasts | Confirm success ("Task submitted"). Errors stay until closed. |
| Empty state | One sentence and one button. No illustrations. |
| Loading | Skeleton rows matching the layout. |
| Charts | Bar for comparison, line for trend. No pie, no 3D. Table of the same numbers below. |

## Screen priorities

- **Member dashboard:** Locked and changes requested first, then today, then this week as a plain list.
- **Manager dashboard:** approval queue first, then locked, then due today; client status and meetings below.
- **CEO dashboard:** on-time % with change from last period, locked count, workload per person, proposal pipeline.
- **Locked task:** red banner with when it locked and the one action available ("Request extension"). Disabled fields look read-only, not broken.
- **Proposal PDF:** white, agency logo, same font, line item table, total, terms, valid-until date.

## Words

Short and direct. Say what happened and what to do: "The deadline passed at 6:00 PM. Ask for an extension to continue." No blame, no exclamation marks.

## Accessibility

Visible focus ring on everything, full keyboard use (board moves also through a status menu), labels on icon buttons, colour never the only signal, respect reduced motion.

**To add later by the owner:** agency name and logo. Until then use a plain text wordmark.
