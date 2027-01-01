import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Toaster } from 'sonner';
import { AuthProvider } from './auth/AuthProvider';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { ScrollToTop } from './components/layout/ScrollToTop';
import HomePage from './pages/HomePage';

// Route-level code splitting: the catalog (home) ships eagerly; everything
// heavier — courses, lessons, search, auth — loads on demand.
const CoursesPage = lazy(() => import('./pages/CoursesPage'));
const CoursePage = lazy(() => import('./pages/CoursePage'));
const LessonPage = lazy(() => import('./pages/LessonPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const SourcesPage = lazy(() => import('./pages/SourcesPage'));
const PathsPage = lazy(() => import('./pages/PathsPage'));
const GlossaryPage = lazy(() => import('./pages/GlossaryPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const SignInPage = lazy(() => import('./pages/SignInPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function PageFallback() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16">
      <div className="h-8 w-1/3 animate-pulse rounded-lg bg-surface-2" />
      <div className="mt-6 h-[380px] animate-pulse rounded-2xl bg-surface-2" />
      <p className="mt-4 text-center font-mono text-[11px] text-muted/70">loading the moving parts…</p>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <AuthProvider>
          <ScrollToTop />
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-1.5 focus:text-sm focus:text-white"
          >
            Skip to content
          </a>
          <Header />
          <main id="main">
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/courses" element={<CoursesPage />} />
                <Route path="/course/:courseId" element={<CoursePage />} />
                <Route path="/course/:courseId/lesson/:lessonId" element={<LessonPage />} />
                <Route path="/paths" element={<PathsPage />} />
                <Route path="/paths/:pathId" element={<PathsPage />} />
                <Route path="/glossary" element={<GlossaryPage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/sources" element={<SourcesPage />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/sign-in" element={<SignInPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </main>
          <Footer />
          <Toaster position="bottom-right" richColors closeButton />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
