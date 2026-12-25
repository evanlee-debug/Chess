import {useCallback, useEffect, useState} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {auth, db, handleFirestoreError, OperationType} from '../firebase';

export const MOD_ACCOUNT_EMAIL = 'gugfghdgg@gmail.com';
export const FREE_DAILY_AI_CHATS = 8;
export const CREATOR_PASS_DAILY_AI_CHATS = 32;
export const FREE_DAILY_AI_TOKENS = 6_000;
export const CREATOR_PASS_DAILY_AI_TOKENS = 60_000;

export type EntitlementSource = 'free' | 'gift' | 'paid' | 'mod';
export type GrantDurationDays = 0 | 7 | 30 | 90 | 365;

export interface AiEntitlementState {
  plan: 'free' | 'creator_pass';
  source: EntitlementSource;
  isMod: boolean;
  canMakeVideos: boolean;
  adFree: boolean;
  usedTokens: number;
  limitTokens: number;
  remainingTokens: number;
  usedChats: number;
  limitChats: number;
  remainingChats: number;
  adsWatched: number;
  maxAdsPerDay: number;
  bonusVideoTeasers: number;
  videosUsed: number;
  resetsAtMs: number;
  day: string;
  expiresAtMs: number;
}

export interface SubGrantItem {
  id: string;
  recipientEmail: string;
  recipientLabel: string;
  plan: 'creator_pass';
  active: boolean;
  grantedByUid: string;
  grantedByEmail: string;
  durationDays: GrantDurationDays;
  expiresAtMs: number;
  note: string;
  updatedAtMs: number;
}

export interface BillingStatus {
  stripeConfigured: boolean;
  webhookConfigured: boolean;
  priceMonthlyCents: number;
  cashappFallbackTag: string;
  adsenseClientId: string;
  adsenseRewardSlot: string;
}

export interface MonetizationConfig {
  cashappTag: string;
  priceMonthlyCents: number;
  sponsorEnabled: boolean;
  sponsorName: string;
  sponsorHeadline: string;
  sponsorBody: string;
  sponsorUrl: string;
  sponsorCta: string;
}

export interface PaymentRequestItem {
  id: string;
  uid: string;
  recipientEmail: string;
  cashappHandle: string;
  durationDays: 0 | 30 | 365;
  amountUsdCents: number;
  note: string;
  status: 'pending' | 'approved' | 'declined';
  createdAtMs: number;
}

export const DEFAULT_MONETIZATION_CONFIG: MonetizationConfig = {
  cashappTag: '',
  priceMonthlyCents: 399,
  sponsorEnabled: true,
  sponsorName: 'ChessEon Sponsor Slot',
  sponsorHeadline: 'Feature your chess club, book, or set here',
  sponsorBody:
    'This 15-second reward slot is strictly reserved for chess-only sponsors, coaches, tournaments, and chess gear affiliates.',
  sponsorUrl: '',
  sponsorCta: 'Learn More',
};

export const DEFAULT_ENTITLEMENT: AiEntitlementState = {
  plan: 'creator_pass',
  source: 'free',
  isMod: false,
  canMakeVideos: true,
  adFree: true,
  usedTokens: 0,
  limitTokens: CREATOR_PASS_DAILY_AI_TOKENS,
  remainingTokens: CREATOR_PASS_DAILY_AI_TOKENS,
  usedChats: 0,
  limitChats: CREATOR_PASS_DAILY_AI_CHATS,
  remainingChats: CREATOR_PASS_DAILY_AI_CHATS,
  adsWatched: 0,
  maxAdsPerDay: 3,
  bonusVideoTeasers: 0,
  videosUsed: 0,
  resetsAtMs: Date.now() + 24 * 60 * 60 * 1000,
  day: new Date().toISOString().slice(0, 10),
  expiresAtMs: 0,
};

export async function hashEmailForGrantId(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function isCurrentUserMod(): boolean {
  const u = auth.currentUser;
  return Boolean(
    u && u.emailVerified && u.email && u.email.trim().toLowerCase() === MOD_ACCOUNT_EMAIL,
  );
}

export async function getAuthBearerHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return {};
  try {
    const token = await user.getIdToken();
    return token ? {Authorization: `Bearer ${token}`} : {};
  } catch {
    return {};
  }
}

