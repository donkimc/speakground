/**
 * QR check-in timing. The host's QR code changes every minute so a photo of it
 * stops working; the previous minute's code is still accepted for slow scans.
 */
export const QR_WINDOW_MS = 60_000;
export const CHECK_IN_OPENS_BEFORE_MS = 60 * 60 * 1000;
export const CHECK_IN_CLOSES_AFTER_START_MS = 3 * 60 * 60 * 1000;

export function qrWindow(now: Date): number {
  return Math.floor(now.getTime() / QR_WINDOW_MS);
}

/** Windows a scanned code may come from: this minute and the one before. */
export function acceptedQrWindows(now: Date): [number, number] {
  const current = qrWindow(now);
  return [current, current - 1];
}

/** Milliseconds until the current code is replaced. */
export function qrRefreshIn(now: Date): number {
  return QR_WINDOW_MS - (now.getTime() % QR_WINDOW_MS);
}

/** QR check-in is only for a member the host has authorized. */
export function canCheckInWithQr(authorized: boolean): boolean {
  return authorized;
}

/** Check-in opens an hour before the start and closes three hours after it. */
export function checkInOpen(event: { status: string; startsAt: Date }, now: Date): boolean {
  if (event.status !== "scheduled") return false;
  const start = event.startsAt.getTime();
  const t = now.getTime();
  return t >= start - CHECK_IN_OPENS_BEFORE_MS && t <= start + CHECK_IN_CLOSES_AFTER_START_MS;
}
