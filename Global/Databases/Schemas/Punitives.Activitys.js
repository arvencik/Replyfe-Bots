const mongoose = require("mongoose");

const VK = mongoose.models['intervalVk'] || mongoose.model('intervalVk', new mongoose.Schema({
    No: Number,
    _id: String,
    Duration: String
}));

const DC = mongoose.models['intervalDc'] || mongoose.model('intervalDc', new mongoose.Schema({
    No: Number,
    _id: String,
    Duration: String
}));

const STREAM = mongoose.models['intervalStreamer'] || mongoose.model('intervalStreamer', new mongoose.Schema({
    No: Number,
    _id: String,
    Duration: String
}));

const ETKINLIK = mongoose.models['intervalActivity'] || mongoose.model('intervalActivity', new mongoose.Schema({
    No: Number,
    _id: String,
    Duration: String
}));

module.exports = {VK, DC, STREAM, ETKINLIK};

