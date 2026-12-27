const { Schema, model } = require('mongoose');

module.exports = model('Run', new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  label: { type: String, required: true, maxlength: 60 },
  results: [{ _id: false, name: String, timeMs: Number }]
}, { timestamps: true }));
