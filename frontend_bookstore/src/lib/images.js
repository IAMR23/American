export async function convertImageToWebp(file) {
  if (!file?.type?.startsWith('image/')) throw new Error('Selecciona un archivo de imagen válido.');
  const bitmap = await createImageBitmap(file);
  const maxWidth = 1800;
  const maxHeight = 2400;
  const scale = Math.min(1, maxWidth / bitmap.width, maxHeight / bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error('No se pudo convertir la imagen.')), 'image/webp', 0.9));
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'portada';
  return new File([blob], `${baseName}.webp`, { type: 'image/webp', lastModified: Date.now() });
}
