import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { signInAnonymously } from 'firebase/auth';
import { useEffect, useState, createContext, useContext } from 'react';
import { auth, db } from './lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { UserProfile } from './types';
import { ThemeProvider } from './contexts/ThemeContext';

// Pages
import Login from './pages/Login';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import POS from './pages/POS';
import Inventory from './pages/Inventory';
import Customers from './pages/Customers';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Admin from './pages/Admin';
import Upgrade from './pages/Upgrade';
import Layout from './components/Layout';

interface AuthContextType {
  user: any;
  profile: UserProfile | null;
  loading: boolean;
  login: (profile: UserProfile) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({ 
  user: null, 
  profile: null, 
  loading: true,
  login: () => {},
  logout: () => {}
});

export const useAuth = () => useContext(AuthContext);

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Attempt local session recovery
    const savedSession = sessionStorage.getItem('integrip_session');
    if (savedSession) {
      setProfile(JSON.parse(savedSession));
    }
    
    // Attempt anonymous sign-in but handle failure gracefully
    signInAnonymously(auth).then(() => {
      console.log("Auth initialized anonymously");
    }).catch(err => {
      console.warn("Auth initialization failed", err);
    }).finally(() => {
      setLoading(false);
    });
  }, []);

  const login = (p: UserProfile) => {
    setProfile(p);
    sessionStorage.setItem('integrip_session', JSON.stringify(p));
  };

  const logout = () => {
    setProfile(null);
    sessionStorage.removeItem('integrip_session');
  };

  const destination = profile?.role === 'admin' ? "/admin" : "/dashboard";

  return (
    <ThemeProvider>
      <AuthContext.Provider value={{ user: auth.currentUser, profile, loading, login, logout }}>
        {loading ? (
          <div className="h-screen w-screen flex items-center justify-center bg-slate-50 dark:bg-[#020617] transition-colors">
            <div className="relative">
              <div className="animate-spin rounded-full h-16 w-16 border-4 border-slate-200 dark:border-slate-800 border-t-brand-primary"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-2 h-2 bg-brand-primary rounded-full animate-ping"></div>
              </div>
            </div>
          </div>
        ) : (
          <Router>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={profile ? <Navigate to={destination} /> : <Landing />} />
              <Route path="/login" element={profile ? <Navigate to={destination} /> : <Login />} />
              
              {/* Protected Routes */}
              <Route element={profile ? <Layout /> : <Navigate to="/" />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/pos" element={<POS />} />
                <Route path="/inventory" element={<Inventory />} />
                <Route path="/customers" element={<Customers />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/upgrade" element={<Upgrade />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Router>
        )}
      </AuthContext.Provider>
    </ThemeProvider>
  );
}
