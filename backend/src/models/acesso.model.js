const mongoose = require('mongoose');

const acessoSchema = new mongoose.Schema({
  _id: String,
  visitante: { type: String, required: true },
  dia: { type: String, required: true, index: true },
  ultimoEm: { type: Date, required: true, index: true },
  expiraEm: { type: Date, required: true, expires: 0 }
}, { collection: 'acessos_intergil', versionKey: false });

module.exports = mongoose.model('Acesso', acessoSchema);
