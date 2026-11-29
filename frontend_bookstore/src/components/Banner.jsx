import { useEffect, useRef, useState } from 'react';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import WelcomePanel from './WelcomePanel.jsx';
import './Banner.css';

const actions = [
  { label: 'Ver todo', image: '/Boton Ver Todo.png', to: '/catalogo' },
  { label: 'Favoritos', image: '/Boton Favoritos.png', to: '/biblioteca' },
  { label: 'Galería Otros', image: '/Boton Galeria Otros.png', to: '/galeria-otros' },
];

const HOME_STORAGE_KEY = 'book-store-home-page-v1';

function readSavedNavigation() {
  try {
    const saved = JSON.parse(localStorage.getItem(HOME_STORAGE_KEY));
    if (!saved || !Array.isArray(saved.navLinks)) return null;
    return { navLinks: saved.navLinks };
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
  const [homeNavigation, setHomeNavigation] = useState(() => readSavedNavigation() || { navLinks: [] });
  const navigationTrackRef = useRef(null);
  const [navigationScroll, setNavigationScroll] = useState({ previous: false, next: false });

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
        setHomeNavigation({ navLinks: event.detail.navLinks });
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

  useEffect(() => {
    const track = navigationTrackRef.current;
    if (!track) return undefined;
    const updateArrows = () => setNavigationScroll({
      previous: track.scrollLeft > 4,
      next: track.scrollLeft + track.clientWidth < track.scrollWidth - 4,
    });
    updateArrows();
    track.addEventListener('scroll', updateArrows, { passive: true });
    const observer = new ResizeObserver(updateArrows);
    observer.observe(track);
    return () => {
      track.removeEventListener('scroll', updateArrows);
      observer.disconnect();
    };
  }, [homeNavigation.navLinks]);

  const scrollNavigation = (direction) => navigationTrackRef.current?.scrollBy({ left: direction * navigationTrackRef.current.clientWidth * .7, behavior: 'smooth' });

  const style = backgroundImage ? { backgroundImage: `url(${backgroundImage})` } : undefined;

  return <section className="global-banner" style={style} aria-label="Banner principal">
    <nav className="banner-actions" aria-label="Acciones principales">
      {user?.role === 'admin' && <NavLink className="banner-button banner-button-admin" to="/admin"><img src="/Boton Administrador.png" alt="Administrador" /></NavLink>}
      {actions.map((action) => action.newTab
        ? <a className="banner-button" href={action.to} target="_blank" rel="noreferrer" key={action.label}><img src={action.image} alt={action.label} /></a>
        : <NavLink className="banner-button" to={action.to} key={action.label}><img src={action.image} alt={action.label} /></NavLink>)}
      {user && <button className="banner-button banner-logout" type="button" onClick={logout}><img src="/Boton Salir.png" alt="Salir" /></button>}
      <WelcomePanel />
    </nav>
    <nav className="banner-footer-nav" aria-label="Secciones principales">
      <NavLink to="/" end>Inicio</NavLink>
      <button className="banner-nav-arrow" type="button" onClick={() => scrollNavigation(-1)} disabled={!navigationScroll.previous} aria-label="Ver enlaces anteriores"><FiChevronLeft aria-hidden="true" /></button>
      <div className="banner-footer-track" ref={navigationTrackRef}>
        {homeNavigation.navLinks.map((item, index) => <BannerFooterLink to={item.to} key={`${item.label}-${index}`}>{item.label}</BannerFooterLink>)}
      </div>
      <button className="banner-nav-arrow" type="button" onClick={() => scrollNavigation(1)} disabled={!navigationScroll.next} aria-label="Ver más enlaces"><FiChevronRight aria-hidden="true" /></button>
    </nav>
  </section>;
}
