import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { Login } from './pages/Login';

// Organizer views
import { OrganizerLayout } from './pages/organizer/OrganizerLayout';
import { OrganizerOverview } from './pages/organizer/Overview';
import { OrganizerEvents } from './pages/organizer/Events';
import { EventDetails } from './pages/organizer/EventDetails';
import { EventParticipants } from './pages/organizer/EventParticipants';
import { OrganizerHistory } from './pages/organizer/History';
import { Settings } from './pages/organizer/Settings';

// Participant views
import { ParticipantLayout } from './pages/participant/ParticipantLayout';
import { ParticipantOverview } from './pages/participant/Overview';
import { BrowseEvents } from './pages/participant/BrowseEvents';
import { ParticipantHistory } from './pages/participant/History';
import { LandingPage } from './pages/LandingPage';
import { LegalPage } from './pages/LegalPage';
import { ReceptionistLayout } from './pages/receptionist/ReceptionistLayout';
import { ReceptionistEvents } from './pages/receptionist/ReceptionistEvents';

const ProtectedRoute = ({ children, allowedRole }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="loading-center" style={{ height: '100vh' }}>
        <div className="spinner" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRole && user.role !== allowedRole) {
    const roleHome = user.role === 'organizer' ? '/organizer/overview' : user.role === 'receptionist' ? '/receptionist/events' : '/participant/overview';
    return <Navigate to={roleHome} replace />;
  }

  return children;
};

export const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/terms" element={<LegalPage document="terms" />} />
            <Route path="/privacy" element={<LegalPage document="privacy" />} />

            {/* Organizer Routes */}
            <Route 
              path="/organizer" 
              element={
                <ProtectedRoute allowedRole="organizer">
                  <OrganizerLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="overview" replace />} />
              <Route path="overview" element={<OrganizerOverview />} />
              <Route path="events" element={<OrganizerEvents />} />
              <Route path="events/:id" element={<EventDetails />} />
              <Route path="events/:id/participants" element={<EventParticipants />} />
              <Route path="history" element={<OrganizerHistory />} />
              <Route path="settings" element={<Settings />} />
            </Route>

            {/* Participant Routes */}
            <Route 
              path="/participant" 
              element={
                <ProtectedRoute allowedRole="participant">
                  <ParticipantLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="overview" replace />} />
              <Route path="overview" element={<ParticipantOverview />} />
              <Route path="browse" element={<BrowseEvents />} />
              <Route path="history" element={<ParticipantHistory />} />
              <Route path="settings" element={<Settings />} />
            </Route>

            {/* Receptionist read-only event access */}
            <Route
              path="/receptionist"
              element={
                <ProtectedRoute allowedRole="receptionist">
                  <ReceptionistLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="events" replace />} />
              <Route path="events" element={<ReceptionistEvents />} />
            </Route>

            {/* Catch-all redirection */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
