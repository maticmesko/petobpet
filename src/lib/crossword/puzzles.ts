// Privzete (SOS) križanke — enak podatkovni model kot uvoz JSON.
import type { CrosswordPuzzle } from "./types";

export const MINI_DEFAULT: CrosswordPuzzle = {
  "id": "mini-001",
  "type": "numbered",
  "title": "Mini križanka",
  "rows": 5,
  "cols": 5,
  "pattern": [
    ".....",
    ".....",
    ".....",
    ".....",
    "....."
  ],
  "solution": [
    "STRAN",
    "ORATI",
    "NADIH",
    "ETIKA",
    "TEČAJ"
  ],
  "entries": [
    {
      "dir": "H",
      "r": 0,
      "c": 0,
      "len": 5,
      "w": "STRAN",
      "clue": "LIST V KNJIGI",
      "num": 1
    },
    {
      "dir": "H",
      "r": 1,
      "c": 0,
      "len": 5,
      "w": "ORATI",
      "clue": "OBDELOVATI NJIVO S PLUGOM",
      "num": 2
    },
    {
      "dir": "H",
      "r": 2,
      "c": 0,
      "len": 5,
      "w": "NADIH",
      "clue": "RAHEL PRIDIH ČESA",
      "num": 3
    },
    {
      "dir": "H",
      "r": 3,
      "c": 0,
      "len": 5,
      "w": "ETIKA",
      "clue": "NAUK O MORALI",
      "num": 4
    },
    {
      "dir": "H",
      "r": 4,
      "c": 0,
      "len": 5,
      "w": "TEČAJ",
      "clue": "KRAJŠA ŠOLA ZA ODRASLE",
      "num": 5
    },
    {
      "dir": "V",
      "r": 0,
      "c": 0,
      "len": 5,
      "w": "SONET",
      "clue": "PESEM ŠTIRINAJSTIH VERZOV",
      "num": 1
    },
    {
      "dir": "V",
      "r": 0,
      "c": 1,
      "len": 5,
      "w": "TRATE",
      "clue": "TRAVNATE POVRŠINE",
      "num": 2
    },
    {
      "dir": "V",
      "r": 0,
      "c": 2,
      "len": 5,
      "w": "RADIČ",
      "clue": "GRENKA ZIMSKA SOLATA",
      "num": 3
    },
    {
      "dir": "V",
      "r": 0,
      "c": 3,
      "len": 5,
      "w": "ATIKA",
      "clue": "NIZEK ZID NAD VENCEM STAVBE",
      "num": 4
    },
    {
      "dir": "V",
      "r": 0,
      "c": 4,
      "len": 5,
      "w": "NIHAJ",
      "clue": "GIB URINEGA NIHALA",
      "num": 5
    }
  ]
};

