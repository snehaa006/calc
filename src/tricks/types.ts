export type Group = 'multiply' | 'squares' | 'add' | 'divide' | 'percent' | 'jee' | 'magic' | 'machines';
export type Step = { say: string; show?: string };
export type Drawing = 'sticks' | 'cross' | 'lattice' | 'nine' | 'fists' | 'trig' | 'bones' | 'genaille' | 'rods' | 'count' | 'slide';
export type Input = { label: string; min: number; max: number };
export type Worked = { steps: Step[]; answer: string };
export type Trick = {
  id: string; name: string; group: Group; from: string;
  /** What it is good for, in one line. */
  hook: string;
  inputs: Input[]; start: number[];
  /** Why these numbers don't suit the trick, or null when they do. */
  check?: (a: number[]) => string | null;
  work: (a: number[]) => Worked;
  /** The same answer by ordinary arithmetic, used to test the trick and to back it up on screen. */
  truth: (a: number[]) => string;
  /** How the question reads: "97 × 94". */
  ask: (a: number[]) => string;
  why: string;
  draw?: Drawing;
  /** Fresh numbers that suit the trick. */
  deal: (r: () => number) => number[];
  /** Answers that are estimates say how close they come instead of claiming to match. */
  estimate?: { real: (a: number[]) => number; within: number };
  /** Left out of practice when the answer isn't a number to type. */
  quiz?: false;
};
export const GROUPS: { id: Group; name: string }[] = [
  { id: 'multiply', name: 'Multiply' }, { id: 'squares', name: 'Squares and roots' }, { id: 'add', name: 'Add and subtract' }, { id: 'divide', name: 'Divide and check' },
  { id: 'percent', name: 'Percent' }, { id: 'jee', name: 'JEE toolkit' }, { id: 'magic', name: 'Dates and magic' }, { id: 'machines', name: 'Old machines' },
];
