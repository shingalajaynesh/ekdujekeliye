/**
 * Shared MongoDB filter predicates separating genuine VIP passes
 * (VIP invite links, IP-prefixed invites, and staff/admin manual VIP passes)
 * from Free Seat Link registrations (`freeSeatLinkId` / `freeSeatLinkCode` / `freeSeatType`).
 */

export const EXCLUDE_FREE_SEAT_CONDITION = {
  freeSeatLinkId: null,
  freeSeatLinkCode: { $in: [null, ''] },
  freeSeatType: { $in: [null, ''] }
};

export const VIP_TRUE_FILTER = {
  $and: [
    {
      $or: [
        { isVip: true },
        { inquiryId: { $regex: '(?:^|-)IP-', $options: 'i' } },
        { 'payment.provider': 'manual_invite' }
      ]
    },
    EXCLUDE_FREE_SEAT_CONDITION
  ]
};

export const VIP_FALSE_FILTER = {
  isVip: { $ne: true },
  inquiryId: { $not: /(?:^|-)IP-/i },
  'payment.provider': { $ne: 'manual_invite' },
  team100MemberId: { $in: [null, undefined] },
  team100ReferralCode: { $in: [null, undefined] }
};