export function formatGrantExpiry(expiresAtMs: number): string {
  if (!expiresAtMs || expiresAtMs <= 0) return 'Lifetime Free Gift';
  const date = new Date(expiresAtMs);
  if (expiresAtMs <= Date.now()) {
    return `Expired ${date.toLocaleDateString()}`;
  }
  return `Expires ${date.toLocaleDateString()}`;
}

export function formatResetCountdown(resetsAtMs: number): string {
  const diff = Math.max(0, resetsAtMs - Date.now());
  const totalMin = Math.ceil(diff / 60000);
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hrs <= 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}

export function formatUsd(cents: number): string {
  return `$${(Math.max(0, cents) / 100).toFixed(2)}`;
}

export async function fetchAiEntitlement(): Promise<AiEntitlementState> {
  const headers = await getAuthBearerHeaders();
  const resp = await fetch('/api/ai/entitlement', {headers});
  if (!resp.ok) {
    return DEFAULT_ENTITLEMENT;
  }
  const data = (await resp.json()) as Partial<AiEntitlementState>;
  return {
    plan: data.plan === 'creator_pass' ? 'creator_pass' : 'free',
    source:
      data.source === 'mod' || data.source === 'gift' || data.source === 'paid'
        ? data.source
        : 'free',
    isMod: Boolean(data.isMod),
    canMakeVideos: Boolean(data.canMakeVideos),
    adFree: Boolean(data.adFree),
    usedTokens: Number(data.usedTokens ?? 0),
    limitTokens: Number(data.limitTokens ?? FREE_DAILY_AI_TOKENS),
    remainingTokens: Number(data.remainingTokens ?? FREE_DAILY_AI_TOKENS),
    usedChats: Number(data.usedChats ?? 0),
    limitChats: Number(data.limitChats ?? FREE_DAILY_AI_CHATS),
    remainingChats: Number(data.remainingChats ?? FREE_DAILY_AI_CHATS),
    adsWatched: Number(data.adsWatched ?? 0),
    maxAdsPerDay: Number(data.maxAdsPerDay ?? 3),
    bonusVideoTeasers: Number(data.bonusVideoTeasers ?? 0),
    videosUsed: Number(data.videosUsed ?? 0),
    resetsAtMs: Number(data.resetsAtMs ?? Date.now() + 24 * 60 * 60 * 1000),
    day: String(data.day ?? DEFAULT_ENTITLEMENT.day),
    expiresAtMs: Number(data.expiresAtMs ?? 0),
  };
}

export async function fetchBillingStatus(): Promise<BillingStatus> {
  const resp = await fetch('/api/billing/status');
  if (!resp.ok) {
    return {
      stripeConfigured: false,
      webhookConfigured: false,
      priceMonthlyCents: 399,
      cashappFallbackTag: '',
      adsenseClientId: '',
      adsenseRewardSlot: '',
    };
  }
  const d = (await resp.json()) as Partial<BillingStatus>;
  return {
    stripeConfigured: Boolean(d.stripeConfigured),
    webhookConfigured: Boolean(d.webhookConfigured),
    priceMonthlyCents: Number(d.priceMonthlyCents ?? 399),
    cashappFallbackTag: String(d.cashappFallbackTag ?? ''),
    adsenseClientId: String(d.adsenseClientId ?? ''),
    adsenseRewardSlot: String(d.adsenseRewardSlot ?? ''),
  };
}

export async function startStripeCashAppCheckout(): Promise<string> {
  const headers = await getAuthBearerHeaders();
  if (!headers.Authorization) {
    throw new Error('Sign in with Google first so Creator Pass connects to your account.');
  }
  const resp = await fetch('/api/billing/create-checkout-session', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', ...headers},
  });
  const data = (await resp.json()) as {url?: string; error?: string};
  if (!resp.ok || !data.url) {
    throw new Error(data.error || 'Could not start Stripe Cash App checkout.');
  }
  return data.url;
}

