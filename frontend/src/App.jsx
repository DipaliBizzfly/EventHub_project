import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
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

const ProtectedRoute = ({ children, allowedRole }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-center" style={{ height: '100vh' }}>
        <div className="spinner" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRole && user.role !== allowedRole) {
    return <Navigate to={user.role === 'organizer' ? '/organizer/overview' : '/participant/overview'} replace />;
  }

  return children;
};

export const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <Routes>
            <Route path="/login" element={<Login />} />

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

            {/* Catch-all redirection */}
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
