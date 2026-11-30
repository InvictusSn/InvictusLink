/** 5×7 pixel glyphs for the fullscreen tagline (█ = star). */
export const TAGLINE = "Your universe, Your way";

const GLYPHS: Record<string, string[]> = {
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ",": [".....", ".....", ".....", ".....", ".....", "..█..", ".█..."],
  Y: ["█...█", ".█.█.", "..█..", "..█..", "..█..", "..█..", "..█.."],
  o: [".███.", "█...█", "█...█", "█...█", "█...█", "█...█", ".███."],
  u: ["█...█", "█...█", "█...█", "█...█", "█...█", "█.█.█", ".██.█"],
  r: ["████.", "█..█.", "█..█.", "████.", "█.█..", "█..█.", "█..█."],
  s: [".████", "█....", "█....", ".███.", "....█", "....█", "████."],
  e: [".████", "█....", "█....", "████.", "█....", "█....", ".████"],
  n: ["█...█", "██..█", "█.█.█", "█..██", "█...█", "█...█", "█...█"],
  i: [".███.", "..█..", "..█..", "..█..", "..█..", "..█..", ".███."],
  v: ["█...█", "█...█", "█...█", "█...█", ".█.█.", ".█.█.", "..█.."],
  w: ["█...█", "█...█", "█...█", "█.█.█", "█.█.█", "██.██", "█...█"],
  a: [".███.", "█...█", "█...█", ".████", "█...█", "█...█", ".██.█"],
  y: ["█...█", "█...█", "█...█", ".█.█.", "..█..", "..█..", ".█..."],
};

const CELL = 4;
const CHAR_GAP = 2;

export interface TextStarSeed {
  gx: number;
  gy: number;
  radius: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
}

export function buildTaglineSeeds(
  text: string,
  width: number,
  height: number,
): TextStarSeed[] {
  const rows = 7;
  const charCols = 5;
  const textWidth = text.length * (charCols + CHAR_GAP) * CELL - CHAR_GAP * CELL;
  const startX = (width - textWidth) / 2;
  const startY = height - 72;
  const seeds: TextStarSeed[] = [];

  let cursorX = startX;
  for (const ch of text) {
    const glyph = GLYPHS[ch] ?? GLYPHS[" "];
    for (let row = 0; row < rows; row++) {
      const line = glyph[row] ?? ".....";
      for (let col = 0; col < charCols; col++) {
        if (line[col] !== "█") continue;
        seeds.push({
          gx: cursorX + col * CELL + CELL / 2,
          gy: startY + row * CELL + CELL / 2,
          radius: Math.random() < 0.2 ? 1.3 : 0.9,
          baseAlpha: 0.35 + Math.random() * 0.45,
          twinkleSpeed: 0.5 + Math.random() * 1.4,
          twinklePhase: Math.random() * Math.PI * 2,
        });
      }
    }
    cursorX += (charCols + CHAR_GAP) * CELL;
  }

  return seeds;
}
