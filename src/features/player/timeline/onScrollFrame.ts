/**
 * Calls `listener` when the element scrolls, at most once a frame. Returns
 * the unsubscribe.
 */
export function onScrollFrame(element: HTMLElement, listener: () => void): () => void {
  let frame = 0;
  const onScroll = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      listener();
    });
  };
  element.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    element.removeEventListener('scroll', onScroll);
    if (frame) cancelAnimationFrame(frame);
  };
}
