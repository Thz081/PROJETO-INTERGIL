const mongoose = require('mongoose');

const inscricaoSchema = new mongoose.Schema({
    aluno: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Aluno',
        required: true,
        unique: true 
    },
    modalidades: [String],
    formatosReserva: { type: [String], default: undefined },
    turmaOrigem: String,
    pontuacaoTotal: {
        type: Number,
        default: 0
    },
    data_inscricao: {
        type: Date,
        default: Date.now
    }
}, { collection: 'inscricoes' });
inscricaoSchema.index({ turmaOrigem: 1 });

module.exports = mongoose.model('Inscricao', inscricaoSchema);
