import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { clampStr, getUtmParams } from './validation';
import { LIMITS } from '../types';
import type { AnalyticsEventType } from '../types';

const SESSION_VIEW_KEY = 'vorp_bio_page_view_logged';

export async function trackEvent(
  type: AnalyticsEventType,
  label: string,
  targetId = '',
  skipRemote = false
) {
  if (skipRemote) return;

  if (type === 'page_view' && typeof window !== 'undefined') {
    if (window.sessionStorage.getItem(SESSION_VIEW_KEY) === '1') return;
    window.sessionStorage.setItem(SESSION_VIEW_KEY, '1');
  }

  const utm = getUtmParams();
  try {
    await addDoc(collection(db, 'analyticsEvents'), {
      type,
      label: clampStr(label, LIMITS.analyticsLabel),
      targetId: clampStr(targetId, 128),
      utmSource: utm.utmSource || 'direto',
      utmMedium: utm.utmMedium || '',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    // Non-blocking telemetry failure must never break visitor UX
    console.warn('Evento de analytics não registrado:', err);
  }
}