export async function loadMonetizationConfig(): Promise<MonetizationConfig> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'monetization'));
    if (!snap.exists()) return DEFAULT_MONETIZATION_CONFIG;
    const d = snap.data() as Record<string, unknown>;
    return {
      cashappTag: String(d.cashappTag ?? '').slice(0, 32),
      priceMonthlyCents: Math.max(100, Math.min(9900, Number(d.priceMonthlyCents ?? 399) || 399)),
      sponsorEnabled: d.sponsorEnabled !== false,
      sponsorName: String(d.sponsorName ?? DEFAULT_MONETIZATION_CONFIG.sponsorName).slice(0, 64),
      sponsorHeadline: String(d.sponsorHeadline ?? DEFAULT_MONETIZATION_CONFIG.sponsorHeadline).slice(0, 100),
      sponsorBody: String(d.sponsorBody ?? DEFAULT_MONETIZATION_CONFIG.sponsorBody).slice(0, 240),
      sponsorUrl: String(d.sponsorUrl ?? '').slice(0, 300),
      sponsorCta: String(d.sponsorCta ?? 'Learn More').slice(0, 40),
    };
  } catch {
    return DEFAULT_MONETIZATION_CONFIG;
  }
}

export async function saveMonetizationConfig(cfg: MonetizationConfig): Promise<void> {
  if (!isCurrentUserMod()) {
    throw new Error('Only the verified moderator account can update Cash App & sponsor settings.');
  }
  const cleanUrl = cfg.sponsorUrl.trim();
  if (cleanUrl && !cleanUrl.startsWith('https://')) {
    throw new Error('Sponsor link URL must start with https://');
  }
  const ref = doc(db, 'siteConfig', 'monetization');
  const tag = cfg.cashappTag.trim().replace(/^([^$])/, '$$$1').slice(0, 32);
  try {
    await setDoc(ref, {
      cashappTag: cfg.cashappTag.trim() ? tag : '',
      priceMonthlyCents: Math.max(100, Math.min(9900, Math.round(Number(cfg.priceMonthlyCents) || 399))),
      sponsorEnabled: Boolean(cfg.sponsorEnabled),
      sponsorName: cfg.sponsorName.trim().slice(0, 64) || 'Chess Sponsor',
      sponsorHeadline: cfg.sponsorHeadline.trim().slice(0, 100),
      sponsorBody: cfg.sponsorBody.trim().slice(0, 240),
      sponsorUrl: cleanUrl.slice(0, 300),
      sponsorCta: cfg.sponsorCta.trim().slice(0, 40) || 'Learn More',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'siteConfig/monetization');
  }
}

export async function submitCashAppPaymentRequest(input: {
  cashappHandle: string;
  durationDays: 0 | 30 | 365;
  amountUsdCents: number;
  note?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !user.email) {
    throw new Error('Please sign in with a verified Google account first.');
  }
  const cleanHandle = input.cashappHandle.trim().slice(0, 40);
  if (!cleanHandle) {
    throw new Error('Enter your Cash App $cashtag or name so the mod can match your payment.');
  }
  const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const ref = doc(db, 'paymentRequests', requestId);
  try {
    await setDoc(ref, {
      id: requestId,
      uid: user.uid,
      recipientEmail: user.email.trim().toLowerCase(),
      cashappHandle: cleanHandle,
      durationDays: input.durationDays,
      amountUsdCents: Math.max(100, Math.min(50000, Math.round(input.amountUsdCents))),
      note: String(input.note ?? '').trim().slice(0, 140),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `paymentRequests/${requestId}`);
  }
}

export async function listPaymentRequestsForMod(): Promise<PaymentRequestItem[]> {
  if (!isCurrentUserMod()) {
    throw new Error('Only the moderator account can view Cash App payment requests.');
  }
  try {
    const snap = await getDocs(query(collection(db, 'paymentRequests'), limit(50)));
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        const rawDur = Number(data.durationDays ?? 30);
        const durationDays: 0 | 30 | 365 = rawDur === 0 || rawDur === 365 ? rawDur : 30;
        const rawStatus = String(data.status ?? 'pending');
        const status: 'pending' | 'approved' | 'declined' =
          rawStatus === 'approved' || rawStatus === 'declined' ? rawStatus : 'pending';
        const created = data.createdAt as {toMillis?: () => number} | undefined;
        return {
          id: String(data.id ?? d.id),
          uid: String(data.uid ?? ''),
          recipientEmail: String(data.recipientEmail ?? ''),
          cashappHandle: String(data.cashappHandle ?? ''),
          durationDays,
          amountUsdCents: Number(data.amountUsdCents ?? 399),
          note: String(data.note ?? ''),
          status,
          createdAtMs: created?.toMillis?.() ?? 0,
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'paymentRequests');
  }
}

export async function setPaymentRequestStatus(
  reqItem: PaymentRequestItem,
  status: 'approved' | 'declined',
): Promise<void> {
  if (!isCurrentUserMod()) {
    throw new Error('Only the moderator account can review payment requests.');
  }
  const ref = doc(db, 'paymentRequests', reqItem.id);
  try {
    await updateDoc(ref, {
      status,
      updatedAt: serverTimestamp(),
    });
    if (status === 'approved') {
      await grantCreatorPassFree({
        recipientEmail: reqItem.recipientEmail,
        recipientLabel: reqItem.cashappHandle,
        durationDays: reqItem.durationDays,
        note: `Cash App verified (${reqItem.cashappHandle})`,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `paymentRequests/${reqItem.id}`);
  }
}

export async function startChessAdReward(): Promise<{
  challengeToken: string;
  minWatchSeconds: number;
}> {
  const headers = await getAuthBearerHeaders();
  const resp = await fetch('/api/ai/start-ad-reward', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', ...headers},
  });
  const data = (await resp.json()) as {
    challengeToken?: string;
    minWatchSeconds?: number;
    error?: string;
  };
  if (!resp.ok || !data.challengeToken) {
    throw new Error(data.error || 'Could not start rewarded chess ad.');
  }
  return {
    challengeToken: data.challengeToken,
    minWatchSeconds: Number(data.minWatchSeconds ?? 15),
  };
}

export async function claimChessAdReward(challengeToken: string): Promise<AiEntitlementState> {
  const headers = await getAuthBearerHeaders();
  const resp = await fetch('/api/ai/claim-ad-reward', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', ...headers},
    body: JSON.stringify({challengeToken}),
  });
  const data = (await resp.json()) as {
    error?: string;
    quota?: Partial<AiEntitlementState>;
  };
  if (!resp.ok || !data.quota) {
    throw new Error(data.error || 'Could not claim rewarded chess ad bonus.');
  }
  return {
    ...DEFAULT_ENTITLEMENT,
    ...data.quota,
  };
}

export async function listAllSubGrants(): Promise<SubGrantItem[]> {
  if (!isCurrentUserMod()) {
    throw new Error('Only the moderator account can list gifted subscriptions.');
  }
  try {
    const snap = await getDocs(query(collection(db, 'subGrants'), limit(100)));
    const out: SubGrantItem[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawDur = Number(data.durationDays ?? 0);
      const durationDays: GrantDurationDays =
        rawDur === 7 || rawDur === 30 || rawDur === 90 || rawDur === 365 ? rawDur : 0;
      const updated = data.updatedAt as {toMillis?: () => number} | undefined;
      return {
        id: String(data.id ?? d.id),
        recipientEmail: String(data.recipientEmail ?? ''),
        recipientLabel: String(data.recipientLabel ?? ''),
        plan: 'creator_pass',
        active: Boolean(data.active),
        grantedByUid: String(data.grantedByUid ?? ''),
        grantedByEmail: String(data.grantedByEmail ?? ''),
        durationDays,
        expiresAtMs: Number(data.expiresAtMs ?? 0),
        note: String(data.note ?? ''),
        updatedAtMs: updated?.toMillis?.() ?? 0,
      };
    });
    return out.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'subGrants');
  }
}

