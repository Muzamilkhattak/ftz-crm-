# Deployment Checklist - Phase 1

## ✅ Pre-Deployment Verification

### Database
- [x] Time Tracking migration applied (`20261216071037_add_time_tracking`)
- [x] Invoicing migration applied (`20261216072021_add_invoicing`)
- [x] Prisma client generated
- [x] All indexes created
- [ ] Database backup created (RECOMMENDED before deploy)

### Build
- [x] `npm run build` succeeds
- [x] No TypeScript errors
- [x] 42 routes generated
- [x] All new routes present (`/time-tracking`, `/invoices/*`)

### Code Quality
- [x] No console errors in development
- [x] No unused imports
- [x] Proper error handling in server actions
- [x] Loading states implemented
- [x] Empty states implemented

---

## 🚀 Deployment Steps

### 1. Backup Current Database
```bash
# PostgreSQL backup
pg_dump -h localhost -U your_user crm > backup_before_phase1.sql

# Or use your hosting provider's backup tool
```

### 2. Pull Latest Code
```bash
git pull origin main
# Or deploy via your CI/CD pipeline
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Run Migrations
```bash
npx prisma migrate deploy
```

### 5. Generate Prisma Client
```bash
npx prisma generate
```

### 6. Build Production
```bash
npm run build
```

### 7. Restart Application
```bash
# Depends on your hosting (PM2, Docker, Vercel, etc.)
pm2 restart crm
# or
docker-compose restart
# or
# Deploy to Vercel/Netlify automatically
```

### 8. Verify Deployment
- [ ] Application loads
- [ ] Can log in
- [ ] Dashboard displays
- [ ] New routes accessible
- [ ] No console errors

---

## 🧪 Post-Deployment Testing

### Time Tracking
- [ ] Navigate to `/time-tracking`
- [ ] Page loads without errors
- [ ] Can start timer
- [ ] Timer counts seconds
- [ ] Can stop timer
- [ ] Duration calculated correctly
- [ ] Entry appears in time log
- [ ] Can see summary stats

### Task Time Tracking
- [ ] Open any task detail page
- [ ] Time Tracking section visible (for assignees)
- [ ] Can start timer from task
- [ ] Can stop timer from task
- [ ] Task-specific time log shows

### Invoices (Management Only)
- [ ] Navigate to `/invoices`
- [ ] Page loads without errors
- [ ] Stats cards display
- [ ] Can see invoice list (or empty state)
- [ ] Can click "Create Invoice"
- [ ] Create form loads

### Invoice Creation
- [ ] Can select client
- [ ] Can add line items
- [ ] Calculations work (subtotal, tax, total)
- [ ] Can create invoice
- [ ] Invoice appears in list
- [ ] Invoice number generated (INV-0001)

### Time Import
- [ ] Create invoice
- [ ] Select client with tracked time
- [ ] Click "Import Unbilled Time"
- [ ] Time entries load
- [ ] Can import to invoice
- [ ] Line item created with hours

### Payment Recording
- [ ] Open invoice detail
- [ ] Click "Record Payment"
- [ ] Modal opens
- [ ] Can enter payment details
- [ ] Can record payment
- [ ] Status updates (PARTIAL or PAID)
- [ ] Payment appears in history

### Permissions
- [ ] Log in as member
- [ ] Time Tracking visible in sidebar
- [ ] Invoices NOT visible in sidebar
- [ ] Cannot access `/invoices` (redirected)
- [ ] Can track own time
- [ ] Log in as team lead/manager
- [ ] Invoices visible in sidebar
- [ ] Can access invoices
- [ ] Can create invoices

---

## 🔧 Configuration Checklist

### Environment Variables
- [ ] `DATABASE_URL` set correctly
- [ ] `DEEPSEEK_API_KEY` present (optional)
- [ ] `USE_MOCK_AI` set to false (or true if no DeepSeek credits)
- [ ] `NEXTAUTH_SECRET` set
- [ ] Other env vars from `.env` present

### Database Connection
- [ ] Connection string valid
- [ ] Database accessible
- [ ] SSL configured (if required)
- [ ] Connection pool size adequate

### Storage (Future - PDF)
- [ ] S3/storage bucket configured (when PDF feature added)
- [ ] Upload limits set
- [ ] CORS configured

---

## 📊 Monitoring Setup

### What to Monitor
- [ ] Error rates (server errors, failed actions)
- [ ] Response times (page load, API calls)
- [ ] Database performance (query times)
- [ ] Invoice creation rate
- [ ] Time entry creation rate
- [ ] Payment recording frequency

### Recommended Tools
- Error tracking: Sentry, Rollbar, or Bugsnag
- Performance: Vercel Analytics, New Relic, or Datadog
- Database: PgHero, Prisma Studio

### Alerts to Set
- [ ] Server errors > 10/hour
- [ ] Response time > 3 seconds
- [ ] Database connection failures
- [ ] Failed migrations
- [ ] Disk space low (for self-hosted)

---

## 👥 User Communication

### Announcement Email
```
Subject: 🎉 New Features: Time Tracking & Invoicing

Hi Team,

We're excited to announce two major updates to our CRM:

