import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from '../services/googleAuth';
import {
  GmailAuthError,
  listGmailMessages,
  markGmailMessageRead,
  sendGmailMessage,
  trashGmailMessage,
  type GmailMessageSummary,
} from '../services/gmailApi';

interface GmailViewProps {
  onCreateTaskFromEmail: (prefill: { title: string; notes: string }) => void;
}

type PendingConfirmation =
  | {
      type: 'send';
      to: string;
      subject: string;
      body: string;
    }
  | {
      type: 'trash';
      message: GmailMessageSummary;
    }
  | {
      type: 'mark_read';
      message: GmailMessageSummary;
    };

function formatEmailDate(rawDate: string): string {
  if (!rawDate) return '';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return rawDate;
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

function cleanSenderName(from: string): string {
  const match = from.match(/^"?([^"<]+)"?\s*<[^>]+>$/);
  if (match && match[1]) return match[1].trim();
  return from;
}

export function GmailView({ onCreateTaskFromEmail }: GmailViewProps) {
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<GmailMessageSummary | null>(null);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [labelFilter, setLabelFilter] = useState<'INBOX' | 'UNREAD' | 'SENT' | 'ALL'>('INBOX');
  const [searchQuery, setSearchQuery] = useState('');

  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [executingConfirm, setExecutingConfirm] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fetchMessages = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride ?? getAccessToken();
      if (!token) {
        setNeedsAuth(true);
        return;
      }
      setLoadingMessages(true);
      setFeedback(null);
      try {
        const list = await listGmailMessages(token, {
          labelId: labelFilter,
          query: searchQuery,
          maxResults: 15,
        });
        setMessages(list);
        setSelectedMessage((prev) =>
          prev ? list.find((m) => m.id === prev.id) ?? list[0] ?? null : list[0] ?? null
        );
      } catch (err) {
        if (err instanceof GmailAuthError) {
          clearAccessToken();
          setNeedsAuth(true);
          setMessages([]);
          setSelectedMessage(null);
          setFeedback({ type: 'err', text: err.message });
        } else {
          setFeedback({
            type: 'err',
            text:
              err instanceof Error
                ? err.message
                : 'Impossible de charger vos e-mails Gmail.',
          });
        }
      } finally {
        setLoadingMessages(false);
      }
    },
    [labelFilter, searchQuery]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setNeedsAuth(false);
        fetchMessages(token);
      },
      () => {
        setUser(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, [fetchMessages]);

  async function handleGoogleLogin() {
    setIsLoggingIn(true);
    setFeedback(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setNeedsAuth(false);
      await fetchMessages(result.accessToken);
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Connexion Google annulée ou impossible.',
      });
    } finally {
      setIsLoggingIn(false);
    }
  }

  async function handleLogout() {
    await logout();
    setUser(null);
    setNeedsAuth(true);
    setMessages([]);
    setSelectedMessage(null);
    setFeedback(null);
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    fetchMessages();
  }

  function handleRequestSend(e: FormEvent) {
    e.preventDefault();
    if (!composeTo.trim() || !composeSubject.trim() || !composeBody.trim()) {
      setFeedback({
        type: 'err',
        text: 'Veuillez renseigner le destinataire, l’objet et le message.',
      });
      return;
    }
    setPendingConfirm({
      type: 'send',
      to: composeTo.trim(),
      subject: composeSubject.trim(),
      body: composeBody.trim(),
    });
  }

  async function handleConfirmExecution() {
    if (!pendingConfirm) return;
    const token = getAccessToken();
    if (!token) {
      setPendingConfirm(null);
      setNeedsAuth(true);
      return;
    }

    setExecutingConfirm(true);
    setFeedback(null);
    try {
      if (pendingConfirm.type === 'send') {
        await sendGmailMessage(token, {
          to: pendingConfirm.to,
          subject: pendingConfirm.subject,
          body: pendingConfirm.body,
        });
        setIsComposeOpen(false);
        setComposeTo('');
        setComposeSubject('');
        setComposeBody('');
        setFeedback({ type: 'ok', text: `E-mail envoyé à ${pendingConfirm.to}.` });
        await fetchMessages(token);
      } else if (pendingConfirm.type === 'trash') {
        await trashGmailMessage(token, pendingConfirm.message.id);
        setFeedback({
          type: 'ok',
          text: `Message « ${pendingConfirm.message.subject} » déplacé vers la corbeille.`,
        });
        setSelectedMessage(null);
        await fetchMessages(token);
      } else if (pendingConfirm.type === 'mark_read') {
        await markGmailMessageRead(token, pendingConfirm.message.id);
        setFeedback({
          type: 'ok',
          text: `Message « ${pendingConfirm.message.subject} » marqué comme lu.`,
        });
        await fetchMessages(token);
      }
    } catch (err) {
      if (err instanceof GmailAuthError) {
        clearAccessToken();
        setNeedsAuth(true);
      }
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : "L'opération Gmail a échoué.",
      });
    } finally {
      setExecutingConfirm(false);
      setPendingConfirm(null);
    }
  }

  if (needsAuth) {
    return (
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-10 max-w-2xl">
        <div className="w-11 h-11 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 mb-4">
          <Mail className="w-5 h-5" />
        </div>
        <h2 className="text-xl font-bold font-display text-zinc-900 dark:text-zinc-100">
          Connecter votre compte Gmail
        </h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Consultez vos e-mails de cours et de devoirs directement dans Cahier, transformez un
          message reçu en tâche à faire dans votre base locale, ou répondez à vos enseignants.
        </p>

        {feedback && (
          <p
            role="alert"
            className={`mt-4 text-sm font-medium ${
              feedback.type === 'err'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {feedback.text}
          </p>
        )}

        <div className="mt-6">
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isLoggingIn}
            className="gsi-material-button inline-flex items-center gap-3 min-h-[44px] px-5 py-2.5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors shadow-xs disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <div className="gsi-material-button-icon w-5 h-5 shrink-0">
              <svg
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                style={{ display: 'block' }}
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
                <path fill="none" d="M0 0h48v48H0z" />
              </svg>
            </div>
            <span className="gsi-material-button-contents whitespace-nowrap">
              {isLoggingIn ? 'Connexion en cours...' : 'Sign in with Google'}
            </span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      {/* Connected Account & Actions Bar */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
            {user?.displayName || user?.email || 'Compte Google connecté'}
          </p>
          {user?.email && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{user.email}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsComposeOpen(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            Écrire un e-mail
          </button>
          <button
            type="button"
            onClick={() => fetchMessages()}
            disabled={loadingMessages}
            aria-label="Actualiser la boîte Gmail"
            className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${loadingMessages ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Déconnexion
          </button>
        </div>
      </div>

      {feedback && (
        <p
          role="status"
          className={`text-sm font-medium px-1 ${
            feedback.type === 'ok'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {feedback.text}
        </p>
      )}

      {/* Search and Label Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-x-auto shrink-0">
          {(
            [
              { id: 'INBOX', label: 'Réception' },
              { id: 'UNREAD', label: 'Non lus' },
              { id: 'SENT', label: 'Envoyés' },
              { id: 'ALL', label: 'Tous' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setLabelFilter(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                labelFilter === tab.id
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="relative flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher dans Gmail (ex. devoir, prof, examen)..."
              aria-label="Rechercher dans Gmail"
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl text-sm bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-600 dark:focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl text-xs font-semibold bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            Filtrer
          </button>
        </form>
      </div>

      {/* Split Master/Detail View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Email List */}
        <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
          {loadingMessages ? (
            <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Chargement de vos e-mails...
            </div>
          ) : messages.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Aucun message trouvé pour ce filtre.
            </div>
          ) : (
            <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {messages.map((msg) => {
                const isSelected = selectedMessage?.id === msg.id;
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => setSelectedMessage(msg)}
                    className={`w-full text-left px-4 py-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/30'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`text-sm truncate ${
                          msg.isUnread
                            ? 'font-bold text-zinc-900 dark:text-zinc-100'
                            : 'font-medium text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {cleanSenderName(msg.from)}
                      </span>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums whitespace-nowrap shrink-0">
                        {formatEmailDate(msg.date)}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-sm truncate ${
                        msg.isUnread
                          ? 'font-semibold text-zinc-900 dark:text-zinc-100'
                          : 'text-zinc-800 dark:text-zinc-200'
                      }`}
                    >
                      {msg.subject}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1">
                      {msg.isUnread ? 'Non lu · ' : ''}
                      {msg.snippet}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Email Detail */}
        <div className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6">
          {!selectedMessage ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400 py-8 text-center">
              Sélectionnez un e-mail pour lire son contenu ou le transformer en devoir.
            </p>
          ) : (
            <div>
              <div className="pb-4 border-b border-zinc-200/80 dark:border-zinc-800/80">
                <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 break-words">
                  {selectedMessage.subject}
                </h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    De : {selectedMessage.from}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatEmailDate(selectedMessage.date)}</span>
                  {selectedMessage.isUnread && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-blue-600 dark:text-blue-400 font-medium">Non lu</span>
                    </>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onCreateTaskFromEmail({
                        title: selectedMessage.subject,
                        notes: `Depuis Gmail (${cleanSenderName(selectedMessage.from)}) : ${selectedMessage.snippet}`,
                      })
                    }
                    className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    Créer un devoir
                  </button>

                  {selectedMessage.isUnread && (
                    <button
                      type="button"
                      onClick={() =>
                        setPendingConfirm({ type: 'mark_read', message: selectedMessage })
                      }
                      className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Check className="w-4 h-4" />
                      Marquer comme lu
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setPendingConfirm({ type: 'trash', message: selectedMessage })}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Trash2 className="w-4 h-4" />
                    Corbeille
                  </button>
                </div>
              </div>

              <div className="pt-4 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap break-words max-h-[420px] overflow-y-auto">
                {selectedMessage.bodyText || selectedMessage.snippet || '(Message vide)'}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compose Email Modal */}
      {isComposeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="compose-email-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsComposeOpen(false);
          }}
        >
          <div className="w-full max-w-lg bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3
                id="compose-email-title"
                className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Nouvel e-mail Gmail
              </h3>
              <button
                type="button"
                onClick={() => setIsComposeOpen(false)}
                aria-label="Fermer la fenêtre de rédaction"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRequestSend} className="space-y-3.5">
              <div>
                <label
                  htmlFor="gmail-to"
                  className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                >
                  Destinataire
                </label>
                <input
                  id="gmail-to"
                  type="email"
                  required
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                  placeholder="enseignant@universite.fr"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="gmail-subject"
                  className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                >
                  Objet
                </label>
                <input
                  id="gmail-subject"
                  type="text"
                  required
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder="Question sur le devoir à rendre"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="gmail-body"
                  className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                >
                  Message
                </label>
                <textarea
                  id="gmail-body"
                  rows={5}
                  required
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  placeholder="Bonjour, j'aurais une question concernant..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsComposeOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors inline-flex items-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  Envoyer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mandatory Explicit Confirmation Modal for Gmail Mutations */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="gmail-confirm-title"
        >
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6">
            <h3
              id="gmail-confirm-title"
              className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              {pendingConfirm.type === 'send' && 'Confirmer l’envoi de l’e-mail'}
              {pendingConfirm.type === 'trash' && 'Déplacer cet e-mail vers la corbeille ?'}
              {pendingConfirm.type === 'mark_read' && 'Marquer cet e-mail comme lu ?'}
            </h3>

            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {pendingConfirm.type === 'send' &&
                `Voulez-vous vraiment envoyer le message « ${pendingConfirm.subject} » à ${pendingConfirm.to} depuis votre compte Gmail ?`}
              {pendingConfirm.type === 'trash' &&
                `Le message « ${pendingConfirm.message.subject} » de ${cleanSenderName(pendingConfirm.message.from)} sera déplacé vers votre corbeille Gmail.`}
              {pendingConfirm.type === 'mark_read' &&
                `Le libellé Non lu sera retiré du message « ${pendingConfirm.message.subject} » dans votre boîte Gmail.`}
            </p>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={executingConfirm}
                onClick={() => setPendingConfirm(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={executingConfirm}
                onClick={handleConfirmExecution}
                className={`min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold text-white transition-colors disabled:opacity-60 ${
                  pendingConfirm.type === 'trash'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {executingConfirm
                  ? 'Traitement...'
                  : pendingConfirm.type === 'send'
                    ? 'Confirmer et envoyer'
                    : pendingConfirm.type === 'trash'
                      ? 'Mettre à la corbeille'
                      : 'Confirmer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
