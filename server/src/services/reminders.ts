import { query } from '../config/db';
import { deliver, type Alert, type Device } from '../controllers/pushController';

type Slot = 'MORNING' | 'EVENING';
type Kind = 'rent' | 'salary' | 'daily' | 'weekly';
type Summary = { today: number; entries: number; week: number; previous: number };
type Target = Device & Summary & { showAmounts: boolean };
const money = (amount: number) => '₹' + Number(amount).toLocaleString('en-IN',{maximumFractionDigits:2});

export function indiaDay(now: Date) {
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
function shift(day: string, offset: number) {
  return new Date(Date.parse(day) + offset * 86400000).toISOString().slice(0,10);
}

export function dueReminders(day: string, slot: Slot): Kind[] {
  const date = new Date(day);
  const n = date.getUTCDate();
  const due: Kind[] = [];
  if (n >= 8 && n <= 10) due.push('rent');
  if (slot === 'MORNING') {
    if (n >= 2 && n <= 5) due.push('salary');
    if (date.getUTCDay() === 1) due.push('weekly');
  } else due.push('daily');
  return due;
}

export function reminder(kind: Kind, day: string, slot: Slot, totals: Summary, showAmounts: boolean): Alert {
  const n = new Date(day).getUTCDate();
  const tag = 'household-' + kind;
  const url = '/?tab=settlements';
  if (kind === 'rent') {
    const when = n === 8 ? 'in two days' : n === 9 ? 'tomorrow' : 'today';
    return {tag,url,title:'🏠 Rent is due ' + when,
      body:slot === 'MORNING' ? 'Rent day is the 10th. Check your share and plan your payment.'
        : n === 10 ? 'Already paid? Record your payment or review what’s still due.' : 'Take a minute to check your household balance before the 10th.'};
  }
  if (kind === 'salary') {
    return {tag,url,title:n === 5 ? 'Payday check-in' : ['💰 Salary week is here','Plan this month’s household share','Ready to settle household dues?'][n-2],
      body:'Set aside your household share from this salary. Tap to review and settle your dues.'};
  }
  if (kind === 'daily') {
    const count = Number(totals.entries);
    return {tag,url:'/?tab=ledger&day=' + day,
      title:count ? 'Today’s household spending' : 'No expenses recorded today',
      body:count ? (showAmounts ? money(totals.today) + ' across ' : '') + count + (count === 1 ? ' expense' : ' expenses') + ' so far. Tap to review today’s ledger.'
        : 'A no-spend day? If you bought something, tap to check the ledger and add it.'};
  }
  const amount = Number(totals.week);
  const prev = Number(totals.previous);
  const comparison = amount === prev ? 'Unchanged from the week before.'
    : prev === 0 ? 'The week before had no spending.'
    : Math.round(Math.abs(amount-prev)/prev*100) + '% ' + (amount > prev ? 'higher' : 'lower') + ' than the week before.';
  return {tag,url:'/?tab=analytics&week=' + shift(day,-7), title:'📊 Last week at home',
    body:(showAmounts ? money(amount) + ' spent. ' : amount ? '' : 'No spending recorded. ') + comparison + ' Tap for the breakdown.'};
}

// Claim each device + kind + slot atomically. The bounded JSON object keeps only
// the latest date for each slot. A repeated cron cannot resend an accepted push.
export async function dispatchReminders(day: string, slot: Slot) {
  let accepted = 0;
  let failed = 0;
  for (const kind of dueReminders(day,slot)) {
    const key = kind + '-' + slot;
    const {rows} = await query<Target>(`WITH claimed AS (
      UPDATE expance.tbl_push_subscriptions s
      SET reminder_slots = s.reminder_slots || jsonb_build_object($1::text,$2::text)
      FROM expance.tbluser u
      WHERE u.us_id=s.us_id AND u.us_family_id=s.fam_id
        AND u.us_isactive=1 AND u.us_approve_status=1
        AND COALESCE(s.reminder_preferences ->> $3::text, 'true') = 'true'
        AND COALESCE(s.reminder_slots ->> $1::text, '') < $2::text
      RETURNING s.sub_id,s.endpoint,s.auth,s.p256dh,s.fam_id,
        COALESCE(s.reminder_preferences->>'amounts','false')='true' AS "showAmounts"
    ), bounds AS (
      SELECT ($2::text::date::timestamp AT TIME ZONE 'Asia/Kolkata') AS start_day
    ), totals AS (
      SELECT f.fam_id,
        COUNT(m.expense_id) FILTER (WHERE m.e_date>=start_day) AS entries,
        COALESCE(SUM(m.e_price) FILTER (WHERE m.e_date>=start_day),0) AS today,
        COALESCE(SUM(m.e_price) FILTER (WHERE m.e_date>=start_day-interval '168 hours' AND m.e_date<start_day),0) AS week,
        COALESCE(SUM(m.e_price) FILTER (WHERE m.e_date<start_day-interval '168 hours'),0) AS previous
      FROM (SELECT DISTINCT fam_id FROM claimed) f CROSS JOIN bounds
      LEFT JOIN expance.tblexpencemaster m ON m.e_fam_id=f.fam_id AND m.is_active=1
        AND $3::text IN ('daily','weekly') AND m.e_date<start_day+interval '24 hours'
        AND m.e_date>=start_day-CASE WHEN $3::text='weekly' THEN interval '336 hours' ELSE interval '0 hours' END
      GROUP BY f.fam_id
    ) SELECT c.*,t.entries,t.today,t.week,t.previous FROM claimed c JOIN totals t USING (fam_id)`,[key,day,kind]);
    await Promise.all(rows.map(async device => {
      const ok = await deliver(device,reminder(kind,day,slot,device,device.showAmounts));
      if (ok) { accepted++; return; }
      failed++;
      await query(`UPDATE expance.tbl_push_subscriptions SET reminder_slots = reminder_slots - $1::text
        WHERE sub_id=$2 AND reminder_slots->>$1::text=$3`,[key,device.sub_id,day]);
    }));
  }
  return {accepted,failed};
}
