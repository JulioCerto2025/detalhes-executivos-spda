
export enum ProtectionLevel {
  I = 'I',
  II = 'II',
  III = 'III',
  IV = 'IV',
}

// Fix: Export the 'Point' interface to be used in FacadeVisualizer.tsx.
export interface Point {
  x: number;
  y: number;
}

// New type for synchronized view state
export interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

// New types for dynamic dimensions
export type DimensionTarget = 'object' | 'mast';
export type DimensionEdge = 'left' | 'right' | 'top' | 'bottom' | 'center-x' | 'center-y' | 'center';

export interface DimensionAttachment {
  target: DimensionTarget;
  edge: DimensionEdge;
}

export interface Dimension {
  id: string;
  p1: Point;
  p2: Point;
  view: 'elevation' | 'plan';
  distance: number;
  p1_attachment: DimensionAttachment | null;
  p2_attachment: DimensionAttachment | null;
  safetyStatus?: 'ok' | 'fail';
}
