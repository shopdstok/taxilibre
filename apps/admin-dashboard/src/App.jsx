import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Drivers from './pages/Drivers';
import Rides from './pages/Rides';
import Users from './pages/Users';
import Revenue from './pages/Revenue';
import Support from './pages/Support';
import SurgePricing from './pages/SurgePricing';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuthStore } from './stores/authStore';

function App() {
  const { checkAuth } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // NOTE: do not gate the whole tree on auth loading here. Unmounting the
  // <Router> while the login mutation flips isLoading would remount it after
  // the Login's navigate(), leaving the URL on /dashboard while the old route
  // (/login) stays rendered. ProtectedRoute already shows its own loader.
  return (
    <Router>
      <Toaster position="top-center" />
      <Routes>
        {/* Route publique */}
        <Route path="/login" element={<Login />} />

        {/* Routes protégées */}
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/drivers"   element={<ProtectedRoute><Drivers /></ProtectedRoute>} />
        <Route path="/rides"     element={<ProtectedRoute><Rides /></ProtectedRoute>} />
        <Route path="/users"     element={<ProtectedRoute><Users /></ProtectedRoute>} />
        <Route path="/revenue"   element={<ProtectedRoute><Revenue /></ProtectedRoute>} />
        <Route path="/surge"     element={<ProtectedRoute><SurgePricing /></ProtectedRoute>} />
        <Route path="/support"   element={<ProtectedRoute><Support /></ProtectedRoute>} />
        <Route path="/settings"  element={<ProtectedRoute><Settings /></ProtectedRoute>} />

        {/* Redirection racine et page 404 */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  );
}

export default App;