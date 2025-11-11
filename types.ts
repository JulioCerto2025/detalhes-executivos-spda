export enum ProtectionLevel {
  I = 'I',
  II = 'II',
  III = 'III',
  IV = 'IV',
}

export interface Captor {
  id: string;
  x: number; // Posição horizontal a partir da borda esquerda da edificação
  y?: number; // Posição em profundidade a partir da borda frontal da edificação
  h: number; // Altura do captor acima do topo da edificação
}

// Fix: Export the 'Point' interface to resolve the import error in FacadeVisualizer.tsx.
export interface Point {
  x: number;
  y: number;
}

export interface Dimension {
  id: string;
  p1: Point;
  p2: Point;
  distance: number;
}
