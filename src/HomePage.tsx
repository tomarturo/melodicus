import { Fragment, useRef } from 'react';
import { Box, Container, Heading, Text, VStack, Flex } from '@chakra-ui/react'
import SongSearchBar from './components/SongSearchBar';
import HomeStory from './features/home/HomeStory';
import RecentSongs from './features/home/RecentSongs';
import { useSavedSongsQuery } from './features/sections/queries';

const HomePage = () => {
  const panelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // The call to action at the bottom: back up to the song search, ready to type.
  const goToSearch = () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    panelRef.current?.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    // The panel does the scrolling, not the focus.
    searchInputRef.current?.focus({ preventScroll: true });
  };
  const savedSongs = useSavedSongsQuery();
  const songs = savedSongs.data ?? [];

  return (
    <>
      <Flex ref={panelRef} direction="column" flex="1" pt='12' bg='bg.panel' borderRadius={['none', 'none', 'xl']} minH="0" overflowY="auto" overscrollBehavior="contain">
        <Container maxW='3xl'>
          <VStack>
            <Flex mb='8' gap={8} direction={'column'}>
              <Heading as='h1' size='3xl' color='fg.strong' textAlign="center">Learn the songs & licks you love</Heading>
              {/* Each phrase holds together, so a line only breaks between them:
                  never "the hard parts" alone on a line. */}
              <Text fontSize={{ base: 'lg', sm: 'xl' }} color='fg.default' align="center">
                {['Any song on YouTube.', 'Unlimited loops.', 'Slow down the hard parts.'].map((phrase, i) => (
                  <Fragment key={phrase}>
                    {i > 0 && ' '}
                    <Box as='span' whiteSpace='nowrap'>{phrase}</Box>
                  </Fragment>
                ))}
              </Text>
            </Flex>
            <Box w='100%' maxW='2xl'>
              <SongSearchBar inputRef={searchInputRef} />
            </Box>
          </VStack>
        </Container>
        {/* Below the search: someone's recent songs once they have some, the
            product story until then. Nothing while that's still unknown. */}
        {!savedSongs.isPending && (
          <Container maxW="5xl" mt={{ base: 12, md: 16 }} pb={{ base: 14, md: 20 }}>
            {songs.length > 0 ? <RecentSongs songs={songs} /> : <HomeStory onFindSong={goToSearch} />}
          </Container>
        )}
      </Flex>
    </>
  );
};

export default HomePage;