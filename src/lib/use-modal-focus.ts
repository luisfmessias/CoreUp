import { useEffect, type RefObject } from "react";

const focusable = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Mantém o Tab dentro da janela aberta e devolve o foco a quem a abriu quando ela fecha.
export function useModalFocus(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const container = ref.current;
    const previousFocus = document.activeElement as HTMLElement | null;

    if (!container) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") {
        return;
      }

      const items = [...container.querySelectorAll<HTMLElement>(focusable)].filter(
        (item) => item.tabIndex >= 0 && item.getClientRects().length > 0 && getComputedStyle(item).visibility !== "hidden"
      );
      const first = items[0];
      const last = items[items.length - 1];

      if (!first) {
        event.preventDefault();
      } else if (event.shiftKey && (document.activeElement === first || document.activeElement === container)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    container.addEventListener("keydown", onKeyDown);

    return () => {
      container.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [ref]);
}
