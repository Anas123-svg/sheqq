export type Point = [number, number];
export type Signature = Point[][];

// The pad, saved drawing and PDF use the same coordinate space.
export const padWidth = 600;
export const padHeight = 240;
export const signers = [
  { role: "SHEQ representative", name: "sign", ink: "signInk" },
  { role: "Site management", name: "manager", ink: "managerInk" },
] as const;

export function padPoint(
  x: number,
  y: number,
  rect: Pick<DOMRect, "left" | "top" | "width" | "height">,
): Point {
  const axis = (value: number, size: number, max: number) =>
    Math.round(Math.max(0, Math.min(1, value / size)) * max);
  return [axis(x - rect.left, rect.width, padWidth), axis(y - rect.top, rect.height, padHeight)];
}
