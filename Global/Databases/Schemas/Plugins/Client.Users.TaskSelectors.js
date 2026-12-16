const mongoose = require("mongoose");

const schema = mongoose.model('TaskSelector', new mongoose.Schema({
    _id: String,
    activeTask: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
    taskType: { type: String, default: null },
    lastTaskSelection: { type: Number, default: Date.now() }
}));

module.exports = schema;
