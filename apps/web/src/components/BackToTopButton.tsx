import { ArrowUp } from 'lucide-react';

export default function BackToTopButton({ visible }: { visible: boolean }) {
  if (!visible) return null;

  return (
    <button
      type="button"
      aria-label="Retour en haut de page"
      title="Retour en haut"
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 grid h-12 w-12 place-items-center rounded-full bg-brand text-white shadow-lg transition hover:-translate-y-1 hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:right-6"
      onClick={() => window.scrollTo({
        top: 0,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      })}
    >
      <ArrowUp size={21} aria-hidden="true" />
    </button>
  );
}
