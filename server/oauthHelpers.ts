import crypto from 'node:crypto';

export interface VerifiedFirebaseToken {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  providerId: string;
}

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __ccFirebaseCertCache?: CertCache;
};

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const cached = globalStore.__ccFirebaseCertCache;
  if (cached && cached.expiresAt > Date.now()) {
    return cached.certs;
  }

  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase public verification certificates.');
  }

  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const ttlSec = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;
  const certs = (await resp.json()) as Record<string, string>;

  globalStore.__ccFirebaseCertCache = {
    certs,
    expiresAt: Date.now() + ttlSec * 1000,
  };
  return certs;
}

export async function verifyFirebaseIdToken(
  idToken: string,
  expectedProjectId: string,
): Promise<VerifiedFirebaseToken> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed sign-in token.');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  let header: {alg?: string; kid?: string};
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
  } catch {
    throw new Error('Invalid sign-in token format.');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported sign-in token algorithm.');
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown token signing key.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`, 'utf8');
  const signatureBuf = Buffer.from(sigB64, 'base64url');
  if (!verifier.verify(certPem, signatureBuf)) {
    throw new Error('Invalid sign-in token signature.');
  }

  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
    firebase?: {sign_in_provider?: string};
  };
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
      name?: string;
      firebase?: {sign_in_provider?: string};
    };
  } catch {
    throw new Error('Invalid sign-in token payload.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== expectedProjectId) {
    throw new Error('Sign-in token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${expectedProjectId}`) {
    throw new Error('Sign-in token issuer mismatch.');
  }
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw new Error('Sign-in token missing user identifier.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Sign-in token has expired. Please try again.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Invalid sign-in token timestamp.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : null,
    emailVerified: Boolean(payload.email_verified),
    name: typeof payload.name === 'string' ? payload.name : null,
    providerId: String(payload.firebase?.sign_in_provider ?? 'google.com'),
  };
}
