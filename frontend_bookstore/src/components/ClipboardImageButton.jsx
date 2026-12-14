import { useState } from 'react';
import { FiClipboard } from 'react-icons/fi';
import './ClipboardImageButton.css';

const EXTENSIONS = {
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

async function readClipboardImage() {
  if (!navigator.clipboard?.read) {
    throw new Error('Tu navegador no permite leer imágenes del portapapeles. Usa “Subir imagen”.');
  }

  const clipboardItems = await navigator.clipboard.read();
  for (const item of clipboardItems) {
    const imageType = item.types.find((type) => type.startsWith('image/'));
    if (!imageType) continue;
    const blob = await item.getType(imageType);
    const extension = EXTENSIONS[imageType] || imageType.split('/')[1] || 'png';
    return new File([blob], `imagen-portapapeles-${Date.now()}.${extension}`, {
      type: imageType,
      lastModified: Date.now(),
    });
  }

  throw new Error('No hay una imagen en el portapapeles. Cópiala e inténtalo otra vez.');
}

export default function ClipboardImageButton({ onImage, disabled = false, className = '', label = 'Pegar imagen' }) {
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');

  async function pasteImage() {
    setReading(true);
    setError('');
    try {
      const file = await readClipboardImage();
      await onImage(file);
    } catch (pasteError) {
      setError(pasteError?.name === 'NotAllowedError'
        ? 'Permite el acceso al portapapeles en el navegador e inténtalo otra vez.'
        : pasteError?.message || 'No se pudo leer la imagen del portapapeles.');
    } finally {
      setReading(false);
    }
  }

  return <div className={`clipboard-image-control ${className}`.trim()}>
    <button type="button" className="clipboard-image-button" onClick={pasteImage} disabled={disabled || reading}>
      <FiClipboard aria-hidden="true" /> {reading ? 'Leyendo…' : label}
    </button>
    {error && <small className="clipboard-image-error" role="alert">{error}</small>}
  </div>;
}
