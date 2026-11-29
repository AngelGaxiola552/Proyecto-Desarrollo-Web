// Convierte la foto que elige el usuario en un texto base64 pequeño para guardarlo en el servidor.
// 1) Revisa que sea una imagen y que no pese más de 5 MB.
// 2) La dibuja en un <canvas> de 256x256 recortada al centro (cuadrada).
// 3) Devuelve "data:image/jpeg;base64,..." (unos 20-40 KB), que es lo que se manda al backend.

const TIPOS_PERMITIDOS = ['image/png', 'image/jpeg', 'image/webp'];
const MAXIMO_BYTES = 5 * 1024 * 1024;

export function validarImagen(archivo) {
  if (!TIPOS_PERMITIDOS.includes(archivo.type)) return 'Solo se permiten imágenes PNG, JPG o WEBP';
  if (archivo.size > MAXIMO_BYTES) return 'La imagen no puede pesar más de 5 MB';
  return '';
}

export function reducirImagen(archivo, tamano = 256) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onerror = () => reject(new Error('No se pudo leer el archivo'));
    lector.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo no es una imagen válida'));
      img.onload = () => {
        // Recorte cuadrado desde el centro de la imagen
        const lado = Math.min(img.width, img.height);
        const x = (img.width - lado) / 2;
        const y = (img.height - lado) / 2;

        const canvas = document.createElement('canvas');
        canvas.width = tamano;
        canvas.height = tamano;
        canvas.getContext('2d').drawImage(img, x, y, lado, lado, 0, 0, tamano, tamano);

        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  });
}
