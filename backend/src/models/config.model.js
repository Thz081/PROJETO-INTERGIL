const mongoose = require('mongoose');
const configSchema = new mongoose.Schema({
  siteName: { type: String, default: "Intergil 2026" },
  logoUrl: { type: String, default: "/images/armoriar.png" },
  headerLogoUrl: String,
  rankingVisivel: { type: Boolean, default: true },
  manutencao: { type: Boolean, default: false },
  valoresPunicao: {
    leve: { type: Number, default: 0 },
    moderada: { type: Number, default: 0 },
    grave: { type: Number, default: 0 },
    gravissima: { type: Number, default: 0 }
  }
});
module.exports = mongoose.model('Config', configSchema);
