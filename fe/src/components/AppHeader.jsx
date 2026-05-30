import { NavLink } from 'react-router-dom';

export default function AppHeader() {
  return (
    <header className="app-header">
      <div className="app-header-inner">
        <NavLink to="/" className="brand">
          <span className="brand-mark">@</span>
          <span>Threads</span>
        </NavLink>
        <nav className="nav">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : undefined)}>
            Tìm kiếm
          </NavLink>
          <NavLink to="/profile" className={({ isActive }) => (isActive ? 'active' : undefined)}>
            Phân tích user
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
