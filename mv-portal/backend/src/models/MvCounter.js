import mongoose from 'mongoose';

const MvCounterSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  seq: { type: Number, default: 0 }
}, {
  collection: 'mv_counters',
  timestamps: true,
  autoIndex: false
});

MvCounterSchema.index({ key: 1 }, { unique: true });

export const MvCounter = mongoose.models.MvCounter || mongoose.model('MvCounter', MvCounterSchema);

export async function nextSequence(key, initialFloor = 0) {
  let doc = await MvCounter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    { new: true }
  );
  if (!doc) {
    try {
      doc = await MvCounter.create({ key, seq: initialFloor + 1 });
    } catch (err) {
      if (err?.code === 11000) {
        doc = await MvCounter.findOneAndUpdate({ key }, { $inc: { seq: 1 } }, { new: true });
      } else {
        throw err;
      }
    }
  } else if (initialFloor > 0 && doc.seq <= initialFloor) {
    doc = await MvCounter.findOneAndUpdate(
      { key },
      { $set: { seq: initialFloor + 1 } },
      { new: true }
    );
  }
  return doc.seq;
}
