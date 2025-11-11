
import { ProtectionLevel } from './types';

export const SPHERE_RADII: Record<ProtectionLevel, number> = {
  [ProtectionLevel.I]: 20,
  [ProtectionLevel.II]: 30,
  [ProtectionLevel.III]: 45,
  [ProtectionLevel.IV]: 60,
};

export const CONDUCTOR_SPACING: Record<ProtectionLevel, number> = {
  [ProtectionLevel.I]: 10,
  [ProtectionLevel.II]: 10,
  [ProtectionLevel.III]: 15,
  [ProtectionLevel.IV]: 20,
};
