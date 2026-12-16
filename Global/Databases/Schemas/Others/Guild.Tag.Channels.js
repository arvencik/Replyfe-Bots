const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  guildID: { type: String, required: true },
  channelIDs: { type: [String], default: [] }
});

const model = mongoose.model("TagChannels", schema);

module.exports = model;