export async function grantCreatorPassFree(input: {
  recipientEmail: string;
  recipientLabel?: string;
  durationDays: GrantDurationDays;
  note?: string;
}): Promise<SubGrantItem> {
  const user = auth.currentUser;
  if (!user || !isCurrentUserMod() || !user.email) {
    throw new Error('Only the verified moderator account can gift Creator Pass.');
  }

  const email = input.recipientEmail.trim().toLowerCase();
  if (!email || email.length < 3 || email.length > 160 || !email.includes('@')) {
    throw new Error('Enter a valid email address for the player.');
  }

  const grantId = await hashEmailForGrantId(email);
  const ref = doc(db, 'subGrants', grantId);
  const label =
    String(input.recipientLabel ?? '').trim().slice(0, 48) ||
    email.split('@')[0].slice(0, 48);
  const note = String(input.note ?? '').trim().slice(0, 140);
  const durationDays: GrantDurationDays =
    input.durationDays === 7 ||
    input.durationDays === 30 ||
    input.durationDays === 90 ||
    input.durationDays === 365
      ? input.durationDays
      : 0;
  const expiresAtMs =
    durationDays === 0 ? 0 : Date.now() + durationDays * 24 * 60 * 60 * 1000;

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        recipientLabel: label,
        active: true,
        durationDays,
        expiresAtMs,
        note,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: grantId,
        recipientEmail: email,
        recipientLabel: label,
        plan: 'creator_pass',
        active: true,
        grantedByUid: user.uid,
        grantedByEmail: user.email.trim().toLowerCase(),
        durationDays,
        expiresAtMs,
        note,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      id: grantId,
      recipientEmail: email,
      recipientLabel: label,
      plan: 'creator_pass',
      active: true,
      grantedByUid: user.uid,
      grantedByEmail: user.email.trim().toLowerCase(),
      durationDays,
      expiresAtMs,
      note,
      updatedAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `subGrants/${grantId}`);
  }
}

