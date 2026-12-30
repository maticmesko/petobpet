// Odmev: opis skladbe ne sme razkriti naslova (arhiv ga pokaže, še preden igralec ugiba).
const words = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Res, če so v besedilu vse pomembne besede naslova (ali ves naslov, kadar ima same kratke). */
export function revealsSong(text: string, songTitle: string): boolean {
  const title = words(songTitle);
  const inText = words(text);
  if (!title.length) return false;
  const key = title.filter((w) => w.length >= 4);
  if (key.length) return key.every((w) => inText.includes(w));
  return ` ${inText.join(" ")} `.includes(` ${title.join(" ")} `);
}
