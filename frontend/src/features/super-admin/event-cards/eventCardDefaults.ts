import { ArchGeometry } from '../../../types/eventCard';
import { ARCH_GEOMETRY } from '../../event-card/utils/eventCardCanvas';

export const DEFAULT_MODAL_ARCH: ArchGeometry = {
  shape: 'arch',
  centerX: ARCH_GEOMETRY.centerX,
  centerY: ARCH_GEOMETRY.centerY,
  radius: ARCH_GEOMETRY.radius,
  radiusX: 0,
  radiusY: 0,
  leftX: ARCH_GEOMETRY.leftX,
  rightX: ARCH_GEOMETRY.rightX,
  bottomY: ARCH_GEOMETRY.bottomY,
  topApexY: 398.5,
  contentCenterY: ARCH_GEOMETRY.contentCenterY,
  width: 463,
  height: 601.5
};
