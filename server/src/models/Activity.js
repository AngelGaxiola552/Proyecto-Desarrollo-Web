const { Schema, model, Types } = require('mongoose');

const activitySchema = new Schema(
  {
    userId:   { type: Types.ObjectId, ref: 'User', required: true, index: true },
    action:   { type: String, required: true },
    entity:   { type: String, required: true },
    entityId: { type: String, default: null },
    meta:     { type: Schema.Types.Mixed, default: {} },
    ip:       { type: String, default: '' },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

activitySchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    ret.userId = ret.userId.toString();
    delete ret._id;
    delete ret.__v;
  },
});

module.exports = model('Activity', activitySchema);
