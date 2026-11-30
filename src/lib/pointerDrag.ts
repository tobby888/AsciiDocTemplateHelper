export interface PointerDragOptions<T> {
  event: PointerEvent;
  label: string;
  payload: T;
  targetAttr: string;
  onHoverChange: (targetValue: string | null) => void;
  onDrop: (targetValue: string, payload: T) => void;
  onEnd?: () => void;
}

/**
 * Pure Pointer-Events drag & drop helper.
 * Works 100% reliably inside Tauri v2 WebView2, WKWebView, WebKitGTK, and browsers
 * where native HTML5 drag-and-drop is intercepted or flaky.
 */
export function startPointerDrag<T>(opts: PointerDragOptions<T>): void {
  if (opts.event.button !== 0) return;
  // Prevent native text selection / WebView2 gesture cancellation during drag
  opts.event.preventDefault();

  const startX = opts.event.clientX;
  const startY = opts.event.clientY;
  let started = false;
  let ghost: HTMLDivElement | null = null;
  let lastTarget: string | null = null;

  const prevUserSelect = document.body.style.userSelect;
  const prevCursor = document.body.style.cursor;

  function createGhost(x: number, y: number) {
    const el = document.createElement('div');
    el.className = 'pointer-drag-ghost';
    el.textContent = opts.label;
    el.style.left = `${x + 12}px`;
    el.style.top = `${y + 12}px`;
    document.body.appendChild(el);
    return el;
  }

  function findDropTarget(x: number, y: number): string | null {
    const elements = document.elementsFromPoint(x, y);
    for (const el of elements) {
      if (!(el instanceof HTMLElement)) continue;
      const hit = el.closest(`[${opts.targetAttr}]`);
      if (hit instanceof HTMLElement) {
        return hit.getAttribute(opts.targetAttr);
      }
    }
    return null;
  }

  function onMove(ev: PointerEvent) {
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;

    if (!started) {
      if (Math.hypot(dx, dy) < 4) return;
      started = true;
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'grabbing';
      ghost = createGhost(ev.clientX, ev.clientY);
    }

    if (ghost) {
      ghost.style.left = `${ev.clientX + 12}px`;
      ghost.style.top = `${ev.clientY + 12}px`;
    }

    const hit = findDropTarget(ev.clientX, ev.clientY);
    if (hit !== lastTarget) {
      lastTarget = hit;
      opts.onHoverChange(hit);
    }
  }

  function cleanup(ev?: PointerEvent) {
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onCancel, true);

    if (ghost) {
      ghost.remove();
      ghost = null;
    }

    document.body.style.userSelect = prevUserSelect;
    document.body.style.cursor = prevCursor;

    const finalTarget =
      started && ev ? findDropTarget(ev.clientX, ev.clientY) ?? lastTarget : null;

    opts.onHoverChange(null);

    if (started && finalTarget !== null) {
      opts.onDrop(finalTarget, opts.payload);
    }
    opts.onEnd?.();
  }

  function onUp(ev: PointerEvent) {
    cleanup(ev);
  }

  function onCancel() {
    cleanup();
  }

  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onCancel, true);
}