1. Time Tracking ⏱️
   - Track time directly on tasks
   - View your hours in real-time
   - See billable vs non-billable time

2. Invoicing 💵 (Management)
   - Create professional invoices
   - Import time entries automatically
   - Track payments and status

Getting Started:
1. Check the sidebar for new "Time Tracking" link
2. Start timer when working on tasks
3. Managers: Check out "Invoices" for new billing features

Documentation: See START_HERE.md in the repo

Questions? Reply to this email.

Happy tracking!
```

### Training Session Agenda
1. Demo: Time Tracking (15 min)
   - Start/stop timer
   - View time log
   - Billable toggle
2. Demo: Invoice Creation (15 min)
   - Import unbilled time
   - Create invoice
   - Record payment
3. Q&A (15 min)
4. Hands-on Practice (15 min)

---

## 🐛 Rollback Plan

If something goes wrong:

### 1. Quick Fix Available?
- Fix code
- Deploy hotfix
- Test

### 2. Need to Rollback?

**Step 1: Revert Code**
```bash
git revert HEAD
# or
git reset --hard <previous-commit>
git push --force
```

**Step 2: Revert Database**
```bash
# Restore backup
psql -U your_user crm < backup_before_phase1.sql
```

**Step 3: Rebuild**
```bash
npm run build
pm2 restart crm
```

### 3. Verify Rollback
- [ ] Application loads
- [ ] Old features work
- [ ] No new routes present
- [ ] Database consistent

---

## 📝 Known Issues & Workarounds

### Issue 1: Time entries not importing
**Symptom**: "Import Unbilled Time" shows no entries
**Cause**: Time entries not marked as billable or already invoiced
**Fix**: 
1. Go to time tracking
2. Check if entries have `billable = true`
3. Check if entries have `endedAt` set (stopped)
4. Check if entries have `invoiceItemId = null` (not invoiced)

### Issue 2: Prisma client out of date
**Symptom**: "Cannot find timeEntry in db"
**Cause**: Prisma client not regenerated
**Fix**: Run `npx prisma generate`

### Issue 3: Invoice calculations wrong
**Symptom**: Total doesn't match expected
**Cause**: Tax calculated on (subtotal - discount)
**Fix**: This is correct behavior. Tax applies after discount.

---

## 🎯 Success Criteria

Deployment is successful when:
- [x] Build completes without errors
- [ ] All new routes accessible
- [ ] Time tracking works (start/stop)
- [ ] Invoice creation works
- [ ] Payment recording works
- [ ] Permissions enforced correctly
- [ ] No console errors
- [ ] No server errors
- [ ] Database migrations applied
- [ ] Team can access new features

---

## 📞 Support Contacts

### Technical Issues
- Developer: [Your contact]
- System Admin: [Your contact]
- Database Admin: [Your contact]

### User Training
- Training Lead: [Your contact]
- Documentation: See `START_HERE.md`

### Emergency
- Critical bugs: [Emergency contact]
- Database issues: [DBA contact]
- Hosting issues: [Hosting provider support]

---

## 🎓 Training Resources

### For Team Members
- [ ] `START_HERE.md` - Quick start guide
- [ ] `README_PHASE_1.md` - Feature reference
- [ ] `TIME_TRACKING_FEATURE.md` - Detailed time tracking docs

### For Managers
- [ ] All above documents
- [ ] `INVOICE_MANAGEMENT_FEATURE.md` - Detailed invoicing docs
- [ ] `FEATURES_SUMMARY.md` - Complete feature list

### Training Videos (Create These)
- [ ] "How to Track Time" (3 min)
- [ ] "Creating Your First Invoice" (5 min)
- [ ] "Recording Payments" (3 min)
- [ ] "Understanding Invoice Status" (2 min)

---

## 📅 Post-Deployment Schedule

### Week 1
- [ ] Day 1: Announce new features
- [ ] Day 2: Team training session
- [ ] Day 3: Monitor usage and errors
- [ ] Day 4: Collect feedback
- [ ] Day 5: Address quick wins

### Week 2
- [ ] Review metrics (adoption, errors)
- [ ] Create first real invoices
- [ ] Adjust based on feedback
- [ ] Document FAQs

### Week 3-4
- [ ] Business as usual
- [ ] Monitor unbilled time
- [ ] Track invoice collection
- [ ] Plan Phase 2

---

## ✅ Final Checklist

Before marking deployment complete:
- [ ] All tests passed
- [ ] Code deployed
- [ ] Database migrated
- [ ] Team notified
- [ ] Training scheduled
- [ ] Documentation available
- [ ] Monitoring active
- [ ] Backup created
- [ ] Rollback plan ready
- [ ] Support contacts distributed

---

**Deployment Date**: _______________
**Deployed By**: _______________
**Version**: Phase 1 Complete
**Status**: _______________

---

## 🎉 Congratulations!

Phase 1 deployment complete! Your team now has enterprise-level time tracking and invoicing. 

Monitor adoption over the next 2 weeks and collect feedback for Phase 2.

**Next Steps**:
1. Watch metrics
2. Collect feedback
3. Plan Phase 2 (Email Campaigns)

Good luck! 🚀
