const { Schema, model, Types } = require('mongoose');

const scanSchema = new Schema(
  {
    userId:         { type: Types.ObjectId, ref: 'User',    required: true, index: true },
    targetId:       { type: Types.ObjectId, ref: 'Target',  default: null },
    profileId:      { type: Types.ObjectId, ref: 'Profile', default: null },
    name:           { type: String, required: true, trim: true, maxlength: 100 },
    hostSnapshot:   { type: String, required: true }, // host en el momento del escaneo
    options:        { type: Schema.Types.Mixed, default: {} },
    commandPreview: { type: String, default: '' },
    authorizedAt:   { type: Date,   default: null },
    status:         { type: String, enum: ['running', 'completed', 'failed', 'cancelled'], default: 'running' },
    startedAt:      { type: Date,   default: Date.now },
    finishedAt:     { type: Date,   default: null },
    durationMs:     { type: Number, default: null },
    tags:           { type: [String], default: [] },
    notes:          { type: String, default: '', maxlength: 500 },
    result:         { type: Schema.Types.Mixed, default: null }, // { raw: xml } o { error: msg }
  },
  { timestamps: false }
);

scanSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    ret.userId = ret.userId?.toString();
    if (ret.targetId)  ret.targetId  = ret.targetId.toString();
    if (ret.profileId) ret.profileId = ret.profileId.toString();
    delete ret._id;
    delete ret.__v;
  },
});

module.exports = model('Scan', scanSchema);
