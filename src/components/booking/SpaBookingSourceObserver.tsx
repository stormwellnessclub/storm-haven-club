import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { observeSpaBookingSource, refreshSpaBookingSourceConsent } from '@/lib/spaBookingSourceCapture';

export function SpaBookingSourceObserver() {
  const { pathname, search } = useLocation();
  useEffect(() => { observeSpaBookingSource(window.location.href, document.referrer); }, [pathname, search]);
  useEffect(() => {
    window.addEventListener('consent-change', refreshSpaBookingSourceConsent);
    return () => window.removeEventListener('consent-change', refreshSpaBookingSourceConsent);
  }, []);
  return null;
}
