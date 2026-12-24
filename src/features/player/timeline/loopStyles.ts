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
