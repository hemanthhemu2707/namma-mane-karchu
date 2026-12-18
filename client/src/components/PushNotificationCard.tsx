import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { defaults, savePreferences, enable, status, supported, testDevice, unsubscribeFromPushNotifications } from '../utils/pushNotifications';

const choices = [
  ['rent','Rent due on the 10th','8th–10th · 8 AM and 8 PM'],
  ['salary','Salary and household dues','2nd–5th · 8 AM'],
  ['daily','Daily spending','8 PM · Includes days without expenses'],
  ['weekly','Weekly trend','Monday · 8 AM · Last week vs. the week before'],
  ['amounts','Show amounts in alerts','Totals may be visible on your lock screen']
] as const;

export function PushNotificationCard() {
  const {token} = useAuth();
  const [on,setOn] = useState(false);
  const [prefs,setPrefs] = useState(defaults);
  const [busy,setBusy] = useState(true);
  const [note,setNote] = useState('');
  useEffect(() => {
    if (!token) return;
    let active = true;
    const sync = () => status(token).then(value => {if (active) {setOn(!!value);setPrefs(value || defaults)}})
      .catch(err => {if (active) setNote(err.message)})
      .finally(() => {if (active) setBusy(false)});
    sync();
    window.addEventListener('nmk-alerts',sync);
    return () => {active=false;window.removeEventListener('nmk-alerts',sync)};
  },[token]);

  async function toggle(key:keyof typeof defaults) {
    if (!token || busy) return;
    setBusy(true);
    setNote('');
    const next = {...prefs,[key]:!prefs[key]};
    try {
      await savePreferences(token,next);
      setPrefs(next);
      setNote('Saved for this device.');
      window.dispatchEvent(new Event('nmk-alerts'));
    } catch (err:any) {setNote(err.message)}
    finally {setBusy(false)}
  }

  async function change(test=false) {
    if (!token || busy) return;
    setBusy(true);
    setNote('');
    try {
      if (test) setNote(await testDevice(token));
      else {
        await (on ? unsubscribeFromPushNotifications(token) : enable(token));
        setOn(!on);
        setNote(on ? 'Alerts turned off.' : 'Alerts enabled on this device.');
        window.dispatchEvent(new Event('nmk-alerts'));
      }
    } catch (err:any) {setNote(err.message)}
    finally {setBusy(false)}
  }
  return <section className="install-help" aria-label="Notifications">
    <h3><BellRing size={17}/> Household notifications</h3>
    {supported ? <>
      <p>Get household updates, rent and salary reminders, and spending summaries on this device. Times are in IST. Amounts are hidden by default.</p>
      <button type="button" className="btn-secondary" aria-busy={busy} disabled={busy} onClick={() => change()}>{on ? 'Turn off notifications' : 'Enable notifications'}</button>
      {on && <div className="reminder-settings">
        {choices.map(([key,label,description]) => <label key={key}>
          <span>{label}<small>{description}</small></span>
          <input type="checkbox" role="switch" aria-label={label} checked={prefs[key]} disabled={busy} onChange={() => toggle(key)}/>
        </label>)}
      </div>}
      {on && <button type="button" className="btn-secondary" aria-busy={busy} disabled={busy} onClick={() => change(true)}>Test this device</button>}
    </> : <p>Use a browser with push support. On iPhone or iPad with iOS 16.4 or later, open Safari, tap Share → Add to Home Screen, then launch the saved app to enable alerts.</p>}
    {note && <p role="status">{note}</p>}
  </section>;
}
