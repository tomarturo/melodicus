import { useRef, type FormEvent } from 'react';
import { Box, Button, Flex, Input, VStack, useBreakpointValue } from '@chakra-ui/react';
import Sheet from '../../../components/Sheet';

// Quick-add words, capitalized as they'd start a name ("Solo"). Added after a
// word they're lowercase, in the app's sentence case: "Verse riff". The parts
// people learn by ear come first, then a song's sections in the order they play.
export const NAME_WORDS = ['Melody', 'Solo', 'Intro', 'Verse', 'Chorus', 'Bridge', 'Outro', 'Riff', 'Lick'];
// Numbers, and letters for sections (A, B), which stay uppercase: "Solo A".
const NAME_NUMBERS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const NAME_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
export const NAME_MARKS = [...NAME_NUMBERS, ...NAME_LETTERS];

// On a phone the rows scroll sideways with no scrollbar; a fade at the right
// edge shows there's more. The rows end with matching padding, so the last
// chip can scroll clear of the fade.
const FADE_WIDTH = '40px';
const scrollRow = {
  scrollbarWidth: 'none',
  '&::-webkit-scrollbar': { display: 'none' },
  maskImage: `linear-gradient(to right, black calc(100% - ${FADE_WIDTH}), transparent)`,
  WebkitMaskImage: `linear-gradient(to right, black calc(100% - ${FADE_WIDTH}), transparent)`,
} as const;

/** The name with a suggestion added: a word after the first is lowercased; numbers and letters keep their case. */
export const addToName = (name: string, text: string) => {
  const current = name.trimEnd();
  if (!current) return text;
  return `${current} ${NAME_MARKS.includes(text) ? text : text.toLowerCase()}`;
};

interface NameLoopSheetProps {
  isOpen: boolean;
  name: string;
  /** Every change, as it's made, so the loop's row behind the sheet shows it too. */
  onName: (name: string) => void;
  /** Done, or the sheet closed: the loop keeps the name it has. */
  onDone: () => void;
  /** Skip: the loop goes on unnamed. */
  onSkip: () => void;
}

/**
 * The first step of a new loop: its name, built in a tap or two from words
 * and numbers. The keyboard comes up only if the name field itself is
 * tapped. Then the loop's edges are set, with the name in the header, where
 * it can still be changed.
 */
const NameLoopSheet = ({ isOpen, name, onName, onDone, onSkip }: NameLoopSheetProps) => {
  // Focus goes to Done rather than the field, so the keyboard stays down.
  const doneRef = useRef<HTMLButtonElement>(null);
  // The same breakpoint as the sheet's: a phone's sheet, or a dialog.
  const isPhone = useBreakpointValue({ base: true, md: false }, { ssr: false }) ?? false;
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
  return (
    <Sheet
      isOpen={isOpen}
      onClose={onDone}
      title="Name this loop"
      initialFocusRef={doneRef}
      // Wide enough for each row of chips on one line.
      size="3xl"
      contentProps={{
        as: 'form',
        onSubmit: (event: FormEvent) => {
          event.preventDefault();
          onDone();
        },
      }}
      footer={
        <>
          <Button variant="quiet" onClick={onSkip}>
            Skip
          </Button>
          <Button ref={doneRef} type="submit" variant="loud">
            Done
          </Button>
        </>
      }
    >
      <VStack align="stretch" spacing="5">
        <Input
          aria-label="Loop name"
          placeholder="Tap words below, or type"
          value={name}
          maxLength={40}
          autoComplete="off"
          rounded="full"
          variant="filled"
          bg="bg.muted"
          fontSize="16px"
          _hover={{ bg: 'bg.mutedHover' }}
          _focus={{ bg: 'bg.muted', borderColor: 'border.focus' }}
          _placeholder={{ opacity: 1, color: 'fg.placeholder' }}
          onChange={(event) => onName(event.target.value)}
        />
        {/* Words, numbers, then letters: a row each, which on a phone scrolls
            sideways, and in the wider dialog fits on one line. */}
        <VStack role="group" aria-label="Add to the name" align="stretch" spacing={isPhone ? '2' : '3'} mx={isPhone ? '-6' : undefined}>
          {[NAME_WORDS, NAME_NUMBERS, NAME_LETTERS].map((items) =>
            isPhone ? (
              <Box key={items[0]} overflowX="auto" sx={scrollRow}>
                <Flex gap="1.5" minW="max-content" pl="6" pr={FADE_WIDTH}>
                  {chips(items)}
                </Flex>
              </Box>
            ) : (
              <Flex key={items[0]} wrap="wrap" gap={items === NAME_WORDS ? '2' : '1.5'}>
                {chips(items)}
              </Flex>
            ),
          )}
        </VStack>
      </VStack>
    </Sheet>
  );
};

export default NameLoopSheet;
