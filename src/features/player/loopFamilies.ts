import { FAMILY_HUES } from '../../theme/loopColors';

/**
 * parent: a root with at least one loop inside it. standalone: a root with
 * none. child: a loop inside another.
 */
export type LoopRole = 'parent' | 'standalone' | 'child';

export interface LoopFamily {
  /** The family's hue, 0–360: every loop in a family shares it. */
  hue: number;
  role: LoopRole;
  /** Every second child of a family, by start time: drawn stronger, so neighbours are easy to tell apart. */
  alt: boolean;
  /** The id of the family's root: the outermost loop around it, or itself. */
  rootId: string;
}

interface LoopSpan {
  id: string;
  start_time: number;
  end_time: number;
}

const length = (loop: LoopSpan) => loop.end_time - loop.start_time;

/**
 * Loops coloured by family, not one by one. A loop's root is the longest loop
 * that fully contains it (and is strictly longer); a loop inside none is its
 * own root, as is one that only partly overlaps another, and each of two
 * loops with the same range. Roots take the hues in start-time order, round
 * again after six; every loop inside takes its root's.
 *
 * Derived, never stored: a new root earlier than the others moves the later
 * families on to the next hue. Full track isn't a loop here and has no hue.
 */
export function loopFamilies(loops: readonly LoopSpan[]): Map<string, LoopFamily> {
  const rootOf = new Map<string, LoopSpan>();
  for (const loop of loops) {
    let root = loop;
    for (const other of loops) {
      if (other === loop || length(other) <= length(loop)) continue;
      if (other.start_time <= loop.start_time && other.end_time >= loop.end_time && length(other) > length(root)) root = other;
    }
    rootOf.set(loop.id, root);
  }
  // Each loop's parent: the shortest loop it sits inside.
  const parentOf = new Map<string, LoopSpan | null>(
    loops.map((loop) => [
      loop.id,
      loops.reduce<LoopSpan | null>(
        (best, other) =>
          other !== loop &&
          length(other) > length(loop) &&
          other.start_time <= loop.start_time &&
          other.end_time >= loop.end_time &&
          (!best || length(other) < length(best))
            ? other
            : best,
        null,
      ),
    ]),
  );
  // Every second loop under the same parent, by start, is alt: neighbours
  // differ at every level.
  const altIds = new Set<string>();
  for (const parent of loops) {
    loops
      .filter((loop) => parentOf.get(loop.id) === parent)
      .sort((a, b) => a.start_time - b.start_time || b.end_time - a.end_time || a.id.localeCompare(b.id))
      .forEach((loop, index) => index % 2 === 1 && altIds.add(loop.id));
  }

  const byStart = (a: LoopSpan, b: LoopSpan) => a.start_time - b.start_time || b.end_time - a.end_time || a.id.localeCompare(b.id);
  const roots = loops.filter((loop) => rootOf.get(loop.id) === loop).sort(byStart);
  const hueOf = new Map(roots.map((root, index) => [root.id, FAMILY_HUES[index % FAMILY_HUES.length]!]));

  const families = new Map<string, LoopFamily>();
  for (const root of roots) {
    const children = loops.filter((loop) => loop !== root && rootOf.get(loop.id) === root).sort(byStart);
    const hue = hueOf.get(root.id)!;
    families.set(root.id, { hue, role: children.length > 0 ? 'parent' : 'standalone', alt: false, rootId: root.id });
    children.forEach((child) => families.set(child.id, { hue, role: 'child', alt: altIds.has(child.id), rootId: root.id }));
  }
  return families;
}
