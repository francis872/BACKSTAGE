import { useEffect, useRef } from 'react';

// Navigation receives only a boolean. Form fields and credentials remain in
// their owning component and are never copied into a navigation snapshot.
export function usePendingChanges(onPendingChanges, pending) {
  const notify = useRef(onPendingChanges);
  notify.current = onPendingChanges;
  useEffect(() => {
    if (typeof notify.current === 'function') notify.current(Boolean(pending));
  }, [pending, onPendingChanges]);
  useEffect(() => () => {
    if (typeof notify.current === 'function') notify.current(false);
  }, []);
}
