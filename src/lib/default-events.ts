// Vgrajene privzete uganke — uporabljajo se, kadar admin za določen dan
// še ni izbral eventa. Tako je platforma takoj igralna.

export const DEFAULT_POVEZAVE = {
  id: "default-povezave",
  theme: "Slovenska klasika",
  groups: [
    { level: 0, name: "Barve", words: ["RDEČA", "MODRA", "ZELENA", "RUMENA"] },
    { level: 1, name: "Sadje", words: ["JABOLKO", "HRUŠKA", "BANANA", "ČEŠNJA"] },
    { level: 2, name: "Slovenske reke", words: ["SAVA", "DRAVA", "SOČA", "MURA"] },
    { level: 3, name: "Gozdne živali", words: ["MEDVED", "VOLK", "LISICA", "JELEN"] },
  ],
};

export const DEFAULT_CASOVNICA = {
  id: "default-casovnica",
  theme: "Zgodovinski mejniki",
  items: [
    {
      text: "Ustanovitev Emone (današnja Ljubljana)",
      year: 15,
      fact: "Rimska kolonija Iulia Emona.",
    },
    { text: "Konec druge svetovne vojne v Evropi", year: 1945, fact: "8. maj — dan zmage." },
    { text: "Prvi človek na Luni", year: 1969, fact: "Neil Armstrong, misija Apollo 11." },
    { text: "Padec Berlinskega zidu", year: 1989, fact: "9. november 1989." },
    { text: "Slovenija razglasi neodvisnost", year: 1991, fact: "25. junij 1991." },
  ],
};

// 5×5 mreža — vse besede so v ortogonalno/diagonalno sosednjih poteh.
export const DEFAULT_VIJUGA = {
  id: "default-vijuga",
  theme: "Narava",
  grid: [
    "M",
    "O",
    "R",
    "J",
    "E",
    "A",
    "G",
    "O",
    "R",
    "A",
    "R",
    "E",
    "K",
    "A",
    "P",
    "P",
    "O",
    "L",
    "J",
    "E",
    "S",
    "U",
    "N",
    "C",
    "E",
  ],
  words: [
    {
      word: "MORJE",
      path: [
        [0, 0],
        [0, 1],
        [0, 2],
        [0, 3],
        [0, 4],
      ] as [number, number][],
    },
    {
      word: "GORA",
      path: [
        [1, 1],
        [1, 2],
        [1, 3],
        [1, 4],
      ] as [number, number][],
    },
    {
      word: "REKA",
      path: [
        [2, 0],
        [2, 1],
        [2, 2],
        [2, 3],
      ] as [number, number][],
    },
    {
      word: "POLJE",
      path: [
        [3, 0],
        [3, 1],
        [3, 2],
        [3, 3],
        [3, 4],
      ] as [number, number][],
    },
    {
      word: "SUNCE",
      path: [
        [4, 0],
        [4, 1],
        [4, 2],
        [4, 3],
        [4, 4],
      ] as [number, number][],
    },
  ],
};
