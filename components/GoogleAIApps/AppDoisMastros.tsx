import React from 'react';
import { ProtectionLevel } from '../../types';
import DoisMastrosApp from '../../public/ai-apps/dois-mastros/App';

export default function AppDoisMastros({
  onBack,
  onNext,
  protectionLevel,
  stepLabel,
  stepNumber,
  initialMastHeight,
  initialDistance,
  initialShowObject,
  initialObjectWidth,
  initialObjectHeight,
  initialObjectDepth,
  initialObjectOffsetX,
  initialConductorLengthL,
  // Controlled props for embedded mode
  mastHeight,
  distance,
  showObject,
  objectWidth,
  objectHeight,
  objectDepth,
  objectOffsetX,
  conductorLengthL,
  hideSidebar,
  onDataChange,
}: {
  onBack?: () => void;
  onNext?: () => void;
  protectionLevel: ProtectionLevel;
  stepLabel: string;
  stepNumber: number;
  initialMastHeight?: number;
  initialDistance?: number;
  initialShowObject?: boolean;
  initialObjectWidth?: number;
  initialObjectHeight?: number;
  initialObjectDepth?: number;
  initialObjectOffsetX?: number;
  initialConductorLengthL?: number;
  mastHeight?: number;
  distance?: number;
  showObject?: boolean;
  objectWidth?: number;
  objectHeight?: number;
  objectDepth?: number;
  objectOffsetX?: number;
  conductorLengthL?: number;
  hideSidebar?: boolean;
  onDataChange?: Parameters<typeof DoisMastrosApp>[0]['onDataChange'];
}) {
  return (
    <div className="w-full h-full">
      <DoisMastrosApp
        initialLevel={protectionLevel as any}
        level={protectionLevel as any}
        initialMastHeight={initialMastHeight}
        initialDistance={initialDistance}
        initialShowObject={initialShowObject}
        initialObjectWidth={initialObjectWidth}
        initialObjectHeight={initialObjectHeight}
        initialObjectDepth={initialObjectDepth}
        initialObjectOffsetX={initialObjectOffsetX}
        initialConductorLengthL={initialConductorLengthL}
        mastHeight={mastHeight}
        distance={distance}
        showObject={showObject}
        objectWidth={objectWidth}
        objectHeight={objectHeight}
        objectDepth={objectDepth}
        objectOffsetX={objectOffsetX}
        conductorLengthL={conductorLengthL}
        hideSidebar={hideSidebar}
        onDataChange={onDataChange}
      />
    </div>
  );
}
