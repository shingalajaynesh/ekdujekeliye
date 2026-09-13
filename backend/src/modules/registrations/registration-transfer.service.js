import { Event } from '../../models/Event.js';
import { Registration } from '../../models/Registration.js';
import { Pass } from '../../models/Pass.js';
import { getNextSequence } from '../../models/Counter.js';
import { transferNotificationService } from '../../services/transferNotification.service.js';

export class RegistrationTransferService {
  /**
   * Transfer multiple registrations to a target seminar event
   */
  async transferSubmissions(inquiryIds, targetProgramId) {
    const targetProgram = await Event.findOne({
      $or: [{ id: targetProgramId }, { slug: targetProgramId }]
    });
    if (!targetProgram) {
      const err = new Error('Target program slot not found.');
      err.status = 404;
      throw err;
    }

    const submissions = await Registration.find({ inquiryId: { $in: inquiryIds }, isDeleted: { $ne: true } });
    const movedItems = [];

    const seqPad = String(targetProgram.sequenceNumber || 1).padStart(2, '0');
    const counterKey = targetProgram.sequenceNumber ? `inquiryNumber_${targetProgram.id}` : 'inquiryNumber';

    for (const sub of submissions) {
      if (sub.programId === targetProgram.id) {
        continue;
      }

      const nextSeq = await getNextSequence(counterKey);
      const newInquiryId = targetProgram.sequenceNumber
        ? `EK${seqPad}-${String(nextSeq).padStart(2, '0')}`
        : `CPL-${nextSeq}`;

      await Registration.updateOne(
        { _id: sub._id },
        {
          $set: {
            inquiryId: newInquiryId,
            previousInquiryId: sub.inquiryId,
            programId: targetProgram.id,
            programName: targetProgram.name,
            programDate: targetProgram.date,
            programTime: targetProgram.time || '8:30 PM',
            venue: targetProgram.venue || sub.venue,
            venueAddress: targetProgram.venueAddress || sub.venueAddress,
            updatedAt: new Date()
          },
          $push: {
            transferHistory: {
              fromProgramId: sub.programId,
              toProgramId: targetProgram.id,
              oldInquiryId: sub.inquiryId,
              newInquiryId: newInquiryId,
              transferredAt: new Date(),
              reason: 'Bulk slot transfer'
            }
          }
        }
      );

      await Pass.updateMany(
        { inquiryId: sub.inquiryId },
        { $set: { inquiryId: newInquiryId, eventId: targetProgram.id } }
      ).catch(() => {});

      transferNotificationService.processTransfer({
        registrationOrId: sub._id,
        targetProgramOrId: targetProgram,
        oldInquiryId: sub.inquiryId,
        newInquiryId,
        source: 'bulk_transfer'
      }).catch((err) => console.warn('[RegistrationTransferService] Transfer notification error:', err.message));

      movedItems.push({ oldInquiryId: sub.inquiryId, newInquiryId });
    }

    return {
      targetProgram,
      transferred: movedItems
    };
  }
}

export const registrationTransferService = new RegistrationTransferService();
