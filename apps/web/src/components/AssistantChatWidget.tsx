import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, MessageCircle, Send, Sparkles, X } from 'lucide-react';

export type AiMessage = { role: 'user' | 'assistant'; content: string };

type AssistantChatWidgetProps = {
  authenticated: boolean;
  messages: AiMessage[];
  draft: string;
  submitting: boolean;
  error: string;
  onDraftChange: (draft: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onRequireAuth?: () => void;
};

export default function AssistantChatWidget({
  authenticated,
  messages,
  draft,
  submitting,
  error,
  onDraftChange,
  onSubmit,
  onRequireAuth
}: AssistantChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open && authenticated) inputRef.current?.focus();
  }, [open, authenticated]);

  return (
    <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-50 sm:right-6">
      {open && (
        <section
          id="assistant-widget-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="assistant-widget-title"
          className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex h-[min(34rem,calc(100dvh-7rem))] min-h-72 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-16 sm:right-0 sm:w-[min(24rem,calc(100vw-3rem))]"
        >
          <header className="flex items-center justify-between gap-3 bg-ink px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10">
                <Bot size={19} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 id="assistant-widget-title" className="truncate text-sm font-bold">Assistant IA SMG</h2>
                <p className="truncate text-xs text-white/70">Ollama local</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Fermer le chat"
              onClick={() => setOpen(false)}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          {error && authenticated && <p role="alert" className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">{error}</p>}
          {authenticated ? (
            <>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-live="polite" aria-label="Conversation avec l’assistant">
                {messages.length === 0 ? (
                  <div className="grid min-h-full place-items-center text-center">
                    <div className="max-w-xs">
                      <Sparkles size={26} className="mx-auto text-brand" aria-hidden="true" />
                      <h3 className="mt-3 text-sm font-semibold text-ink">Comment puis-je vous aider ?</h3>
                      <p className="mt-2 text-xs leading-5 text-slate-500">
                        Posez une question sur SMG ou demandez un conseil. L’assistant ne consulte pas les données privées de votre entreprise.
                      </p>
                    </div>
                  </div>
                ) : (
                  messages.map((message, index) => (
                    <div key={`${index}-${message.role}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <p className={`max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2.5 text-sm leading-5 ${message.role === 'user' ? 'bg-brand text-white' : 'bg-slate-100 text-slate-800'}`}>
                        {message.content}
                      </p>
                    </div>
                  ))
                )}
                {submitting && <p className="text-xs text-slate-500" role="status">L’assistant réfléchit…</p>}
              </div>
              <form onSubmit={onSubmit} className="flex items-end gap-2 border-t border-slate-100 p-3">
                <label className="sr-only" htmlFor="assistant-widget-message">Votre message</label>
                <textarea
                  ref={inputRef}
                  id="assistant-widget-message"
                  value={draft}
                  onChange={(event) => onDraftChange(event.target.value)}
                  placeholder="Écrivez votre question…"
                  rows={2}
                  maxLength={4000}
                  className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  disabled={submitting}
                />
                <button
                  type="submit"
                  aria-label="Envoyer le message"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={submitting || !draft.trim()}
                >
                  <Send size={17} aria-hidden="true" />
                </button>
              </form>
            </>
          ) : (
            <div className="grid flex-1 place-items-center p-5 text-center">
              <div className="max-w-xs">
                <Sparkles size={26} className="mx-auto text-brand" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-semibold text-ink">Votre assistant SMG</h3>
                <p className="mt-2 text-xs leading-5 text-slate-500">Connectez-vous pour discuter avec l’assistant IA local.</p>
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="mt-4 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover"
                >
                  Se connecter
                </button>
              </div>
            </div>
          )}
        </section>
      )}
      <button
        type="button"
        aria-label={open ? 'Fermer le chat IA' : 'Ouvrir le chat IA'}
        aria-expanded={open}
        aria-controls={open ? 'assistant-widget-panel' : undefined}
        title={open ? 'Fermer le chat' : 'Discuter avec l’assistant IA'}
        onClick={() => setOpen((isOpen) => !isOpen)}
        className="flex h-14 items-center justify-center gap-2 rounded-full bg-brand px-4 text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-brand-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        {open ? <X size={21} aria-hidden="true" /> : <MessageCircle size={21} aria-hidden="true" />}
        <span className="hidden text-sm font-semibold sm:inline">{open ? 'Fermer' : 'Assistant IA'}</span>
      </button>
    </div>
  );
}
