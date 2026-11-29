import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import WelcomePanel from './WelcomePanel.jsx';
import './Banner.css';

const actions = [
  { label: 'Sugerir libro', image: '/Boton Sugerir Libro.png', to: '/subir-libros' },
  { label: 'Ver todo', image: '/Boton Ver Todo.png', to: '/catalogo' },
  { label: 'Favoritos', image: '/Boton Favoritos.png', to: '/biblioteca' },
  { label: 'Galería Otros', image: '/Boton Galeria Otros.png', to: '/catalogo#otros' },
];

const HOME_STORAGE_KEY = 'book-store-home-page-v1';

function readSavedNavigation() {
  try {
    const saved = JSON.parse(localStorage.getItem(HOME_STORAGE_KEY));
    if (!saved || !Array.isArray(saved.navLinks)) return null;
    return {
      navLinks: saved.navLinks,
      karaokeUrl: saved.karaokeUrl || 'https://www.american-karaoke.com/',
    };
  } catch {
    return null;
  }
}

function BannerFooterLink({ to, children }) {
  if (/^(https?:)?\/\//i.test(to)) return <a href={to} target="_blank" rel="noreferrer">{children}</a>;
  return <NavLink to={to || '/'}>{children}</NavLink>;
}

export default function Banner() {
  const { user, logout } = useAuth();
  const [backgroundImage, setBackgroundImage] = useState('');
  const [homeNavigation, setHomeNavigation] = useState(() => readSavedNavigation() || { navLinks: [], karaokeUrl: 'https://www.american-karaoke.com/' });

  useEffect(() => {
    let active = true;
    const loadBackground = () => {
      api('/catalog/home-config', { cache: 'no-store' })
        .then((config) => {
          if (active) setBackgroundImage(config.background?.image?.detail || '');
        })
        .catch(() => {
          if (active) setBackgroundImage('');
        });
    };
    loadBackground();
    window.addEventListener('bookstore:background-updated', loadBackground);
    return () => {
      active = false;
      window.removeEventListener('bookstore:background-updated', loadBackground);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadNavigation = (event) => {
      if (event?.detail?.navLinks) {
        setHomeNavigation({
          navLinks: event.detail.navLinks,
          karaokeUrl: event.detail.karaokeUrl || 'https://www.american-karaoke.com/',
        });
        return;
      }
      const saved = readSavedNavigation();
      if (saved) {
        setHomeNavigation(saved);
        return;
      }
      api('/catalog/genres', { cache: 'no-store' })
        .then((genreData) => {
          if (!active) return;
          setHomeNavigation((current) => ({
            ...current,
            navLinks: (genreData.items || []).slice(0, 8).map((genre) => ({ label: genre.name, to: `/generos/${genre.slug}` })),
          }));
        })
        .catch(() => {});
    };
    loadNavigation();
    window.addEventListener('bookstore:home-navigation-updated', loadNavigation);
    return () => {
      active = false;
      window.removeEventListener('bookstore:home-navigation-updated', loadNavigation);
    };
  }, []);

  const style = backgroundImage ? { backgroundImage: `linear-gradient(180deg,rgba(4,12,20,.58),rgba(4,12,20,.12) 58%,rgba(4,12,20,.48)),url(${backgroundImage})` } : undefined;

  return <section className="global-banner" style={style} aria-label="Banner principal">
    <nav className="banner-actions" aria-label="Acciones principales">
      {user?.role === 'admin' && <NavLink className="banner-button banner-button-admin" to="/admin"><img src="/Boton Administrador.png" alt="Administrador" /></NavLink>}
      {actions.map((action) => <NavLink className="banner-button" to={action.to} key={action.label}><img src={action.image} alt={action.label} /></NavLink>)}
      {user && <button className="banner-button banner-logout" type="button" onClick={logout}><img src="/Boton Salir.png" alt="Salir" /></button>}
      <WelcomePanel />
    </nav>
    <nav className="banner-footer-nav" aria-label="Secciones principales">
      <NavLink to="/" end>Inicio</NavLink>
      {homeNavigation.navLinks.map((item, index) => <BannerFooterLink to={item.to} key={`${item.label}-${index}`}>{item.label}</BannerFooterLink>)}
      <a className="banner-karaoke-link" href={homeNavigation.karaokeUrl} target="_blank" rel="noreferrer">American Karaoke</a>
    </nav>
  </section>;
}
