import { useEffect, useRef, useState } from 'react';
import { FiChevronDown, FiChevronLeft, FiChevronRight, FiEdit3 } from 'react-icons/fi';
import { createPortal } from 'react-dom';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { ensureDefaultHomeLink } from '../lib/navigation.js';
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
    return { navLinks: ensureDefaultHomeLink(saved.navLinks) };
  } catch {
    return null;
  }
}

function BannerFooterLink({ to, children, onClick }) {
  if (/^(https?:)?\/\//i.test(to)) return <a href={to} target="_blank" rel="noreferrer" onClick={onClick}>{children}</a>;
  return <NavLink to={to || '/'} onClick={onClick}>{children}</NavLink>;
}

function NavigationDropdownItem({ item, onNavigate, depth = 0 }) {
  const children = Array.isArray(item.children) ? item.children : [];
  const [expanded, setExpanded] = useState(false);

  return <div className={`banner-navigation-dropdown-item depth-${depth}`}>
    <div className="banner-navigation-dropdown-row">
      <BannerFooterLink to={item.to} onClick={onNavigate}>{item.label}</BannerFooterLink>
      {!!children.length && <button type="button" className={expanded ? 'expanded' : ''} onClick={() => setExpanded((current) => !current)} aria-expanded={expanded} aria-label={`${expanded ? 'Ocultar' : 'Mostrar'} apartados de ${item.label}`}><FiChevronDown aria-hidden="true" /></button>}
    </div>
    {!!children.length && expanded && <div className="banner-navigation-dropdown-children">{children.map((child, index) => <NavigationDropdownItem item={child} onNavigate={onNavigate} depth={depth + 1} key={`${child.label}-${index}`} />)}</div>}
  </div>;
}

function NavigationItem({ item }) {
  const children = Array.isArray(item.children) ? item.children : [];
  const [expanded, setExpanded] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 12 });
  const rowRef = useRef(null);

  const updateDropdownPosition = () => {
    const bounds = rowRef.current?.getBoundingClientRect();
    if (!bounds) return;
    setDropdownPosition({ top: bounds.bottom + 8, left: Math.max(12, Math.min(bounds.left, window.innerWidth - 332)) });
  };

  useEffect(() => {
    if (!expanded) return undefined;
    updateDropdownPosition();
    window.addEventListener('resize', updateDropdownPosition);
    window.addEventListener('scroll', updateDropdownPosition, true);
    return () => {
      window.removeEventListener('resize', updateDropdownPosition);
      window.removeEventListener('scroll', updateDropdownPosition, true);
    };
  }, [expanded]);

  function toggleDropdown() {
    if (!expanded) updateDropdownPosition();
    setExpanded((current) => !current);
  }

  return <div className="banner-navigation-item">
    <div className="banner-navigation-row" ref={rowRef}>
      <BannerFooterLink to={item.to}>{item.label}</BannerFooterLink>
      {!!children.length && <button type="button" className={expanded ? 'expanded' : ''} onClick={toggleDropdown} aria-expanded={expanded} aria-label={`${expanded ? 'Ocultar' : 'Mostrar'} apartados de ${item.label}`}><FiChevronDown aria-hidden="true" /></button>}
    </div>
    {!!children.length && expanded && createPortal(<div className="banner-navigation-dropdown" style={dropdownPosition}>{children.map((child, index) => <NavigationDropdownItem item={child} onNavigate={() => setExpanded(false)} key={`${child.label}-${index}`} />)}</div>, document.body)}
  </div>;
}

export default function Banner() {
  const { user, logout } = useAuth();
  const location = useLocation();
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
  }, [homeNavigation.navLinks, user?.role]);

  const scrollNavigation = (direction) => navigationTrackRef.current?.scrollBy({ left: direction * navigationTrackRef.current.clientWidth * .7, behavior: 'smooth' });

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
            navLinks: ensureDefaultHomeLink((genreData.items || []).slice(0, 8).map((genre) => ({ label: genre.name, to: `/generos/${genre.slug}` }))),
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
      <button className="banner-nav-arrow" type="button" onClick={() => scrollNavigation(-1)} disabled={!navigationScroll.previous} aria-label="Ver enlaces anteriores"><FiChevronLeft aria-hidden="true" /></button>
      <div className="banner-footer-track" ref={navigationTrackRef}>
        {homeNavigation.navLinks.map((item, index) => <NavigationItem item={item} key={`${item.label}-${index}`} />)}
        {user?.role === 'admin' && location.pathname === '/' && <button className="banner-edit-navigation" type="button" onClick={() => window.dispatchEvent(new Event('bookstore:edit-home-navigation'))}><FiEdit3 aria-hidden="true" /> Editar palabras</button>}
      </div>
      <button className="banner-nav-arrow" type="button" onClick={() => scrollNavigation(1)} disabled={!navigationScroll.next} aria-label="Ver más enlaces"><FiChevronRight aria-hidden="true" /></button>
    </nav>
  </section>;
}
