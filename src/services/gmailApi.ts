export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
  bodyText: string;
  isUnread: boolean;
  labelIds: string[];
}

export class GmailAuthError extends Error {
  constructor(message = 'Session Gmail expirée. Veuillez vous reconnecter.') {
    super(message);
    this.name = 'GmailAuthError';
  }
}

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

function decodeBase64UrlUtf8(encoded: string): string {
  if (!encoded) return '';
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function encodeBase64UrlUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeRfc2047Subject(subject: string): string {
  const bytes = new TextEncoder().encode(subject);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

function stripHtmlTagsSafely(html: string): string {
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
  }
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

function extractBodyText(payload?: GmailPart): string {
  if (!payload) return '';

  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64UrlUtf8(payload.body.data).trim();
  }

  if (payload.parts && payload.parts.length > 0) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64UrlUtf8(part.body.data).trim();
      }
    }
    for (const part of payload.parts) {
      const nested = extractBodyText(part);
      if (nested) return nested;
    }
  }

  if (payload.mimeType === 'text/html' && payload.body?.data) {
    return stripHtmlTagsSafely(decodeBase64UrlUtf8(payload.body.data));
  }

  if (payload.body?.data) {
    return decodeBase64UrlUtf8(payload.body.data).trim();
  }

  return '';
}

function getHeader(
  headers: Array<{ name?: string; value?: string }> | undefined,
  target: string
): string {
  if (!headers) return '';
  const match = headers.find((h) => h.name?.toLowerCase() === target.toLowerCase());
  return match?.value ?? '';
}

function decodeHtmlEntities(str: string): string {
  if (!str) return '';
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(str, 'text/html');
    return doc.documentElement.textContent ?? str;
  }
  return str;
}

async function gmailFetch(url: string, token: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });

  if (response.status === 401) {
    throw new GmailAuthError();
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Erreur API Gmail (${response.status}) ${errText}`.trim());
  }

  return response;
}

export async function listGmailMessages(
  token: string,
  options?: { query?: string; labelId?: string; maxResults?: number }
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams();
  params.set('maxResults', String(options?.maxResults ?? 15));
  if (options?.query?.trim()) {
    params.set('q', options.query.trim());
  }
  if (options?.labelId && options.labelId !== 'ALL') {
    params.set('labelIds', options.labelId);
  }

  const listRes = await gmailFetch(`${GMAIL_API_BASE}/messages?${params.toString()}`, token);
  const listData = (await listRes.json()) as {
    messages?: Array<{ id: string; threadId: string }>;
  };

  const stubs = listData.messages ?? [];
  if (stubs.length === 0) return [];

  const details = await Promise.all(
    stubs.map(async (stub) => {
      const msgRes = await gmailFetch(
        `${GMAIL_API_BASE}/messages/${encodeURIComponent(stub.id)}?format=full`,
        token
      );
      const msg = (await msgRes.json()) as {
        id: string;
        threadId: string;
        snippet?: string;
        labelIds?: string[];
        payload?: GmailPart & { headers?: Array<{ name?: string; value?: string }> };
      };

      const headers = msg.payload?.headers;
      const subject = getHeader(headers, 'Subject') || '(Sans objet)';
      const from = getHeader(headers, 'From') || 'Expéditeur inconnu';
      const to = getHeader(headers, 'To');
      const date = getHeader(headers, 'Date');
      const labelIds = msg.labelIds ?? [];
      const bodyText = extractBodyText(msg.payload) || decodeHtmlEntities(msg.snippet ?? '');

      return {
        id: msg.id,
        threadId: msg.threadId,
        subject,
        from,
        to,
        date,
        snippet: decodeHtmlEntities(msg.snippet ?? ''),
        bodyText,
        isUnread: labelIds.includes('UNREAD'),
        labelIds,
      } satisfies GmailMessageSummary;
    })
  );

  return details;
}

export async function sendGmailMessage(
  token: string,
  payload: { to: string; subject: string; body: string }
): Promise<void> {
  const rawLines = [
    `To: ${payload.to.trim()}`,
    `Subject: ${encodeRfc2047Subject(payload.subject.trim())}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    payload.body,
  ];
  const raw = encodeBase64UrlUtf8(rawLines.join('\r\n'));

  await gmailFetch(`${GMAIL_API_BASE}/messages/send`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
  });
}

export async function trashGmailMessage(token: string, messageId: string): Promise<void> {
  await gmailFetch(`${GMAIL_API_BASE}/messages/${encodeURIComponent(messageId)}/trash`, token, {
    method: 'POST',
  });
}

export async function markGmailMessageRead(token: string, messageId: string): Promise<void> {
  await gmailFetch(`${GMAIL_API_BASE}/messages/${encodeURIComponent(messageId)}/modify`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ removeLabelIds: ['UNREAD'] }),
  });
}
