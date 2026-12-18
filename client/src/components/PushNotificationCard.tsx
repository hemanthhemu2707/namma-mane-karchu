import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { enable, status, supported, testDevice, unsubscribeFromPushNotifications } from '../utils/pushNotifications';

export function PushNotificationCard() {
  const {token} = useAuth();
  const [on,setOn] = useState(false);
  const [busy,setBusy] = useState(true);
  const [note,setNote] = useState('');
  useEffect(() => {
    if (!token) return;
    let active = true;
    const sync = () => status(token).then(value => {if (active) setOn(value)})
      .catch(err => {if (active) setNote(err.message)})
      .finally(() => {if (active) setBusy(false)});
    sync();
    window.addEventListener('nmk-alerts',sync);
    return () => {active=false;window.removeEventListener('nmk-alerts',sync)};
  },[token]);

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
      <p>Get alerts on this device for expenses, settlements and pantry updates, even when the app is closed. Amounts and names stay in the app.</p>
      <button type="button" className="btn-secondary" aria-busy={busy} disabled={busy} onClick={() => change()}>{on ? 'Turn off notifications' : 'Enable notifications'}</button>
      {on && <button type="button" className="btn-secondary" aria-busy={busy} disabled={busy} onClick={() => change(true)}>Test this device</button>}
    </> : <p>Use a browser with push support. On iPhone or iPad with iOS 16.4 or later, open Safari, tap Share → Add to Home Screen, then launch the saved app to enable alerts.</p>}
    {note && <p role="status">{note}</p>}
  </section>;
}
