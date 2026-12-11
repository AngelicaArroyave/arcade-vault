export type GameColor = "cyan" | "magenta" | "yellow" | "green";
export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";

export type Game = {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string;
  color: GameColor;
  best: number;
  plays: string;
};

export const GAMES: Game[] = [
  {
    id: "asteroides",
    title: "ASTEROIDES",
    short: "Rota, propulsa y dispara en gravedad cero.",
    long: "Pilota una nave triangular en un campo de asteroides sin bordes. Dispara para partir las rocas grandes en medianas y las medianas en pequeñas. Recoge el power-up 3x para disparar en abanico. Flechas para rotar y propulsar, Espacio para disparar.",
    cat: "SHOOTER",
    cover: "cover-asteroides",
    color: "cyan",
    best: 18600,
    plays: "3.1K",
  },
  {
    id: "tetris",
    title: "TETRIS",
    short: "Encaja ocho piezas y limpia líneas.",
    long: "Ocho piezas caen sobre un tablero de 10 por 20: las siete clásicas y una tuerca hueca. Muévelas, rótalas y déjalas caer para completar líneas. Cada 10 líneas sube el nivel y la caída se acelera. Flechas para mover, rotar y bajar, Espacio para caída instantánea.",
    cat: "PUZZLE",
    cover: "cover-tetris",
    color: "green",
    best: 61400,
    plays: "2.4K",
  },
  {
    id: "arkanoid",
    title: "ARKANOID",
    short: "Rebota la pelota y rompe cinco muros de bloques.",
    long: "Mueve la paleta con el ratón o las flechas y rebota la pelota para romper todos los bloques. Son cinco niveles con patrones distintos y la pelota gana un 10 % de velocidad en cada uno. Tienes tres vidas: si la pelota cae, pierdes una.",
    cat: "ARCADE",
    cover: "cover-arkanoid",
    color: "magenta",
    best: 1840,
    plays: "1.8K",
  },
  {
    id: "snake",
    title: "SNAKE",
    short: "Come frutas y crece sin morderte la cola.",
    long: "Guía a la serpiente por una cuadrícula de 20 por 15 y come la fruta que aparece en cada turno. Cada fruta suma 10 puntos y alarga el cuerpo. Cada 5 frutas sube el nivel y la serpiente se acelera. Los bordes se atraviesan, pero si te muerdes, la partida termina. Flechas o WASD para girar.",
    cat: "ARCADE",
    cover: "cover-snake",
    color: "green",
    best: 1260,
    plays: "1.2K",
  },
  {
    id: "frogger",
    title: "FROGGER",
    short: "Cruza la carretera y el río sin convertirte en papilla.",
    long: "Guía a tu rana a través de una carretera repleta de coches y un río de troncos y tortugas flotantes. Llena las cinco bocas del otro lado para completar la ronda; cada nivel acelera el tráfico y acorta el tiempo. Tres vidas y mucho asfalto por delante.",
    cat: "ARCADE",
    cover: "cover-frogger",
    color: "green",
    best: 0,
    plays: "0",
  },
];

export const CATS: ("TODOS" | GameCategory)[] = [
  "TODOS",
  "ARCADE",
  "PUZZLE",
  "SHOOTER",
  "VERSUS",
];
