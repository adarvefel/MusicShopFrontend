export const environment = {
  production: false,
  // Mismo host que la pagina (localhost, 127.0.0.1 o la IP de tu PC desde el celular), puerto 3000.
  apiUrl: `http://${typeof location === 'undefined' ? 'localhost' : location.hostname}:3000/api`,
  /**
   * WhatsApp de la tienda para recibir los pagos, en formato internacional (con o sin +; se limpian espacios y guiones).
   * Ejemplo: '+57 300 123 4567'. Si queda vacío, el pedido se crea igual pero no se muestra el botón de pago por WhatsApp.
   */
  whatsappNumber: '+57 3011153663',
  /**
   * Client ID de tu app de Spotify (NO es un secreto; no uses Client Secret).
   * Obtenlo en https://developer.spotify.com/dashboard -> tu app -> Settings.
   * Déjalo vacío para desactivar la integración.
   */
  spotifyClientId: 'e22b35dad86340d1889a16d84ae33080',
};
