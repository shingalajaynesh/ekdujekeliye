import { registrationService } from './registration.service.js';
import { Registration } from '../../models/Registration.js';
import { MediaArchive } from '../../models/MediaArchive.js';
import { mediaService } from '../media/media.service.js';
import { clearSubmissionsCache } from './registration.controller.js';

export const submitRegistration = async (req, res) => {
  const { husbandName, wifeName, surname, phoneNumber, programId, whatsappOptIn } = req.body;
  if (!husbandName || !wifeName || !surname || !phoneNumber || !programId) {
    return res.status(400).json({ error: 'All fields including couple names, phone number, and program slot are required.' });
  }

  const couplePhotoFile = req.files && req.files['couplePhoto'] ? req.files['couplePhoto'][0] : null;

  try {
    const result = await registrationService.createRegistration({
      husbandName,
      wifeName,
      surname,
      phoneNumber,
      programId,
      couplePhotoFile,
      whatsappOptIn: whatsappOptIn === true || whatsappOptIn === 'true' || whatsappOptIn === 'on'
    });

    clearSubmissionsCache();

    res.status(200).json({
      success: true,
      message: result.earlyRegistration
        ? 'Early registration received successfully. Online payment will open shortly.'
        : 'Registration created successfully. Please proceed with payment.',
      inquiryId: result.inquiryId,
      customerToken: result.customerToken,
      amount: result.amount,
      programName: result.programName,
      earlyRegistration: Boolean(result.earlyRegistration),
      isPaymentEnabled: Boolean(result.isPaymentEnabled)
    });
  } catch (err) {
    if (err.alreadyRegistered) {
      return res.status(400).json({
        error: err.message,
        alreadyRegistered: true,
        inquiryId: err.inquiryId,
        status: err.statusType,
        customerToken: err.customerToken
      });
    }
    res.status(err.status || 500).json({ error: err.message || 'Server error processing registration.' });
  }
};

export const getRegistrationStatus = async (req, res) => {
  const { inquiryId } = req.params;
  try {
    const result = await registrationService.getStatus(inquiryId);
    if (!result) return res.status(404).json({ error: 'Registration not found.' });
    res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=120, stale-while-revalidate=3600');
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Server error retrieving status.' });
  }
};

export const getCouplePhotoRedirect = async (req, res) => {
  const { inquiryId } = req.params;
  try {
    const sub = await Registration.findOne({ inquiryId }, { couplePhoto: 1, programId: 1 }).lean();
    if (!sub || !sub.couplePhoto) {
      return res.redirect(302, '/sample_couple.png');
    }

    // Check if verified archive exists in Google Drive
    const archive = await MediaArchive.findOne({
      registrationId: inquiryId,
      status: { $in: ['VERIFIED', 'ARCHIVED'] }
    }).select('status driveFileId cloudinaryOriginalStatus').lean();

    if (archive && archive.driveFileId) {
      const token = mediaService.generateSignedMediaToken({
        registrationId: inquiryId,
        archiveId: archive._id ? archive._id.toString() : '',
        purpose: 'preview',
        preset: 'normal'
      });
      return res.redirect(302, `/api/admin/media/${encodeURIComponent(inquiryId)}/preview?preset=normal&exp=${token.expiresAt}&sig=${token.sig}`);
    }

    if (sub.couplePhoto.startsWith('http://') || sub.couplePhoto.startsWith('https://')) {
      return res.redirect(302, sub.couplePhoto);
    }
    return res.redirect(302, '/sample_couple.png');
  } catch (err) {
    res.status(500).json({ error: 'Error redirecting to photo.' });
  }
};

export const getPaymentScreenshotRedirect = async (req, res) => {
  const { inquiryId } = req.params;
  try {
    const sub = await Registration.findOne({ inquiryId }, { paymentScreenshot: 1 }).lean();
    if (!sub || !sub.paymentScreenshot) {
      return res.status(404).json({ error: 'Screenshot not found.' });
    }
    if (sub.paymentScreenshot.startsWith('http://') || sub.paymentScreenshot.startsWith('https://')) {
      return res.redirect(302, sub.paymentScreenshot);
    }
    return res.status(404).json({ error: 'Screenshot not available.' });
  } catch (err) {
    res.status(500).json({ error: 'Error redirecting to screenshot.' });
  }
};
