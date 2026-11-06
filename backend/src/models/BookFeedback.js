import mongoose from 'mongoose';

const BookFeedbackSchema = new mongoose.Schema({
  orderId: { type: String, index: true },
  customerName: { type: String, required: true, trim: true },
  phone: { type: String, trim: true },
  city: { type: String, default: '', trim: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  favoriteTopic: { type: String, default: '' },
  reviewText: { type: String, required: true, trim: true },
  recommendAsGift: { type: String, default: 'yes' },
  isApprovedForPublic: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
}, {
  collection: 'book_feedbacks',
  timestamps: true,
  autoIndex: false
});

BookFeedbackSchema.index({ createdAt: -1 });

export { BookFeedbackSchema };
export const BookFeedback = mongoose.models.BookFeedback || mongoose.model('BookFeedback', BookFeedbackSchema);

