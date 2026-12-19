# Pause the renewal-reminder and expiring-card jobs

## What will happen

1. Pause only these two scheduled jobs, without deleting them:
   - `process-renewal-reminders-daily` (job 14, runs daily at 9:00 AM Michigan time)
   - `check-expiring-cards` (job 15, runs daily at 8:00 AM Michigan time)
2. Run the job list again and show the result, confirming both show `active = false`.

## What will not change

- No code changes.
- No jobs deleted; both can be switched back on later.
- No other scheduled jobs touched.
- No member, billing or email records changed.
- No messages sent.

## Already done (read-only)

Steps 1, 4 and 5 were run exactly as written and the results were shown in chat.

## Technical details

Step 2, exactly as supplied:

```sql
select jobname, cron.alter_job(jobid, active := false)
from cron.job
where command ilike '%process-renewal-reminders%'
   or command ilike '%check-expiring-cards%';
```

Step 3, exactly as supplied:

```sql
select jobid, jobname, schedule, active
from cron.job
where command ilike '%process-renewal-reminders%'
   or command ilike '%check-expiring-cards%';
```

Both jobs are currently `active = true`; their next runs are December 20 at 8:00 AM and 9:00 AM Michigan time.
