const express = require('express');
const router = express.Router();
const editais = require('../config/edital-geral');

// Controllers
const { getModalidades, getModalidadeBySlug, validarInscricao, getMomentos } = require('../controllers/modalidade.controller.js');
const pontuacao = require('../controllers/pontuacao.controller');
const { getConfig } = require('../controllers/config.controller');
const hallController = require('../controllers/hall.controller'); // <--- NOVO

// Rotas Públicas
router.get('/modalidades', getModalidades);
router.get('/modalidades/:slug', getModalidadeBySlug); 
router.post('/inscricao', validarInscricao);
router.get('/ranking/salas', pontuacao.rankingPublico);
router.get('/ranking/salas/:id', pontuacao.extratoPublico);
router.get('/resultados/modalidades', pontuacao.resultadosPublicos);
router.get('/momentos', getMomentos);
router.get('/config', getConfig);
router.post('/acessos/presenca', require('../controllers/acessos.controller').registrarPresenca);

// Rota Hall Pública
router.get('/hall', hallController.getHall); // <--- NOVO

// Edital Download
const baixarEdital = (arquivo, nome) => (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.download(arquivo, nome, (erro) => {
    if (!erro) return;
    if (!res.headersSent && erro.status === 404) return res.status(404).send('Edital ainda não publicado.');
    next(erro);
  });
};

router.get('/edital-geral', baixarEdital(editais.geral, 'Edital-geral-Intergil-2026.pdf'));
router.get('/edital-wo', baixarEdital(editais.wo, 'Edital-geral-WO-Intergil-2026.pdf'));

module.exports = router;
