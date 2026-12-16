const mongoose = require("mongoose");

const dovizRateSchema = new mongoose.Schema({
  _id: { type: String, default: "doviz" },
  current: { type: Number, required: true },
  previous: { type: Number, required: true },
  date: { type: String, required: true },
  // Arz-talep piyasası: bir sonraki tick'e kadar biriken Altın alım/satım hacmi (Altın cinsinden)
  buyVolume: { type: Number, default: 0 },
  sellVolume: { type: Number, default: 0 }
});

module.exports = mongoose.model("DovizRate", dovizRateSchema, "DovizRates");
