// Static catalog of Slovenian peaks used by Planinka.
// elevation_m: metres above sea level. funfact: short Slovenian factoid.

export interface PeakInfo {
  elevation_m: number;
  funfact: string;
}

export const PEAK_CATALOG: Record<string, PeakInfo> = {
  Triglav: {
    elevation_m: 2864,
    funfact:
      "Najvišji vrh Slovenije in nacionalni simbol — po ljudskem izročilu ga mora vsak Slovenec vsaj enkrat splezati.",
  },
  Škrlatica: {
    elevation_m: 2740,
    funfact:
      "Drugi najvišji vrh Julijskih Alp; ime nosi po škrlatnem odsevu apnenca ob sončnem zahodu.",
  },
  Mangart: {
    elevation_m: 2679,
    funfact: "Preko njega poteka najvišja slovenska cesta — Mangartska cesta se povzpne do 2072 m.",
  },
  Jalovec: {
    elevation_m: 2645,
    funfact: "Zaradi ostre piramidalne oblike velja za enega najlepših vrhov Julijskih Alp.",
  },
  Kanjavec: {
    elevation_m: 2568,
    funfact: "Stoji sredi Triglavskih jezer — z vrha se odpirajo pogledi na sedem jezer hkrati.",
  },
  Grintovec: {
    elevation_m: 2558,
    funfact:
      "Najvišji vrh Kamniško-Savinjskih Alp; njegova apnenčasta silueta kraljuje nad Kamniško Bistrico.",
  },
  Prisojnik: {
    elevation_m: 2547,
    funfact: "V njegovi severni steni je naravno okno — Prisojniško okno, veliko okoli 80 metrov.",
  },
  Kanin: {
    elevation_m: 2587,
    funfact: "Edino visokogorsko smučišče v Sloveniji; na južni strani se strmo spušča v Rezijo.",
  },
  Krn: {
    elevation_m: 2244,
    funfact: "Med prvo svetovno vojno je bil eno najbolj krvavih bojišč soške fronte.",
  },
  Stol: {
    elevation_m: 2236,
    funfact: "Najvišji vrh Karavank — z njega se ob jasnem vremenu vidi vse do Blatnega jezera.",
  },
  Rombon: {
    elevation_m: 2208,
    funfact:
      "Utrdbe iz prve svetovne vojne so še danes vklesane v njegove skalne stene nad Bovcem.",
  },
  Ojstrica: {
    elevation_m: 2350,
    funfact:
      "Njena ostra piramida daje ime celotni gori — vzpon nanjo zahteva zavarovano plezalno pot.",
  },
  Storžič: {
    elevation_m: 2132,
    funfact:
      "Prepoznavni stožčasti vrh nad Kranjem, s katerega se odpirajo pogledi na Ljubljansko kotlino.",
  },
  Peca: {
    elevation_m: 2126,
    funfact:
      "V njej po legendi spi kralj Matjaž — čaka, da se mu brada devetkrat ovije okoli mize.",
  },
  Raduha: {
    elevation_m: 2062,
    funfact: "V njenem osrčju leži Snežna jama — ledeniška jama, odprta obiskovalcem tudi poleti.",
  },
  Snežnik: {
    elevation_m: 1796,
    funfact:
      "Najvišji dinarski vrh v Sloveniji; zaradi izoliranosti se z njega vidita Alpe in Jadran hkrati.",
  },
  "Kamniško sedlo": {
    elevation_m: 1876,
    funfact:
      "Klasična prehodna točka med Logarsko in Kamniško dolino — ob koči stoji največja mravlja postojanka Kamniških Alp.",
  },
  Porezen: {
    elevation_m: 1630,
    funfact:
      "Na vrhu stoji spomenik padlim borcem Cankarjevega bataljona — eden najprepoznavnejših vojnih spomenikov v Sloveniji.",
  },
  Blegoš: {
    elevation_m: 1562,
    funfact: "Najvišji vrh Škofjeloškega hribovja; z njega je razgled od Julijcev do Karavank.",
  },
  "Uršlja gora": {
    elevation_m: 1699,
    funfact: "Na vrhu je najvišje ležeča cerkev v Sloveniji — cerkev svete Uršule iz 15. stoletja.",
  },
};

export function peakInfo(name: string): PeakInfo {
  return (
    PEAK_CATALOG[name] ?? {
      elevation_m: 0,
      funfact: "Slovensko gorstvo skriva več kot sto imenovanih vrhov nad 2000 metrov.",
    }
  );
}
