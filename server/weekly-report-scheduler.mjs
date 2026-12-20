import { weeklyReportEmail } from './weekly-report-email.mjs';

const DAY=86400000, WEEK=7*DAY, OFFSET=8*3600000;
// Sunday 19:00 in Asia/Hong_Kong (UTC+8), independent of the server timezone.
export function latestWeeklySlot(now) {
 const local=new Date(now+OFFSET);
 const midnight=Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate())-OFFSET;
 const sunday=midnight-local.getUTCDay()*DAY+19*3600000;
 return sunday<=now?sunday:sunday-WEEK;
}
export function nextWeeklySlot(now) {return latestWeeklySlot(now)+WEEK;}

export function createWeeklyReportScheduler({db,clock=Date.now,buildReport,prepareReport=(_id,report)=>report,sendMail,from,
 enabled=process.env.DSE_WEEKLY_REPORT_EMAILS==='true'}) {
 db.exec(`CREATE TABLE IF NOT EXISTS weekly_report_schedule(key TEXT PRIMARY KEY,value INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS weekly_report_deliveries (
  user_id INTEGER NOT NULL REFERENCES users(id), week_end INTEGER NOT NULL,
  recipient TEXT NOT NULL, report TEXT NOT NULL, created_at INTEGER NOT NULL,
  sent_at INTEGER, attempts INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL,
  PRIMARY KEY(user_id,week_end));`);
 const active=enabled && Boolean(sendMail);
 if(active&&!from)throw new Error('Weekly report sender is required.');
 const nextSlot=nextWeeklySlot(clock());
 db.prepare('INSERT OR IGNORE INTO weekly_report_schedule VALUES(?,?)').run('next_at',nextSlot);
 // Zero marks an explicit pause. A missing transport alone (maintenance) must not cancel retries.
 let resumeFrom=db.prepare("SELECT value FROM weekly_report_schedule WHERE key='resume_from'").get()?.value;
 if(!enabled && sendMail) {
   db.prepare("INSERT OR REPLACE INTO weekly_report_schedule VALUES('resume_from',0)").run();
   console.log('Weekly report email delivery paused.');
 } else if(active && resumeFrom===0) {
   // Keep delivery history intact, but never send a stale report after resuming.
   resumeFrom=nextSlot;
   db.prepare("INSERT OR REPLACE INTO weekly_report_schedule VALUES('resume_from',?),('next_at',?)").run(nextSlot,nextSlot);
 }
 const firstWeek=resumeFrom ?? 0;
 let busy=false,closed=false;
 function status() {
  return {enabled:active,timezone:'Asia/Hong_Kong',day:'Sunday',hour:19,
   nextAt:db.prepare('SELECT value FROM weekly_report_schedule WHERE key=?').get('next_at').value,
   pending:db.prepare('SELECT COUNT(*) n FROM weekly_report_deliveries WHERE sent_at IS NULL AND week_end>=?').get(firstWeek).n};
 }
 async function tick() {
  if(!active||closed||busy)return;
  busy=true;
  try {
   const now=clock(), next=status().nextAt;
   if(now>=next) {
    const end=latestWeeklySlot(now),start=end-WEEK;
    // Persist a fixed report for each student so retries never regenerate it.
    const users=db.prepare("SELECT id,email FROM users WHERE role='student' AND created_at<=?").all(end);
    const reports=users.map(u=>({user:u,report:JSON.stringify(buildReport(u.id,{start,end,language:'chn'}))}));
    db.exec('BEGIN IMMEDIATE');
    try {
     for(const {user,report} of reports)db.prepare('INSERT OR IGNORE INTO weekly_report_deliveries(user_id,week_end,recipient,report,created_at,next_at) VALUES(?,?,?,?,?,?)').run(user.id,end,user.email,report,now,now);
     db.prepare('UPDATE weekly_report_schedule SET value=? WHERE key=?').run(end+WEEK,'next_at');
     db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
   }
   const rows=db.prepare('SELECT * FROM weekly_report_deliveries WHERE sent_at IS NULL AND week_end>=? AND next_at<=? ORDER BY week_end,user_id LIMIT 50').all(firstWeek,clock());
   for(const row of rows) {
    if(closed)break;
    try {
     const message=await weeklyReportEmail({from,to:row.recipient,report:prepareReport(row.user_id,JSON.parse(row.report))});
     message.messageId=`<weekly-${row.user_id}-${row.week_end}@ddphysics.com>`;
     await sendMail(message);
     if(!closed)db.prepare('UPDATE weekly_report_deliveries SET sent_at=?,attempts=attempts+1 WHERE user_id=? AND week_end=?').run(clock(),row.user_id,row.week_end);
    }catch {
     if(!closed)db.prepare('UPDATE weekly_report_deliveries SET attempts=attempts+1,next_at=? WHERE user_id=? AND week_end=?').run(clock()+Math.min(3600000,60000*2**Math.min(row.attempts,6)),row.user_id,row.week_end);
    }
   }
  }catch(error){console.error('Weekly report scheduler failed:',error.name);}
  finally{busy=false;}
 }
 const timer=active?setInterval(()=>{void tick();},30000):null;
 timer?.unref();
 // On restart, resume persisted due deliveries; first activation never sends old weeks.
 if(active)void tick();
 return {tick,status,close(){closed=true;if(timer)clearInterval(timer);}};
}
