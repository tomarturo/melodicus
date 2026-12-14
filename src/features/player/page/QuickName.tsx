import { Box, Button, Flex } from '@chakra-ui/react';

// Quick-add words, capitalized as they'd start a name ("Solo"). Added after a
// word they're lowercase, in the app's sentence case: "Verse riff". The parts
// people learn by ear come first, then a song's sections in the order they play.
export const NAME_WORDS = ['Melody', 'Solo', 'Intro', 'Verse', 'Chorus', 'Bridge', 'Outro', 'Riff', 'Lick'];
// Numbers, and letters for sections (A, B), which stay uppercase: "Solo A".
export const NAME_MARKS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'A', 'B', 'C', 'D', 'E', 'F', 'G'];

/** The name with a suggestion added: a word after the first is lowercased; numbers and letters keep their case. */
export const addToName = (name: string, text: string) => {
  const current = name.trimEnd();
  if (!current) return text;
  return `${current} ${NAME_MARKS.includes(text) ? text : text.toLowerCase()}`;
};

// On a phone, or a short wide window, the rows scroll sideways with no scrollbar; a fade at the right
// edge shows there's more. The rows end with matching padding, so the last
// chip can scroll clear of the fade.
const FADE_WIDTH = '40px';
const scrollRow = {
  scrollbarWidth: 'none',
  '&::-webkit-scrollbar': { display: 'none' },
  maskImage: `linear-gradient(to right, black calc(100% - ${FADE_WIDTH}), transparent)`,
  WebkitMaskImage: `linear-gradient(to right, black calc(100% - ${FADE_WIDTH}), transparent)`,
} as const;

interface QuickNameProps {
  name: string;
  onName: (name: string) => void;
  /**
   * wrap: tablets and desktop, words and numbers on one row where both fit,
   * or two. rows: phones, two rows that scroll sideways. row: short wide
   * windows, one row that scrolls, words then numbers.
   */
  layout: 'wrap' | 'rows' | 'row';
}

/**
 * Words and numbers that build a loop's name in a tap or two, without
 * bringing up the keyboard: it comes up only when the name itself is tapped.
 */
const QuickName = ({ name, onName, layout }: QuickNameProps) => {
  const chips = (items: string[]) =>
    items.map((item) => (
      <Button
        key={item}
        variant="suggestion"
        size="sm"
        flexShrink={0}
        minW={item.length === 1 ? '36px' : undefined}
        px={item.length === 1 ? '0' : undefined}
        fontWeight="500"
        onClick={() => onName(addToName(name, item))}
      >
        {item}
      </Button>
    ));
  if (layout === 'wrap') {
    return (
      // Words and numbers share a row where both fit, and wrap as two whole rows where they don't.
      <Flex role="group" aria-label="Add to the name" wrap="wrap" columnGap="5" rowGap="2">
        <Flex gap="1.5">{chips(NAME_WORDS)}</Flex>
        <Flex gap="1.5">{chips(NAME_MARKS)}</Flex>
      </Flex>
    );
  }
  return (
    <Flex role="group" aria-label="Add to the name" direction="column" gap="1.5" mx="-4">
      {(layout === 'row' ? [[...NAME_WORDS, ...NAME_MARKS]] : [NAME_WORDS, NAME_MARKS]).map((items) => (
        <Box key={items[0]} overflowX="auto" sx={scrollRow}>
          <Flex gap="1.5" minW="max-content" pl="4" pr={FADE_WIDTH}>
            {chips(items)}
          </Flex>
        </Box>
      ))}
    </Flex>
  );
};

export default QuickName;
