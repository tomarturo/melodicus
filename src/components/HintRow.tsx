import type { ReactNode } from 'react';
import { Badge, Box, Text, type BadgeProps } from '@chakra-ui/react';

type HintTone = 'tip' | 'error';

// One line of hint text, and the badge's height.
const HINT_LINE = '20px';

/**
 * The small uppercase label (TIP, TRY AGAIN). A fixed-height flex box
 * with a line height of 1, so its letters sit in the middle rather than on
 * an inherited line box.
 */
export const HintBadge = ({ tone, children, ...rest }: { tone: HintTone; children: ReactNode } & BadgeProps) => (
  <Badge
    {...rest}
    colorScheme={tone === 'error' ? 'red' : 'purple'}
    display="inline-flex"
    alignItems="center"
    // The same height as a line of the text beside it, so centered on one line
    // or on two the badge lands on a whole pixel.
    h={HINT_LINE}
    px={1.5}
    lineHeight={1}
    flexShrink={0}
  >
    {/* The font's box leaves room for descenders that capitals never use, so
        the letters sat high. Trimming this block to cap height and baseline
        lets the flex centering center the letters themselves. Browsers
        without text-box (Firefox, for now) keep the line-height centering. */}
    <Box as="span" display="block" sx={{ textBox: 'trim-both cap alphabetic' }}>
      {children}
    </Box>
  </Badge>
);

interface HintRowProps {
  tone: HintTone;
  badge: string;
  children: ReactNode;
}

/**
 * A badge and its text, centered under a field: the tip, or the try-again
 * error it turns into. The badge sits in the text's first line, so on a
 * narrow screen the text wraps beneath it.
 */
const HintRow = ({ tone, badge, children }: HintRowProps) => (
  <Text
    role={tone === 'error' ? 'alert' : undefined}
    fontSize="sm"
    lineHeight={HINT_LINE}
    textAlign="center"
    // Inset like the search bar's text (its `bar` variant's px 5), so a
    // wrapped line never runs wider than the field's text above it.
    px="5"
    color={tone === 'error' ? 'red.500' : 'inherit'}
    // Wrapped, its lines come out even rather than leaving a word or two alone.
    sx={{ textWrap: 'balance' }}
  >
    {/* A line tall, aligned to the line's top, so it fills the first line exactly. */}
    <HintBadge tone={tone} verticalAlign="top" me="2">
      {badge}
    </HintBadge>
    {children}
  </Text>
);

export default HintRow;
