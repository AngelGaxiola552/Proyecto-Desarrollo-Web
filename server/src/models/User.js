const { Schema, model } = require('mongoose');

const userSchema = new Schema(
  {
    name:         { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email:        { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role:         { type: String, enum: ['user', 'admin'], default: 'user' },
    avatar:       { type: String, default: null }, // base64 reducida en el navegador
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } }
);

// El campo id virtual de Mongoose devuelve el _id como string
userSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.passwordHash; // nunca viaja por la red
  },
});

module.exports = model('User', userSchema);
