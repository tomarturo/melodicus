import { useMemo } from 'react';
import { Box, Flex, chakra, useMultiStyleConfig } from '@chakra-ui/react';
import { loopInk } from '../../theme/loopColors';
import { loopFamilies } from '../player/loopFamilies';
import type { SavedSongWithLoops } from '../sections/types';

/**
 * A song's loops by name, each with its family's colour from the song page,
 * in the order they play. The first few, then "+N more".
 */
const LoopChips = ({ loops, max }: { loops: SavedSongWithLoops['loops']; max: number }) => {
  const styles = useMultiStyleConfig('LoopChip', {});
  // Families come from all of the song's loops, shown or not, as on its page.
  const families = useMemo(() => loopFamilies(loops.map((loop, index) => ({ ...loop, id: String(index) }))), [loops]);
  const shown = loops.slice(0, max);
  const rest = loops.length - shown.length;
  return (
    <Flex as="ul" aria-label="Loops" listStyleType="none" wrap="wrap" gap="1.5">
      {shown.map((loop, index) => (
        <chakra.li key={`${loop.start_time}-${index}`} __css={styles.chip} sx={{ '--chip-color': loopInk(families.get(String(index))?.hue ?? 0) }}>
          <Box as="span" __css={styles.dot} />
          {loop.name || 'Unnamed'}
        </chakra.li>
      ))}
      {rest > 0 && (
        <Flex as="li" align="center" h="7" px="1" fontSize="13px" color="m3.onSurfaceVariant">
          +{rest} more
        </Flex>
      )}
    </Flex>
  );
};

export default LoopChips;
