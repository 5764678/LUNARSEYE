import { damp, TAU } from "./motion";

/** Animated state of one marker, each value 0..1. */
export interface MarkerFx {
  hover: number;
  selected: number;
}

export const newMarkerFx = (): MarkerFx => ({ hover: 0, selected: 0 });

const REST = 0.004;

/** Moves a marker's animation toward its targets. Returns true while it is still moving. */
export function stepMarkerFx(fx: MarkerFx, hovered: boolean, selected: boolean, dt: number, reduced: boolean): boolean {
  const tau = reduced ? 0 : TAU.pop;
  const hoverTarget = hovered ? 1 : 0;
  const selectedTarget = selected ? 1 : 0;
  fx.hover = settle(damp(fx.hover, hoverTarget, tau, dt), hoverTarget);
  fx.selected = settle(damp(fx.selected, selectedTarget, tau, dt), selectedTarget);
  return fx.hover !== hoverTarget || fx.selected !== selectedTarget;
}

function settle(value: number, target: number): number {
  return Math.abs(value - target) < REST ? target : value;
}

/** Dot scale: the selected site is 44 % larger (as before), a hovered one 25 %. */
export function dotScale(fx: MarkerFx): number {
  return 1 + 0.44 * fx.selected + 0.25 * fx.hover * (1 - fx.selected);
}

/** Selection ring pops in from 60 % size while it fades up. */
export function ringScale(amount: number): number {
  return 0.6 + 0.4 * amount;
}
