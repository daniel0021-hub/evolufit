import { NavLink } from 'react-router-dom';

const TABS = [
  { to: '/app', end: true, label: 'Treinos', icon: <path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12" /> },
  { to: '/app/evolucao', label: 'Evolução', icon: <><path d="M4 19l5-6 4 3 7-9" /><path d="M15 7h5v5" /></> },
  { to: '/app/corpo', label: 'Corpo', icon: <><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M8 9.5a5 5 0 0 1 8 0" /><path d="M12 9.5l1.5-2" /></> },
  { to: '/app/perfil', label: 'Perfil', icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></> },
];

export default function TabBar() {
  return (
    <nav className="tabbar" aria-label="Navegação principal">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `tab${isActive ? ' active' : ''}`}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{t.icon}</svg>
          <span>{t.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
