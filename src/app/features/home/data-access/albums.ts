export interface Album {
  title: string;
  artist: string;
  genre: string;
  year: number;
  search: string;
  tracks: string[];
  minutes: number;
  photo: string;
  alt: string;
}

const u = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1400&h=1750&q=75`;

/**
 * Álbumes reales (título, artista, año y pistas). Las fotos son fotografía
 * genérica de stock (Unsplash), no la portada oficial: no tenemos licencia
 * para reproducir el arte de tapa original de cada disco.
 */
export const ALBUMS: Album[] = [
  { title: 'Abbey Road', artist: 'The Beatles', genre: 'Rock', year: 1969, search: 'guitarra', tracks: ['Come Together', 'Something', 'Here Comes the Sun'], minutes: 47, photo: u('1511671782779-c97d3d27a1d4'), alt: 'Carátula con luces de escenario sobre un concierto' },
  { title: 'Rumours', artist: 'Fleetwood Mac', genre: 'Rock', year: 1977, search: 'guitarra acústica', tracks: ['Dreams', 'Go Your Own Way', 'The Chain'], minutes: 39, photo: u('1493225457124-a3eb161ffa5f'), alt: 'Carátula de un músico en un escenario iluminado' },
  { title: 'Thriller', artist: 'Michael Jackson', genre: 'Pop', year: 1982, search: 'dj', tracks: ['Thriller', 'Billie Jean', 'Beat It'], minutes: 42, photo: u('1470225620780-dba8ba36b745'), alt: 'Carátula con mesa de mezclas y luces de club' },
  { title: 'Appetite for Destruction', artist: "Guns N' Roses", genre: 'Hard Rock', year: 1987, search: 'guitarra', tracks: ['Welcome to the Jungle', "Sweet Child o' Mine", 'Paradise City'], minutes: 54, photo: u('1516924962500-2b4b3b99ea02'), alt: 'Carátula con una guitarra eléctrica' },
  { title: 'Kind of Blue', artist: 'Miles Davis', genre: 'Jazz', year: 1959, search: 'teclado', tracks: ['So What', 'Freddie Freeloader', 'Blue in Green'], minutes: 46, photo: u('1520523839897-bd0b52f945a0'), alt: 'Carátula con teclas de piano en penumbra' },
  { title: 'Back in Black', artist: 'AC/DC', genre: 'Rock', year: 1980, search: 'batería', tracks: ['Hells Bells', 'Back in Black', 'You Shook Me All Night Long'], minutes: 42, photo: u('1519892300165-cb5542fb47c7'), alt: 'Carátula con una batería en el escenario' },
  { title: 'Nevermind', artist: 'Nirvana', genre: 'Grunge', year: 1991, search: 'micrófono', tracks: ['Smells Like Teen Spirit', 'Come as You Are', 'Lithium'], minutes: 42, photo: u('1514525253161-7a46d19cd819'), alt: 'Carátula con el público de un concierto' },
  { title: 'The Dark Side of the Moon', artist: 'Pink Floyd', genre: 'Rock Progresivo', year: 1973, search: 'teclado', tracks: ['Time', 'Money', 'Us and Them'], minutes: 43, photo: u('1598488035139-bdbb2231ce04'), alt: 'Carátula con un sintetizador vintage' },
  { title: 'Led Zeppelin IV', artist: 'Led Zeppelin', genre: 'Rock', year: 1971, search: 'trompeta', tracks: ['Black Dog', 'Rock and Roll', 'Stairway to Heaven'], minutes: 43, photo: u('1415201364774-f6f0bb35f28f'), alt: 'Carátula con instrumentos de bronce' },
  { title: 'What\'s Going On', artist: 'Marvin Gaye', genre: 'Soul', year: 1971, search: 'vinilo', tracks: ["What's Going On", 'Mercy Mercy Me', 'Inner City Blues'], minutes: 35, photo: u('1483412033650-1015ddeb83d1'), alt: 'Carátula con un disco de vinilo girando' },
];
