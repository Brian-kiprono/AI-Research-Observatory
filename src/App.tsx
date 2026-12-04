import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/feedback/ErrorBoundary.tsx';
import { LoadingSkeletonList } from './components/feedback/States.tsx';
import { AppShell } from './components/layout/AppShell.tsx';
import { AuthProvider } from './features/authentication/AuthContext.tsx';
import { useObservatoryStore } from './stores/observatoryStore.ts';

const HomePage = lazy(() => import('./pages/Home/HomePage.tsx'));
const PapersPage = lazy(() => import('./pages/Research/PapersPage.tsx'));
const PaperDetailPage = lazy(() => import('./pages/Research/PaperDetailPage.tsx'));
const ModelsPage = lazy(() => import('./pages/Models/ModelsPage.tsx'));
const ModelDetailPage = lazy(() => import('./pages/Models/ModelDetailPage.tsx'));
const DiscoveriesPage = lazy(() => import('./pages/Discoveries/DiscoveriesPage.tsx'));
const InstitutionsPage = lazy(() => import('./pages/Institutions/InstitutionsPage.tsx'));
const DatasetsPage = lazy(() => import('./pages/Datasets/DatasetsPage.tsx'));
const TopicsPage = lazy(() => import('./pages/Topics/TopicsPage.tsx'));
const TopicDetailPage = lazy(() => import('./pages/Topics/TopicDetailPage.tsx'));
const SearchPage = lazy(() => import('./pages/Search/SearchPage.tsx'));
const LibraryPage = lazy(() => import('./pages/Library/LibraryPage.tsx'));
const WorkspacePage = lazy(() => import('./pages/Workspace/WorkspacePage.tsx'));
const AssistantPage = lazy(() => import('./pages/Assistant/AssistantPage.tsx'));
const SettingsPage = lazy(() => import('./pages/Settings/SettingsPage.tsx'));

function NotFoundPage() {
  return (
    <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-8 text-center max-w-lg mx-auto my-8 space-y-3">
      <h1 className="text-xl font-semibold">Route Not Found</h1>
      <p className="text-sm text-slate-500">
        The requested observatory page does not exist.
      </p>
      <Link
        to="/"
        className="inline-block px-4 py-2 text-xs font-medium rounded-md bg-cyan-600 text-white"
      >
        Return to Overview
      </Link>
    </div>
  );
}

export default function App() {
  const theme = useObservatoryStore((s) => s.theme);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <AppShell>
            <Suspense fallback={<LoadingSkeletonList count={4} />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/research" element={<PapersPage />} />
                <Route path="/research/paper" element={<PaperDetailPage />} />
                <Route path="/models" element={<ModelsPage />} />
                <Route path="/models/detail" element={<ModelDetailPage />} />
                <Route path="/discoveries" element={<DiscoveriesPage />} />
                <Route path="/institutions" element={<InstitutionsPage />} />
                <Route path="/datasets" element={<DatasetsPage />} />
                <Route path="/topics" element={<TopicsPage />} />
                <Route path="/topics/:slug" element={<TopicDetailPage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/library" element={<LibraryPage />} />
                <Route path="/workspace" element={<WorkspacePage />} />
                <Route path="/assistant" element={<AssistantPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </AppShell>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
