import { Router } from 'express';
import { requireAuth, requireFeature, requireAssignedEvent } from '../../middleware/auth.js';
import {
  handleOnlineScan,
  prepareOfflineEvent,
  handleOfflineSync,
  handleManualAttendance,
  getScannerStats,
  handleResetScannerAttendance,
  getAdmittedPassDeltas,
  getScannerStations,
  createScannerStation,
  batchCreateScannerStations,
  updateScannerStation,
  deleteScannerStation,
  getStationAccessToken,
  handleStationLogin,
  getScannerLiveFeed
} from './scanner.controller.js';

export const scannerRouter = Router();

// 1. Core Scanning Endpoints (Dynamic Feature Switchboard + Event Boundary)
scannerRouter.post('/scan', requireAuth, requireFeature('scanner'), requireAssignedEvent, handleOnlineScan);
scannerRouter.post('/prepare', requireAuth, requireFeature('scanner'), requireFeature('scanner_reset'), requireAssignedEvent, prepareOfflineEvent);
scannerRouter.post('/sync', requireAuth, requireFeature('scanner'), requireAssignedEvent, handleOfflineSync);
scannerRouter.post('/manual', requireAuth, requireFeature('scanner'), requireAssignedEvent, handleManualAttendance);
scannerRouter.get('/stats', requireAuth, requireFeature('scanner'), requireAssignedEvent, getScannerStats);
scannerRouter.get('/deltas', requireAuth, requireFeature('scanner'), requireAssignedEvent, getAdmittedPassDeltas);
scannerRouter.get('/feed', requireAuth, requireFeature('scanner'), requireAssignedEvent, getScannerLiveFeed);
scannerRouter.post('/reset', requireAuth, requireFeature('scanner'), requireFeature('scanner_reset'), requireAssignedEvent, handleResetScannerAttendance);

// 2. Dynamic Garuda Security Guard Stations Fleet Management
scannerRouter.post('/stations/login', handleStationLogin); // Guard PIN + Mobile Authentication
scannerRouter.get('/stations', requireAuth, requireFeature('scanner'), requireAssignedEvent, getScannerStations);
scannerRouter.post('/stations', requireAuth, requireFeature('scanner'), requireAssignedEvent, createScannerStation);
scannerRouter.post('/stations/batch', requireAuth, requireFeature('scanner'), requireAssignedEvent, batchCreateScannerStations);
scannerRouter.put('/stations/:stationNumber', requireAuth, requireFeature('scanner'), requireAssignedEvent, updateScannerStation);
scannerRouter.delete('/stations/:stationNumber', requireAuth, requireFeature('scanner'), requireAssignedEvent, deleteScannerStation);
scannerRouter.get('/stations/:stationNumber/token', requireAuth, requireFeature('scanner'), requireAssignedEvent, getStationAccessToken);
