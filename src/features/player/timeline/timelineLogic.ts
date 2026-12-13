import type { Section } from '../../sections/types';

/**
 * Where to scroll so the playhead stays in view, or null to stay put. Rather
 * than keeping the playhead centred (which moves the track on every tick), the
 * view jumps a page when the playhead nears either edge, landing it a quarter
 * of the way in.
 */
export function followScrollLeft({
  playheadPx,
  scrollLeft,
  viewWidth,
  contentWidth,
}: {
  playheadPx: number;
  scrollLeft: number;
  viewWidth: number;
  contentWidth: number;
}): number | null {
  if (contentWidth <= viewWidth) return null;
  const margin = viewWidth * 0.05;
  if (playheadPx >= scrollLeft + margin && playheadPx <= scrollLeft + viewWidth - margin) return null;
  const target = playheadPx - viewWidth * 0.25;
  return Math.min(Math.max(target, 0), contentWidth - viewWidth);
}


const toSeconds = (value: unknown): number =>
  value === null || value === undefined || value === '' ? NaN : Number(value);

/** Sections that can be drawn: finite bounds with the end after the start. */
function drawableSections(sections: Section[]): Section[] {
  return sections.filter((section) => {
    const start = toSeconds(section.start_time);
    const end = toSeconds(section.end_time);
    return Number.isFinite(start) && Number.isFinite(end) && end > start;
  });
}

/**
 * The loop player's order: by start, and of loops that start together the
 * longer first, so a solo comes before the parts inside it. Then by id, so
 * ties stay put. Unusable entries are left out.
 */
export function outerFirst(sections: Section[]): Section[] {
  return drawableSections(sections).sort(
    (a, b) => a.start_time - b.start_time || b.end_time - a.end_time || a.id.localeCompare(b.id),
  );
}
