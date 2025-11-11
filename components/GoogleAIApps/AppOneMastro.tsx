import React from 'react';
import { ProtectionLevel } from '../../types';
import OneMastroApp from '../../public/ai-apps/one-mastro/App';

export default function AppOneMastro({
  onBack,
  onNext,
  protectionLevel,
  stepLabel,
  stepNumber,
  initialMastHeight,
  initialShowObject,
  initialObjectWidth,
  initialObjectHeight,
  initialObjectOffsetX,
  initialEquipotentialDistance,
  // Controlled props for embedded mode
  mastHeight,
  showObject,
  objectWidth,
  objectHeight,
  objectOffsetX,
  equipotentialDistance,
  hideLeftPanel,
  onDataChange,
}: {
  onBack?: () => void;
  onNext?: () => void;
  protectionLevel: ProtectionLevel;
  stepLabel: string;
  stepNumber: number;
  initialMastHeight?: number;
  initialShowObject?: boolean;
  initialObjectWidth?: number;
  initialObjectHeight?: number;
  initialObjectOffsetX?: number;
  initialEquipotentialDistance?: number;
  mastHeight?: number;
  showObject?: boolean;
  objectWidth?: number;
  objectHeight?: number;
  objectOffsetX?: number;
  equipotentialDistance?: number;
  hideLeftPanel?: boolean;
  onDataChange?: Parameters<typeof OneMastroApp>[0]['onDataChange'];
}) {
  return (
    <div className="w-full h-full">
      <OneMastroApp
        initialLevel={protectionLevel as any}
        level={protectionLevel as any}
        initialMastHeight={initialMastHeight}
        initialShowObject={initialShowObject}
        initialObjectWidth={initialObjectWidth}
        initialObjectHeight={initialObjectHeight}
        initialObjectOffsetX={initialObjectOffsetX}
        initialEquipotentialDistance={initialEquipotentialDistance}
        mastHeight={mastHeight}
        showObject={showObject}
        objectWidth={objectWidth}
        objectHeight={objectHeight}
        objectOffsetX={objectOffsetX}
        equipotentialDistance={equipotentialDistance}
        hideLeftPanel={hideLeftPanel}
        onDataChange={onDataChange}
      />
    </div>
  );
}
