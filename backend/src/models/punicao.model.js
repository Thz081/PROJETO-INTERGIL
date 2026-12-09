const mongoose = require('mongoose');
const { chaves, modos } = require('../edicao/punicoes');

// Fica fora de movimentosPontuacao para não aparecer no extrato público.
const schema = new mongoose.Schema({
  sala: { type: mongoose.Schema.Types.ObjectId, ref: 'Sala', required: true, index: true },
  nivel: { type: String, enum: chaves, required: true },
  quantidade: { type: Number, required: true, min: 1 },
  modo: { type: String, enum: modos, required: true },
  valorUnitario: Number,
  pontosDescontados: { type: Number, required: true },
  descricao: { type: String, maxlength: 240 },
  autor: String,
  operacao: { type: String, index: true }
}, { timestamps: true, collection: 'punicoes' });

module.exports = mongoose.model('Punicao', schema);
