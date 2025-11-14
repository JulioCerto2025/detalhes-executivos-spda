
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

// Fator ki para cálculo da distância de segurança: d = ki * (kc/km) * l
// Referência NBR 5419-3:2015 (Tabela 6)
export const SAFETY_DISTANCE_FACTOR_KI: Record<ProtectionLevel, number> = {
  [ProtectionLevel.I]: 0.08,
  [ProtectionLevel.II]: 0.06,
  [ProtectionLevel.III]: 0.04,
  [ProtectionLevel.IV]: 0.04,
};
