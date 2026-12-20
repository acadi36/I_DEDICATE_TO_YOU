/* ============================================================
   CONFIGURACIÓN CENTRALIZADA
   Edita únicamente este archivo para personalizar tu dedicatoria.
   ============================================================ */
window.DEDICATION_CONFIG = {
  // Tema visual: 'calido-pastel' | 'oscuro-neon' | 'polaroid'
  theme: 'calido-pastel',

  // Pantalla de entrada (Hero)
  heroTitle: 'Esta canción me recuerda a ti,',
  heroHighlight: 'mi querida Pandy',
  heroButtonText: 'Te la dedico',

  // Pega cualquier enlace de YouTube o solo el ID del video
  YOUTUBE_URL: 'https://youtu.be/sRxrwjOtIag?list=PLOCbu4R2M7Lk',

  // Si los dejas vacíos (''), se extraen automáticamente del enlace de YouTube
  songTitle: '',
  songArtist: '',
  coverImageUrl: '',
  coverCaption: 'Para mi querida Pandy',

  // Letra automática desde LRCLIB (vía /api/lyrics en server.py)
  autoFetchLyrics: true,
  showTranslation: true,

  // Letra manual de respaldo (solo se usa si autoFetchLyrics es false
  // o si no se encuentra la letra en línea)
  LYRICS: [],

  // Cierre e interacciones
  // Vacío ('') = fecha actual automática en español
  date: '',
  closingMessage: 'Te quiero...',
  likeButtonText: '¿Te gusta?',
  likeMessages: [
    'Sabía que te iba a gustar 💛',
    'Cada nota me recuerda a ti.',
    'Gracias por escucharla conmigo.',
  ],
};
