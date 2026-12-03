/**
 * Valida, redimensiona y comprime una imagen seleccionada por el usuario
 * para usarla como foto de perfil (máximo 400x400 px, formato JPEG ligero).
 * Evita errores de límite de tamaño en localStorage y en peticiones HTTP.
 */
const EXTENSIONES_IMAGEN = /\.(jpe?g|png|gif|webp|bmp|avif|jfif|svg)$/i;

export function esArchivoImagenValido(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) {
    return true;
  }
  return EXTENSIONES_IMAGEN.test(file.name || '');
}

export function comprimirImagenPerfil(
  file: File,
  maxDimension = 400,
  calidad = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!esArchivoImagenValido(file)) {
      reject(new Error('El archivo seleccionado no es una imagen válida (JPG, PNG, WebP, GIF).'));
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      reject(new Error('La imagen supera el límite máximo de 20MB.'));
      return;
    }

    const reader = new FileReader();

    reader.onerror = () => {
      reject(new Error('No se pudo leer el archivo de imagen seleccionado.'));
    };

    reader.onload = () => {
      const dataUrl = reader.result as string;

      // Si es SVG o GIF animado pequeño (< 200KB), conservar tal cual
      if ((file.type === 'image/svg+xml' || file.type === 'image/gif') && file.size < 200 * 1024) {
        resolve(dataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => {
        reject(new Error('El navegador no pudo procesar este formato de imagen. Prueba con JPG, PNG o WebP.'));
      };

      img.onload = () => {
        try {
          let { width, height } = img;

          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }

          // Fondo blanco por si el PNG tiene transparencia al convertir a JPEG
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const comprimida = canvas.toDataURL('image/jpeg', calidad);
          resolve(comprimida);
        } catch {
          reject(new Error('No se pudo optimizar la imagen seleccionada.'));
        }
      };

      img.src = dataUrl;
    };

    reader.readAsDataURL(file);
  });
}
