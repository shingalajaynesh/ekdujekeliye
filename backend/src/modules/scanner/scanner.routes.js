import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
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

// 1. Core Scanning Endpoints
scannerRouter.post('/scan', requireAuth, handleOnlineScan);
scannerRouter.post('/prepare', requireAuth, prepareOfflineEvent);
scannerRouter.post('/sync', requireAuth, handleOfflineSync);
scannerRouter.post('/manual', requireAuth, handleManualAttendance);
scannerRouter.get('/stats', requireAuth, getScannerStats);
scannerRouter.get('/deltas', requireAuth, getAdmittedPassDeltas);
scannerRouter.get('/feed', requireAuth, getScannerLiveFeed);
scannerRouter.post('/reset', requireAuth, handleResetScannerAttendance);

// 2. Dynamic Garuda Security Guard Stations Fleet Management
scannerRouter.post('/stations/login', handleStationLogin); // Guard PIN + Mobile Authentication
scannerRouter.get('/stations', requireAuth, getScannerStations);
scannerRouter.post('/stations', requireAuth, createScannerStation);
scannerRouter.post('/stations/batch', requireAuth, batchCreateScannerStations);
scannerRouter.put('/stations/:stationNumber', requireAuth, updateScannerStation);
scannerRouter.delete('/stations/:stationNumber', requireAuth, deleteScannerStation);
scannerRouter.get('/stations/:stationNumber/token', requireAuth, getStationAccessToken);


