// Tailwind needs literal class names, so each user hue maps to a fixed palette.
export type UserPalette = {
  dot: string;
  dotBusy: string;
  chip: string;
  ring: string;
  text: string;
  activeBg: string;
};

const PALETTES: Record<string, UserPalette> = {
  violet: {
    dot: "bg-violet-500",
    dotBusy: "bg-violet-200",
    chip: "bg-violet-100 text-violet-800",
    ring: "ring-violet-400",
    text: "text-violet-700",
    activeBg: "bg-violet-600 text-white",
  },
  rose: {
    dot: "bg-rose-500",
    dotBusy: "bg-rose-200",
    chip: "bg-rose-100 text-rose-800",
    ring: "ring-rose-400",
    text: "text-rose-700",
    activeBg: "bg-rose-600 text-white",
  },
};

export function paletteFor(color: string): UserPalette {
  return PALETTES[color] ?? PALETTES.violet;
}
