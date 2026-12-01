const { Schema, model, Types } = require('mongoose');

const targetSchema = new Schema(
  {
    userId:  { type: Types.ObjectId, ref: 'User', required: true, index: true },
    alias:   { type: String, required: true, trim: true, maxlength: 100 },
    host:    { type: String, required: true, trim: true, maxlength: 253 },
    tags:    { type: [String], default: [] },
    notes:   { type: String, default: '', maxlength: 500 },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } }
);

targetSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    ret.userId = ret.userId.toString();
    delete ret._id;
    delete ret.__v;
  },
});

module.exports = model('Target', targetSchema);
