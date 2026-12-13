import { useState, type FormEvent, type Ref } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Icon, IconButton, Input, InputGroup, InputRightElement, Link } from '@chakra-ui/react';
import { ArrowUpRight, MagnifyingGlass } from '@phosphor-icons/react';
import { searchPath } from '../lib/youtube';
import { SONG_INPUT_ERRORS, readSongInput, songInputError, type SongInputError } from '../features/search/songInput';
import HintRow from './HintRow';

interface SongSearchBarProps {
  /** What's in the bar to begin with, such as the search on the results page. */
  initialValue?: string;
  inputRef?: Ref<HTMLInputElement>;
}

/**
 * One bar for finding a song: a song title and artist searches YouTube, a
 * YouTube link opens the video. With its pro tip below, which turns into
 * the reason when what was entered won't do.
 */
const SongSearchBar = ({ initialValue = '', inputRef }: SongSearchBarProps) => {
  const navigate = useNavigate();
  const [value, setValue] = useState(initialValue);
  // A link that came in as a search (an old address, say) shows its problem
  // straight away; an empty bar has none yet.
  const [error, setError] = useState<SongInputError | null>(() =>
    initialValue.trim() ? songInputError(readSongInput(initialValue)) : null,
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = readSongInput(value);
    const problem = songInputError(input);
    if (problem) {
      setError(problem);
      return;
    }
    if (input.kind === 'video') {
      navigate(`/video/${input.videoId}`);
      return;
    }
    if (input.kind !== 'search') return;
    localStorage.setItem('recentSearchQuery', input.query);
    navigate(searchPath(input.query));
  };

  return (
    <Box as="form" role="search" onSubmit={submit} noValidate w="100%">
      <InputGroup>
        <Input
          ref={inputRef}
          variant="bar"
          type="search"
          enterKeyHint="search"
          aria-label="Search for a song, or paste a link"
          placeholder="Search for a song, or paste a link"
          // The submit button's width, and a little air.
          pe="14"
          value={value}
          aria-invalid={error !== null}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
        />
        {/* The bar's height, so the button sits in its middle. */}
        <InputRightElement h="12" w="12">
          <IconButton type="submit" aria-label="Search" icon={<Icon as={MagnifyingGlass} boxSize="20px" />} variant="loud" size="md" />
        </InputRightElement>
      </InputGroup>
      <Box mt="3">
        <HintRow tone={error ? 'error' : 'tip'} badge={error ? 'try again' : 'pro tip'}>
          {error ? (
            SONG_INPUT_ERRORS[error]
          ) : (
            <>
              Be specific. Include a title and artist.{' '}
              <Link
                isExternal
                display="inline-flex"
                alignItems="center"
                gap="2px"
                fontWeight="semibold"
                color="fg.default"
                href="https://www.youtube.com/"
              >
                Open YouTube
                {/* Bold, to match the link's weight. */}
                <Icon as={ArrowUpRight} weight="bold" />
              </Link>{' '}
              find your next song, then paste the link here.
            </>
          )}
        </HintRow>
      </Box>
    </Box>
  );
};

export default SongSearchBar;