export const MIDI_DEFAULT: CrosswordPuzzle = {
  "id": "midi-001",
  "type": "numbered",
  "title": "Midi križanka",
  "rows": 7,
  "cols": 7,
  "pattern": [
    "###....",
    ".....#.",
    ".##....",
    "....#.#",
    "...#...",
    "...#.#.",
    "...#.#."
  ],
  "solution": [
    "###BREG",
    "OBALA#O",
    "D##OKUS",
    "SKOK#H#",
    "KOS#BOR",
    "OČE#A#E",
    "KAL#R#D"
  ],
  "entries": [
    {
      "dir": "H",
      "r": 0,
      "c": 3,
      "len": 4,
      "w": "BREG",
      "clue": "REČNI ALI MORSKI ROB",
      "num": 1
    },
    {
      "dir": "V",
      "r": 0,
      "c": 3,
      "len": 4,
      "w": "BLOK",
      "clue": "VELIKA STANOVANJSKA STAVBA",
      "num": 1
    },
    {
      "dir": "V",
      "r": 0,
      "c": 4,
      "len": 3,
      "w": "RAK",
      "clue": "REČNI KLEŠČAR",
      "num": 2
    },
    {
      "dir": "V",
      "r": 0,
      "c": 6,
      "len": 3,
      "w": "GOS",
      "clue": "PERNATA DOMAČA ŽIVAL",
      "num": 3
    },
    {
      "dir": "H",
      "r": 1,
      "c": 0,
      "len": 5,
      "w": "OBALA",
      "clue": "PAS OB MORJU",
      "num": 4
    },
    {
      "dir": "V",
      "r": 1,
      "c": 0,
      "len": 6,
      "w": "ODSKOK",
      "clue": "ODBOJ ŽOGE OD TAL",
      "num": 4
    },
    {
      "dir": "H",
      "r": 2,
      "c": 3,
      "len": 4,
      "w": "OKUS",
      "clue": "ČUT NA JEZIKU",
      "num": 5
    },
    {
      "dir": "V",
      "r": 2,
      "c": 5,
      "len": 3,
      "w": "UHO",
      "clue": "ORGAN SLUHA",
      "num": 6
    },
    {
      "dir": "H",
      "r": 3,
      "c": 0,
      "len": 4,
      "w": "SKOK",
      "clue": "ATLETSKA DISCIPLINA",
      "num": 7
    },
    {
      "dir": "V",
      "r": 3,
      "c": 1,
      "len": 4,
      "w": "KOČA",
      "clue": "PLANINSKA HIŠA",
      "num": 8
    },
    {
      "dir": "V",
      "r": 3,
      "c": 2,
      "len": 4,
      "w": "OSEL",
      "clue": "TRMASTA TOVORNA ŽIVAL",
      "num": 9
    },
    {
      "dir": "H",
      "r": 4,
      "c": 0,
      "len": 3,
      "w": "KOS",
      "clue": "ČRN PTIČ PEVEC",
      "num": 10
    },
    {
      "dir": "H",
      "r": 4,
      "c": 4,
      "len": 3,
      "w": "BOR",
      "clue": "IGLASTO DREVO",
      "num": 11
    },
    {
      "dir": "V",
      "r": 4,
      "c": 4,
      "len": 3,
      "w": "BAR",
      "clue": "LOKAL S PIJAČO",
      "num": 11
    },
    {
      "dir": "V",
      "r": 4,
      "c": 6,
      "len": 3,
      "w": "RED",
      "clue": "NASPROTJE NEREDA",
      "num": 12
    },
    {
      "dir": "H",
      "r": 5,
      "c": 0,
      "len": 3,
      "w": "OČE",
      "clue": "MOŠKI STARŠ",
      "num": 13
    },
    {
      "dir": "H",
      "r": 6,
      "c": 0,
      "len": 3,
      "w": "KAL",
      "clue": "MLAKA ZA NAPAJANJE ŽIVINE",
      "num": 14
    }
  ]
};

