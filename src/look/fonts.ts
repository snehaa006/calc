import { STIXTwoText_400Regular } from '@expo-google-fonts/stix-two-text/400Regular';
import { STIXTwoText_400Regular_Italic } from '@expo-google-fonts/stix-two-text/400Regular_Italic';
import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular';
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium';
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold';
import { Bangers_400Regular } from '@expo-google-fonts/bangers/400Regular';
import { ChakraPetch_500Medium } from '@expo-google-fonts/chakra-petch/500Medium';
import { ChakraPetch_700Bold } from '@expo-google-fonts/chakra-petch/700Bold';
import { GochiHand_400Regular } from '@expo-google-fonts/gochi-hand/400Regular';
import { Fredoka_500Medium } from '@expo-google-fonts/fredoka/500Medium';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand/400Regular';
import { CabinSketch_700Bold } from '@expo-google-fonts/cabin-sketch/700Bold';
import { Righteous_400Regular } from '@expo-google-fonts/righteous/400Regular';
import { Bungee_400Regular } from '@expo-google-fonts/bungee/400Regular';
import { Audiowide_400Regular } from '@expo-google-fonts/audiowide/400Regular';
import { PermanentMarker_400Regular } from '@expo-google-fonts/permanent-marker/400Regular';
import { SpaceMono_700Bold } from '@expo-google-fonts/space-mono/700Bold';
import { Comfortaa_700Bold } from '@expo-google-fonts/comfortaa/700Bold';
import { TitanOne_400Regular } from '@expo-google-fonts/titan-one/400Regular';
import { Jersey15_400Regular } from '@expo-google-fonts/jersey-15/400Regular';

export type Face = {
  regular: string; medium: string; bold: string; math: string; mathRoman: string;
  /** Size correction so every font's digits come out the same height. */
  scale: number;
  /** Baseline below the middle of the line, per unit of size, for the main and the variable font. */
  base: number; mathBase: number; mathScale: number;
  /** A showier face for the big number keys, where there is room for it. */
  key?: { family: string; scale: number; base: number };
  /** Enlarges + − × ÷ = where the font draws them small. */
  signs?: number;
  /** Characters the font has no drawing for. */
  lacks: string;
  files: Record<string, number>;
  /** How wide a digit is, as a share of its size, after scaling. */
  digit: number;
};
const stix = { STIXTwoText_400Regular, STIXTwoText_400Regular_Italic };
const serif = { math: 'STIXTwoText_400Regular_Italic', mathRoman: 'STIXTwoText_400Regular', mathBase: 0.262, mathScale: 1.08 };
const make = (regular: string, bold: string, base: number, scale: number, lacks: string, files: object, digit = 0.6): Face => ({
  digit, regular, medium: bold, bold, base, scale, lacks, files: { ...stix, ...files } as Record<string, number>,
  // Letters in formulas are always the italic serif, so x never passes for ×.
  ...serif,
});

export const FACES = {
  rubik: { ...make('Rubik_400Regular', 'Rubik_600SemiBold', 0.3425, 1, 'πθΣΠ', { Rubik_400Regular, Rubik_500Medium, Rubik_600SemiBold }, 0.62), medium: 'Rubik_500Medium' },
  bangers: { ...make('Bangers_400Regular', 'Bangers_400Regular', 0.351, 1.06, 'πθ∞∫ΣΠ', { Bangers_400Regular }, 0.48), signs: 1.45 },
  chakra: make('ChakraPetch_500Medium', 'ChakraPetch_700Bold', 0.342, 1, 'θΣΠ', { ChakraPetch_500Medium, ChakraPetch_700Bold }, 0.58),
  gochi: make('GochiHand_400Regular', 'GochiHand_400Regular', 0.1816, 1.32, '−≤≥πθ∞√∫ΣΠ', { GochiHand_400Regular }, 0.67),
  fredoka: make('Fredoka_500Medium', 'Fredoka_600SemiBold', 0.369, 1, '≤≥πθ∞√∫ΣΠ', { Fredoka_500Medium, Fredoka_600SemiBold }, 0.53),
  chalk: { ...make('PatrickHand_400Regular', 'PatrickHand_400Regular', 0.365, 1.07, 'θΣΠ', { PatrickHand_400Regular, CabinSketch_700Bold }, 0.45), key: { family: 'CabinSketch_700Bold', scale: 1.12, base: 0.2875 } },
  pixel: make('Jersey15_400Regular', 'Jersey15_400Regular', 0.2778, 1.25, '≤≥πθ∞√∫ΣΠ', { Jersey15_400Regular }, 0.51),
  righteous: make('Righteous_400Regular', 'Righteous_400Regular', 0.364, 1, '≤≥θ√∫ΣΠ', { Righteous_400Regular }, 0.57),
  bungee: make('Bungee_400Regular', 'Bungee_400Regular', 0.36, 0.88, 'θΣΠ', { Bungee_400Regular }, 0.59),
  audiowide: make('Audiowide_400Regular', 'Audiowide_400Regular', 0.3523, 0.9, '≤≥πθ∞√∫ΣΠ', { Audiowide_400Regular }, 0.65),
  marker: make('PermanentMarker_400Regular', 'PermanentMarker_400Regular', 0.396, 0.95, '≤≥πθ∞√∫ΣΠ', { PermanentMarker_400Regular }, 0.52),
  mono: make('SpaceMono_700Bold', 'SpaceMono_700Bold', 0.3795, 0.9, 'θΣΠ', { SpaceMono_700Bold }, 0.55),
  comfortaa: make('Comfortaa_700Bold', 'Comfortaa_700Bold', 0.3235, 0.92, '', { Comfortaa_700Bold }, 0.52),
  titan: make('TitanOne_400Regular', 'TitanOne_400Regular', 0.3975, 0.97, '≤≥πθ∞√∫ΣΠ', { TitanOne_400Regular }, 0.6),
} satisfies Record<string, Face>;
export type FaceId = keyof typeof FACES;
