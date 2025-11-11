import { ProtectionLevel, Captor } from '../types';
import { CONDUCTOR_SPACING } from '../constants';

export const MATERIALS_DATA = {
  captor: {
    description: 'Miniterminal aéreo de inserção parafusável Ø 5/8" x 300mm/600mm',
    model: 'TEL-725/726',
    unitPrice: 150.00, // Preço por unidade
  },
  base: {
    description: 'Base de Concreto 5kg para Mastro',
    model: 'TEL-855',
    unitPrice: 55.00, // Preço por unidade
  },
  cable: {
    description: 'Cabo de Cobre Nu 35mm²',
    model: 'NBR-6524',
    unitPrice: 45.00, // Preço por metro
  },
  downConductor: {
    description: 'Condutor de descida - Barra chata de alumínio 3/4" x 1/4"',
    model: 'NBR 5419 (Alumínio)',
    unitPrice: 28.00, // Preço por metro
  },
  groundCable: {
    description: 'Cabo de cobre nu 50mm² (interligação em solo)',
    model: 'NBR-6524',
    unitPrice: 60.00, // Preço por metro
  },
  groundRing: {
    description: 'Anel de aterramento - Cabo de cobre nu 50mm²',
    model: 'NBR-6524',
    unitPrice: 60.00, // Preço por metro
  },
  clamp: {
    description: 'Presilha de Inox para fixação de condutor',
    model: 'TEL-230',
    unitPrice: 8.50, // Preço por unidade
  },
  groundRod: {
    description: 'Haste de Aterramento Copperweld Ø 5/8" x 2,40m',
    model: 'TEL-1052',
    unitPrice: 120.00, // Preço por unidade
  },
  inspectionBox: {
    description: 'Caixa de inspeção para descida, instalada em parede (com borne)',
    model: 'NBR 5419 / PVC/Concreto',
    unitPrice: 85.00, // Preço por unidade
  },
  exothermicMold: {
    description: 'Molde para solda exotérmica (cabo 50mm² ↔ borne/caixa)',
    model: 'CADWELD/Equivalent',
    unitPrice: 250.00, // Preço por unidade
  },
  exothermicWeld: {
    description: 'Carga de solda exotérmica compatível com molde',
    model: 'CADWELD/Equivalent',
    unitPrice: 45.00, // Preço por unidade
  }
};

export interface ReportItem {
  id: keyof typeof MATERIALS_DATA;
  description: string;
  model: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
}

export interface ReportData {
  items: ReportItem[];
  totalProjectPrice: number;
}

interface ReportInput {
  level: ProtectionLevel;
  buildingWidth: number;
  buildingHeight: number;
  buildingDepth: number;
  electrodeOffset: number;
  numCols: number;
  numRows: number;
  captors: Captor[];
  // Personalização dos materiais informados pelo usuário
  overrides?: Partial<Record<keyof typeof MATERIALS_DATA, { description?: string; model?: string; unitPrice?: number }>>;
}