export const SKANDI_DEFAULT: CrosswordPuzzle = {
  "id": "001",
  "title": "Velika vikend skandinavka",
  "rows": 13,
  "cols": 11,
  "pattern": [
    "###########",
    "#.....#....",
    "#.#.#.....#",
    "#.....#....",
    "##...#...#.",
    "#......#...",
    "#.#.....#.#",
    "#...#......",
    "##.#.......",
    "#....#...#.",
    "#.#....#...",
    "#.....#....",
    "#.#....#..."
  ],
  "solution": [
    "###########",
    "#PISAR#PROD",
    "#A#U#OTROK#",
    "#VZROK#SPOL",
    "##LOV#STO#A",
    "#GOVEDO#TON",
    "#R#ENOTA#K#",
    "#MOŽ#NEVRON",
    "##S#ZASTAVA",
    "#ATOM#KOS#K",
    "#L#PARA#TIL",
    "#BLAGO#SEME",
    "#A#ŽAGA#REP"
  ],
  "entries": [
    {
      "dir": "H",
      "r": 1,
      "c": 1,
      "len": 5,
      "w": "PISAR",
      "clue": "KDOR PIŠE PO NAREKU"
    },
    {
      "dir": "V",
      "r": 1,
      "c": 1,
      "len": 3,
      "w": "PAV",
      "clue": "PTIČ S PISANIM REPOM"
    },
    {
      "dir": "V",
      "r": 1,
      "c": 3,
      "len": 7,
      "w": "SUROVEŽ",
      "clue": "GROBIJAN, NASILNEŽ"
    },
    {
      "dir": "V",
      "r": 1,
      "c": 5,
      "len": 3,
      "w": "ROK",
      "clue": "ZADNJI DAN ZA ODDAJO"
    },
    {
      "dir": "H",
      "r": 1,
      "c": 7,
      "len": 4,
      "w": "PROD",
      "clue": "REČNI PESEK IN KAMENJE"
    },
    {
      "dir": "V",
      "r": 1,
      "c": 7,
      "len": 4,
      "w": "PRST",
      "clue": "DEL ROKE"
    },
    {
      "dir": "V",
      "r": 1,
      "c": 8,
      "len": 5,
      "w": "ROPOT",
      "clue": "GLASEN HRUP"
    },
    {
      "dir": "V",
      "r": 1,
      "c": 9,
      "len": 3,
      "w": "OKO",
      "clue": "ORGAN VIDA"
    },
    {
      "dir": "H",
      "r": 2,
      "c": 5,
      "len": 5,
      "w": "OTROK",
      "clue": "ČLOVEK V RANI MLADOSTI"
    },
    {
      "dir": "H",
      "r": 3,
      "c": 1,
      "len": 5,
      "w": "VZROK",
      "clue": "POVOD, RAZLOG"
    },
    {
      "dir": "V",
      "r": 3,
      "c": 2,
      "len": 3,
      "w": "ZLO",
      "clue": "NASPROTJE DOBREGA"
    },
    {
      "dir": "V",
      "r": 3,
      "c": 4,
      "len": 4,
      "w": "OVEN",
      "clue": "OVČJI SAMEC"
    },
    {
      "dir": "H",
      "r": 3,
      "c": 7,
      "len": 4,
      "w": "SPOL",
      "clue": "MOŠKI ALI ŽENSKI"
    },
    {
      "dir": "V",
      "r": 3,
      "c": 10,
      "len": 3,
      "w": "LAN",
      "clue": "RASTLINA ZA PLATNO"
    },
    {
      "dir": "H",
      "r": 4,
      "c": 2,
      "len": 3,
      "w": "LOV",
      "clue": "GONJA ZA DIVJADJO"
    },
    {
      "dir": "H",
      "r": 4,
      "c": 6,
      "len": 3,
      "w": "STO",
      "clue": "DESET DESETIC"
    },
    {
      "dir": "V",
      "r": 4,
      "c": 6,
      "len": 7,
      "w": "SOTESKA",
      "clue": "OZKA DOLINA MED SKALAMI"
    },
    {
      "dir": "H",
      "r": 5,
      "c": 1,
      "len": 6,
      "w": "GOVEDO",
      "clue": "KRAVE IN BIKI"
    },
    {
      "dir": "V",
      "r": 5,
      "c": 1,
      "len": 3,
      "w": "GRM",
      "clue": "NIZKA LESNATA RASTLINA"
    },
    {
      "dir": "V",
      "r": 5,
      "c": 5,
      "len": 4,
      "w": "DONA",
      "clue": "ŠPANSKA GOSPA"
    },
    {
      "dir": "H",
      "r": 5,
      "c": 8,
      "len": 3,
      "w": "TON",
      "clue": "ZVOK DOLOČENE VIŠINE"
    },
    {
      "dir": "V",
      "r": 5,
      "c": 9,
      "len": 4,
      "w": "OKOV",
      "clue": "VEZ ZA UJETNIKA"
    },
    {
      "dir": "H",
      "r": 6,
      "c": 3,
      "len": 5,
      "w": "ENOTA",
      "clue": "MERA; VOJAŠKI ODDELEK"
    },
    {
      "dir": "V",
      "r": 6,
      "c": 7,
      "len": 4,
      "w": "AVTO",
      "clue": "JEKLENI KONJIČEK"
    },
    {
      "dir": "H",
      "r": 7,
      "c": 1,
      "len": 3,
      "w": "MOŽ",
      "clue": "SOPROG"
    },
    {
      "dir": "V",
      "r": 7,
      "c": 2,
      "len": 3,
      "w": "OST",
      "clue": "KONICA SULICE"
    },
    {
      "dir": "H",
      "r": 7,
      "c": 5,
      "len": 6,
      "w": "NEVRON",
      "clue": "ŽIVČNA CELICA"
    },
    {
      "dir": "V",
      "r": 7,
      "c": 8,
      "len": 6,
      "w": "RASTER",
      "clue": "MREŽA PIK V TISKU"
    },
    {
      "dir": "V",
      "r": 7,
      "c": 10,
      "len": 6,
      "w": "NAKLEP",
      "clue": "VNAPREJŠNJA NAMERA"
    },
    {
      "dir": "H",
      "r": 8,
      "c": 4,
      "len": 7,
      "w": "ZASTAVA",
      "clue": "SIMBOL DRŽAVE NA DROGU"
    },
    {
      "dir": "V",
      "r": 8,
      "c": 4,
      "len": 5,
      "w": "ZMAGA",
      "clue": "USPEH V TEKMI"
    },
    {
      "dir": "H",
      "r": 9,
      "c": 1,
      "len": 4,
      "w": "ATOM",
      "clue": "NAJMANJŠI DELEC SNOVI"
    },
    {
      "dir": "V",
      "r": 9,
      "c": 1,
      "len": 4,
      "w": "ALBA",
      "clue": "BELA MAŠNA HALJA"
    },
    {
      "dir": "V",
      "r": 9,
      "c": 3,
      "len": 4,
      "w": "OPAŽ",
      "clue": "LESENA OBLOGA STENE"
    },
    {
      "dir": "H",
      "r": 9,
      "c": 6,
      "len": 3,
      "w": "KOS",
      "clue": "DEL CELOTE; ČRN PTIČ"
    },
    {
      "dir": "H",
      "r": 10,
      "c": 3,
      "len": 4,
      "w": "PARA",
      "clue": "VODNI HLAP"
    },
    {
      "dir": "V",
      "r": 10,
      "c": 5,
      "len": 3,
      "w": "ROG",
      "clue": "TROBILO"
    },
    {
      "dir": "H",
      "r": 10,
      "c": 8,
      "len": 3,
      "w": "TIL",
      "clue": "PROSOJNA TKANINA"
    },
    {
      "dir": "V",
      "r": 10,
      "c": 9,
      "len": 3,
      "w": "IME",
      "clue": "KRSTNO ..."
    },
    {
      "dir": "H",
      "r": 11,
      "c": 1,
      "len": 5,
      "w": "BLAGO",
      "clue": "TKANINA V TRGOVINI"
    },
    {
      "dir": "H",
      "r": 11,
      "c": 7,
      "len": 4,
      "w": "SEME",
      "clue": "IZ NJEGA ZRASTE RASTLINA"
    },
    {
      "dir": "H",
      "r": 12,
      "c": 3,
      "len": 4,
      "w": "ŽAGA",
      "clue": "DRVARJEVO ORODJE"
    },
    {
      "dir": "H",
      "r": 12,
      "c": 8,
      "len": 3,
      "w": "REP",
      "clue": "ZADNJI DEL ŽIVALI"
    }
  ],
  "geslo": {
    "word": "SOTESKA",
    "dir": "V",
    "r": 4,
    "c": 6
  }
};

export const DEFAULT_CROSSWORDS = {
  mini: MINI_DEFAULT,
  midi: MIDI_DEFAULT,
  skandi: SKANDI_DEFAULT,
} as const;
