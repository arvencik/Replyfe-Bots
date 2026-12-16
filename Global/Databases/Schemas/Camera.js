const mongoose = require("mongoose");

const cameraSchema = new mongoose.Schema({
  userID: { type: String, required: true },
  sessions: { type: [{ channelID: String, Start: Number, End: Number }], default: [] }
});

module.exports = mongoose.model("Camera", cameraSchema);