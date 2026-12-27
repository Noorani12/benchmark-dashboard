const { Schema, model } = require('mongoose');

module.exports = model('User', new Schema({
  username: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  baselineRunId: { type: Schema.Types.ObjectId, ref: 'Run', default: null }
}, { timestamps: true }));
