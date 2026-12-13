import { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { ChakraProvider } from '@chakra-ui/react';
import '@fontsource-variable/inter/opsz.css';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/work-sans';
import { createQueryClient } from './lib/queryClient';
import { theme } from './theme';
import { AuthProvider } from './contexts/AuthContext';
import GuestLoopsSync from './features/sections/GuestLoopsSync';
import AnalyticsTracker from './features/analytics/AnalyticsTracker';
import { AppShell } from './features/layout/AppShell';
import { CommandSearchProvider } from './features/search/CommandSearch';
import HomePage from './HomePage';
import AccountPage from './AccountPage';
import VideoPage from './VideoPage';
import SearchResults from './SearchResults';
import NullVideoPage from './NullVideoPage';
import SavedSongs from './SavedSongs';
import PrivacyPage from './PrivacyPage';

function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <ChakraProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <GuestLoopsSync />
          <AnalyticsTracker />
          <CommandSearchProvider>
            <AppShell>
              <Routes>
                <Route path="/" index element={<HomePage />} />
                <Route path="/video/:videoId" element={<VideoPage />} />
                <Route path="/video/null" element={<NullVideoPage />} />
                <Route path="/search/:query" element={<SearchResults />} />
                <Route path="/saved-songs" element={<SavedSongs />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
              </Routes>
            </AppShell>
          </CommandSearchProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ChakraProvider>
  );
}

export default App;
