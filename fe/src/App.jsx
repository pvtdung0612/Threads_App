import { Routes, Route, Navigate } from 'react-router-dom';
import AppHeader from './components/AppHeader.jsx';
import SearchPage from './pages/SearchPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';

export default function App() {
  return (
    <div className="app-root">
      <AppHeader />
      <Routes>
        <Route path="/" element={<SearchPage />} />
        <Route path="/search" element={<Navigate to="/" replace />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