export const generateReportData = (input: ReportInput): ReportData => {
  const { level, buildingWidth, buildingHeight, buildingDepth, electrodeOffset, numCols, numRows, captors, overrides } = input;
  const items: ReportItem[] = [];
  let totalProjectPrice = 0;

  // Mescla dados padrão com overrides do usuário
  const materials = Object.keys(MATERIALS_DATA).reduce((acc, key) => {
    const k = key as keyof typeof MATERIALS_DATA;
    const base = MATERIALS_DATA[k];
    const ov = overrides?.[k] ?? {};
    return { ...acc, [k]: { description: ov.description ?? base.description, model: ov.model ?? base.model, unitPrice: ov.unitPrice ?? base.unitPrice } };
  }, {} as typeof MATERIALS_DATA);

  // 1. Captores e Bases
  const captorCount = captors.length;
  if (captorCount > 0) {
    items.push({
      id: 'captor',
      ...materials.captor,
      quantity: captorCount,
      unit: 'un',
      totalPrice: captorCount * materials.captor.unitPrice,
    });
    // Regra: miniterminais aéreos 300/600mm dispensam base de concreto
    // Portanto, não adicionamos a base por padrão.
  }
  
  // 2. Malha de Cobertura (Cabo de Cobre)
  const roofMeshLength = (numCols > 1 ? (numRows * buildingWidth) : 0) + (numRows > 1 ? (numCols * buildingDepth) : 0);
  if (roofMeshLength > 0) {
    items.push({
      id: 'cable',
      ...materials.cable,
      quantity: parseFloat(roofMeshLength.toFixed(2)),
      unit: 'm',
      totalPrice: roofMeshLength * materials.cable.unitPrice,
    });
  }

  // 3. Condutores de Descida
  const perimeter = 2 * (buildingWidth + buildingDepth);
  const spacing = CONDUCTOR_SPACING[level];
  const downConductorCount = Math.max(4, Math.ceil(perimeter / spacing));
  const totalDownConductorLength = downConductorCount * buildingHeight;
  if (totalDownConductorLength > 0) {
     items.push({
      id: 'downConductor',
      ...materials.downConductor,
      quantity: parseFloat(totalDownConductorLength.toFixed(2)),
      unit: 'm',
      totalPrice: totalDownConductorLength * materials.downConductor.unitPrice,
    });
  }

  // 3a. Anel de aterramento (cobre 50mm²) — perímetro externo com offset
  const ringWidth = buildingWidth + 2 * electrodeOffset;
  const ringDepth = buildingDepth + 2 * electrodeOffset;
  const groundRingLength = 2 * (ringWidth + ringDepth);
  if (groundRingLength > 0) {
    items.push({
      id: 'groundRing',
      ...materials.groundRing,
      quantity: parseFloat(groundRingLength.toFixed(2)),
      unit: 'm',
      totalPrice: groundRingLength * materials.groundRing.unitPrice,
    });
  }

  // 3b. Cabo de aterramento (solo) em cobre 50mm² — estimativa por descida
  const GROUND_CABLE_PER_DESCENT_M = 2; // estimativa: 2m por descida até caixa/borne
  const totalGroundCableLength = downConductorCount * GROUND_CABLE_PER_DESCENT_M;
  if (totalGroundCableLength > 0) {
    items.push({
      id: 'groundCable',
      ...materials.groundCable,
      quantity: parseFloat(totalGroundCableLength.toFixed(2)),
      unit: 'm',
      totalPrice: totalGroundCableLength * materials.groundCable.unitPrice,
    });
  }

  // 4. Presilhas de Fixação (estimativa: 1 a cada 1.5m de cabo total)
  const totalCableLength = roofMeshLength + totalDownConductorLength;
  const clampCount = Math.ceil(totalCableLength / 1.5);
  if (clampCount > 0) {
    items.push({
      id: 'clamp',
      ...materials.clamp,
      quantity: clampCount,
      unit: 'un',
      totalPrice: clampCount * materials.clamp.unitPrice,
    });
  }
  
  // 5. Hastes de Aterramento (uma por descida)
  // Removidas para este caso: sem eletrodo complementar (sem hastes)

  // 6. Caixa de inspeção (uma por descida)
  const inspectionBoxCount = downConductorCount;
  if (inspectionBoxCount > 0) {
    items.push({
      id: 'inspectionBox',
      ...materials.inspectionBox,
      quantity: inspectionBoxCount,
      unit: 'un',
      totalPrice: inspectionBoxCount * materials.inspectionBox.unitPrice,
    });
  }

  // 7. Solda exotérmica (molde + carga) — uma por descida
  const exoCount = downConductorCount;
  if (exoCount > 0) {
    items.push({
      id: 'exothermicMold',
      ...materials.exothermicMold,
      quantity: exoCount,
      unit: 'un',
      totalPrice: exoCount * materials.exothermicMold.unitPrice,
    });
    items.push({
      id: 'exothermicWeld',
      ...materials.exothermicWeld,
      quantity: exoCount,
      unit: 'un',
      totalPrice: exoCount * materials.exothermicWeld.unitPrice,
    });
  }


  totalProjectPrice = items.reduce((sum, item) => sum + item.totalPrice, 0);

  return { items, totalProjectPrice };
};
