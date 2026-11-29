import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function WelcomePanel() {
  const { user } = useAuth();
  if (!user) return <Link className="banner-login" to="/acceso">Ingresar</Link>;
  return <Link className="banner-welcome" to="/biblioteca" aria-label={`Bienvenido, ${user.name}. Abrir área personal`}><img src="/Boton Bienvenido.png" alt="" aria-hidden="true" /><span>Bienvenido</span><strong>{user.name}</strong></Link>;
}
