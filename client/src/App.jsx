import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';

import { LandingPage } from './pages/LandingPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { OAuthCallbackPage } from './pages/OAuthCallbackPage.jsx';
import { OnboardingPage } from './pages/OnboardingPage.jsx';
import { ProfileEditorPage } from './pages/ProfileEditorPage.jsx';
import { EventsPage } from './pages/EventsPage.jsx';
import { EventDetailsPage } from './pages/EventDetailsPage.jsx';
import { DiscoverPage } from './pages/DiscoverPage.jsx';
import { MatchesPage } from './pages/MatchesPage.jsx';
import { ChatPage } from './pages/ChatPage.jsx';
import { TeamsPage } from './pages/TeamsPage.jsx';
import { TeamDetailsPage } from './pages/TeamDetailsPage.jsx';
import { PublicProfilePage } from './pages/PublicProfilePage.jsx';
import { OrganiserCreateEventPage } from './pages/OrganiserCreateEventPage.jsx';
import { OrganiserManageEventsPage } from './pages/OrganiserManageEventsPage.jsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.jsx';
import { AdminReportsPage } from './pages/AdminReportsPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/auth/callback" element={<OAuthCallbackPage />} />
              <Route path="/events" element={<EventsPage />} />
              <Route path="/events/:id" element={<EventDetailsPage />} />

              <Route
                path="/onboarding"
                element={
                  <ProtectedRoute>
                    <OnboardingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfileEditorPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/users/:id"
                element={
                  <ProtectedRoute>
                    <PublicProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/discover"
                element={
                  <ProtectedRoute allowedRoles={['BUILDER']} requireOnboarding>
                    <DiscoverPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/events/:id/discover"
                element={
                  <ProtectedRoute allowedRoles={['BUILDER']} requireOnboarding>
                    <DiscoverPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/matches"
                element={
                  <ProtectedRoute allowedRoles={['BUILDER']}>
                    <MatchesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/chat"
                element={
                  <ProtectedRoute allowedRoles={['BUILDER']}>
                    <ChatPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/chat/:matchId"
                element={
                  <ProtectedRoute allowedRoles={['BUILDER']}>
                    <ChatPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/teams"
                element={
                  <ProtectedRoute allowedRoles={['BUILDER']}>
                    <TeamsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/teams/:id"
                element={
                  <ProtectedRoute allowedRoles={['BUILDER']}>
                    <TeamDetailsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/organiser/events/new"
                element={
                  <ProtectedRoute allowedRoles={['ORGANISER', 'ADMIN']}>
                    <OrganiserCreateEventPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/organiser/events"
                element={
                  <ProtectedRoute allowedRoles={['ORGANISER', 'ADMIN']}>
                    <OrganiserManageEventsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/reports"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminReportsPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
