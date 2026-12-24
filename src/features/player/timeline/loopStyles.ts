import { loopEdge, loopEdgeHover, loopEdgeSelected, loopFill } from '../../../theme/loopColors';
import type { LoopFamily } from '../loopFamilies';

export interface LoopBlockStyle {
  backgroundColor: string;
  borderColor: string;
  borderWidth: string;
}

/**
 * A loop's block on the timeline, from its family and state. A parent is a
 * faint frame around its children; a standalone loop and a child are
 * filled, every second child more strongly. Hover darkens the edge only.
 * Selected wins over all of these, and is the only state at full saturation.
 */
export function loopBlockStyle(
  { hue, role, alt }: Pick<LoopFamily, 'hue' | 'role' | 'alt'>,
  { selected = false, hovered = false }: { selected?: boolean; hovered?: boolean } = {},
): LoopBlockStyle {
  if (selected) return { backgroundColor: loopFill(hue, 0.32), borderColor: loopEdgeSelected(hue), borderWidth: '1.5px' };
  const alpha = role === 'parent' ? 0.07 : role === 'child' && alt ? 0.24 : 0.14;
  return { backgroundColor: loopFill(hue, alpha), borderColor: hovered ? loopEdgeHover(hue) : loopEdge(hue), borderWidth: '1px' };
}

export interface OverviewMarkStyle {
  backgroundColor: string;
  boxShadow?: string;
}

/** The ring around a selected mark, in the bar's colour, that parts it from its neighbours. */
const SELECTED_RING = '0 0 0 1.5px var(--chakra-colors-m3-surface)';

/**
 * A loop's mark on the overview bar, in its family's hue and never more
 * saturated than the timeline. The selected loop is filled in full, unless
 * other loops sit inside it: then it's a frame (its usual fill, with the
 * selected edge) and the loops inside it are stronger, so they still show.
 * Every second part of a family is a little stronger than the rest.
 */
export function overviewMarkStyle(
  { hue, alt }: Pick<LoopFamily, 'hue' | 'alt'>,
  { selected = false, hasParts = false, insideSelected = false }: { selected?: boolean; hasParts?: boolean; insideSelected?: boolean } = {},
): OverviewMarkStyle {
  if (selected && hasParts) return { backgroundColor: loopFill(hue, 0.38), boxShadow: `inset 0 0 0 1.5px ${loopEdgeSelected(hue)}, ${SELECTED_RING}` };
  if (selected) return { backgroundColor: loopFill(hue, 1), boxShadow: SELECTED_RING };
  if (insideSelected) return { backgroundColor: loopFill(hue, alt ? 0.75 : 0.55) };
  return { backgroundColor: loopFill(hue, alt ? 0.55 : 0.38) };
}
