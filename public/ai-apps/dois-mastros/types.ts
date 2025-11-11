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

export interface Dimension {
  id: string;
  p1: Point;
  p2: Point;
  view: 'elevation' | 'plan';
  distance: number;
}