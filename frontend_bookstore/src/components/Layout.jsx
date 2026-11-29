import { Outlet, useLocation } from 'react-router-dom';
import Banner from './Banner.jsx';
import WhatsAppButton from './WhatsAppButton.jsx';

export default function Layout() {
  const location = useLocation();
  const isHome = location.pathname === '/';

  return <div className="app-shell">
    <Banner />
    <Outlet />
    <WhatsAppButton />
    {!isHome && <footer><span>Book Store · Biblioteca virtual</span><span>Lectura privada para miembros</span></footer>}
  </div>;
}