export async function setSubGrantActive(grantId: string, active: boolean): Promise<void> {
  if (!isCurrentUserMod()) {
    throw new Error('Only the moderator account can change subscription gifts.');
  }
  const ref = doc(db, 'subGrants', grantId);
  try {
    await updateDoc(ref, {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `subGrants/${grantId}`);
  }
}

export async function extendSubGrantDays(
  grant: SubGrantItem,
  addDays: GrantDurationDays,
): Promise<void> {
  if (!isCurrentUserMod()) {
    throw new Error('Only the moderator account can extend subscription gifts.');
  }
  const baseMs = grant.expiresAtMs > Date.now() ? grant.expiresAtMs : Date.now();
  const nextExpires = addDays === 0 ? 0 : baseMs + addDays * 24 * 60 * 60 * 1000;
  const ref = doc(db, 'subGrants', grant.id);
  try {
    await updateDoc(ref, {
      active: true,
      durationDays: addDays,
      expiresAtMs: nextExpires,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `subGrants/${grant.id}`);
  }
}

export async function deleteSubGrant(grantId: string): Promise<void> {
  if (!isCurrentUserMod()) {
    throw new Error('Only the moderator account can remove subscription gifts.');
  }
  const ref = doc(db, 'subGrants', grantId);
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `subGrants/${grantId}`);
  }
}

export function useCreatorEntitlement() {
  const [entitlement, setEntitlement] = useState<AiEntitlementState>(DEFAULT_ENTITLEMENT);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(
    () => auth.currentUser?.email ?? null,
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const next = await fetchAiEntitlement();
      setEntitlement(next);
    } finally {
      setLoading(false);
    }
  }, []);

  const applyServerQuota = useCallback((quota?: Partial<AiEntitlementState>) => {
    if (!quota) return;
    setEntitlement((prev) => ({
      ...prev,
      ...quota,
    }));
  }, []);

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!active) return;
      setUserEmail(user?.email ?? null);
      void refresh();
    });
    return () => {
      active = false;
      unsub();
    };
  }, [refresh]);

  return {
    entitlement,
    loading,
    userEmail,
    refresh,
    applyServerQuota,
  };
}
