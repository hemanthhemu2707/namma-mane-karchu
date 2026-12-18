import { useSyncExternalStore } from 'react';

// A non-blocking strip covers overlapping requests, including work inside sheets.
let pending = 0;
let visible = false;
let hide: number | undefined;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function display(value: boolean) {
  visible = value;
  listeners.forEach(listener => listener());
}

export function beginProgress() {
  window.clearTimeout(hide);
  pending++;
  display(true);
  return () => {
    // Let React paint results and coalesce sequential work without delaying actions.
    if (--pending === 0) hide = window.setTimeout(() => display(false), 230);
  };
}

export function RequestProgress() {
  const busy = useSyncExternalStore(subscribe, () => visible);
  return busy ? <div className="request-progress" role="progressbar" aria-label="Loading" /> : null;
}

export function BusyLabel({children}: {children: React.ReactNode}) {
  return <span className="busy-label" role="status"><i aria-hidden="true"/>{children}</span>;
}
