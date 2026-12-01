const { Schema, model, Types } = require('mongoose');

// Opciones que el usuario configura al crear un perfil de escaneo
const optionsSchema = new Schema(
  {
    scanType:       { type: String, default: '-sV' },
    ports:          { type: String, default: '' },
    topPorts:       { type: Number, default: 100 },
    timing:         { type: Number, default: 3 },
    serviceVersion: { type: Boolean, default: true },
    osDetection:    { type: Boolean, default: false },
    noPing:         { type: Boolean, default: false },
    scripts:        { type: String, default: 'none' },
  },
  { _id: false }
);

const profileSchema = new Schema(
  {
    userId:  { type: Types.ObjectId, ref: 'User', required: true, index: true },
    name:    { type: String, required: true, trim: true, maxlength: 100 },
    options: { type: optionsSchema, default: () => ({}) },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } }
);

profileSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    ret.userId = ret.userId.toString();
    delete ret._id;
    delete ret.__v;
  },
});

module.exports = model('Profile', profileSchema);
