// Arquivo: InterDoZero/src/routes/admin.routes.js
// VERSÃO 3.4 - COM HALL DA FAMA CORRIGIDO

const express = require('express');
const router = express.Router();

// Middlewares de Autenticação
const { protect, isAdmin } = require('../middleware/auth.middleware.js');

// Middlewares de Upload
const { verificarPDF, uploadGeral, uploadMomento, uploadLogo } = require('../middleware/upload.middleware.js');

// Controllers Antigos
const {
  getSalasAdmin,
  createSala,
  updateSala,
  deleteSala,
  getLogs,
  getAllInscricoes,
  uploadEditalGeral,
  uploadEditalWo,
  getAllMomentosAdmin,
  createMomento,
  deleteMomento
} = require('../controllers/admin.controller');

const { updateConfig, updateLogo } = require('../controllers/config.controller');
const gestaoController = require('../controllers/gestao.controller.js');
const pontuacao = require('../controllers/pontuacao.controller');
const punicoes = require('../controllers/punicao.controller');

// === >>> O IMPORT QUE FALTOU <<< ===
const hallController = require('../controllers/hall.controller.js'); 

// Proteção Global
router.use(protect, isAdmin);
router.get('/acessos', require('../controllers/acessos.controller').listarAcessos);

router.post('/edital-modalidade', uploadGeral.single('edital'), verificarPDF, require('../controllers/monitor.controller').uploadEdital);
router.post('/importar-alunos', require('../controllers/importacao.controller'));
router.post('/salas/:id/logo', uploadLogo.single('logo'), async (req, res) => {
  if (!req.file) return res.sendStatus(400);
  const sala = await require('../models/sala.model').findByIdAndUpdate(req.params.id, { logo_url: '/arquivos/' + req.file.filename }, { new: true });
  res.status(sala ? 200 : 404).json(sala);
});

// === ROTAS DE SALAS ===
router.route('/salas')
  .get(getSalasAdmin)
  .post(createSala);

router.route('/salas/:id')
  .put(updateSala)
  .delete(deleteSala);

// === ROTAS DE PONTUAÇÃO E LOGS ===
router.put('/pontos', pontuacao.lancarPontos);
router.get('/pontuacao', pontuacao.gestaoPontuacao);
router.put('/pontuacao/podios/:id', pontuacao.salvarPodio);
router.get('/punicoes', punicoes.listar);
router.post('/punicoes', punicoes.aplicar);
router.put('/punicoes/valores', punicoes.salvarValores);
router.delete('/punicoes/:id', punicoes.desfazer);
router.get('/logs', getLogs);
router.get('/inscricoes', getAllInscricoes);
router.get('/inscricoes/relatorio-wo', async (_req, res, next) => {
  try {
    const Sala = require('../models/sala.model');
    const Modalidade = require('../models/modalidade.model');
    const Inscricao = require('../models/inscricao.model');
    const { gerarRelatorioWo } = require('../edicao/relatorio-wo');
    const [salas, modalidades, inscricoes] = await Promise.all([
      Sala.find().select('nome turma').lean(),
      Modalidade.find().select('nome slug submodalidades.nome submodalidades.genero submodalidades.inscricao').lean(),
      Inscricao.find().select('aluno turmaOrigem modalidades')
        .populate({ path: 'aluno', select: 'turma', match: { ativo: { $ne: false } } }).lean()
    ]);
    res.set('Cache-Control', 'private, no-store').json(gerarRelatorioWo(salas, modalidades, inscricoes));
  } catch (erro) {
    next(erro);
  }
});
router.get('/alunos', async (_req, res) => {
  const Aluno = require('../models/aluno.model');
  const Inscricao = require('../models/inscricao.model');
  const alunos = await Aluno.aggregate([
    { $match: { ativo: { $ne: false } } },
    { $project: { nome: 1, n_inscricao: 1, turma: 1, sexo: 1 } },
    { $lookup: {
      from: Inscricao.collection.name, localField: '_id', foreignField: 'aluno', as: 'registros',
      pipeline: [{ $project: { modalidades: 1, pontuacaoTotal: 1, data_inscricao: 1 } }]
    } },
    { $set: { inscricao: { $first: '$registros' } } },
    { $unset: 'registros' },
    { $sort: { turma: 1, nome: 1 } }
  ]);
  res.json(alunos);
});


// === ROTA DO EDITAL GERAL ===
router.post(
  '/upload-edital-geral',
  uploadGeral.single('editalGeral'), verificarPDF,
  uploadEditalGeral
);

router.post('/upload-edital-wo', uploadGeral.single('editalWo'), verificarPDF, uploadEditalWo);

// === ROTA DE MOMENTOS (GALERIA) ===
router.route('/momentos')
  .get(getAllMomentosAdmin)
  .post(
    uploadMomento.single('arquivoMomento'),
    createMomento
  );

router.route('/momentos/:id')
  .delete(deleteMomento);

// === ROTAS DE CONFIGURAÇÃO DO SITE ===
router.put('/config', updateConfig); 

router.put(
    '/config/logo', 
    uploadLogo.single('logo'), 
    updateLogo
);

const relatarDocumentosPendentes = tipo => async (_req, res, next) => {
  try {
    const Modalidade = require('../models/modalidade.model');
    const Monitor = require('../models/monitor.model');
    const { camposDocumento, listarDocumentosPendentes } = require('../edicao/documentos-pendentes');
    const campos = camposDocumento[tipo];
    const [modalidades, monitores] = await Promise.all([
      Modalidade.find().select(`nome slug categoria ${campos.geral} submodalidades.nome submodalidades.${campos.formato} submodalidades.chaveamentosPorGenero`).lean(),
      Monitor.find().select('nome matricula todasModalidades modalidadesIds modalidadeId restricoesFormato').lean()
    ]);
    res.set('Cache-Control', 'no-store').json(listarDocumentosPendentes(modalidades, monitores, tipo));
  } catch (erro) {
    next(erro);
  }
};
router.get('/modalidades/editais-pendentes', relatarDocumentosPendentes('edital'));
router.get('/modalidades/chaveamentos-pendentes', relatarDocumentosPendentes('chaveamento'));
router.get('/modalidades/categorias', gestaoController.categorias);

router.post(
    '/modalidades', 
    uploadLogo.fields([
        { name: 'imgCarrossel', maxCount: 1 }, // Campo 1
        { name: 'imgDetalhe', maxCount: 1 }    // Campo 2
    ]), 
    gestaoController.createModalidade
);

// Adicionando rota de UPDATE (Editar) que vamos precisar na Fase 3
router.put(
    '/modalidades/:id',
    uploadLogo.fields([
        { name: 'imgCarrossel', maxCount: 1 },
        { name: 'imgDetalhe', maxCount: 1 }
    ]),
    gestaoController.updateModalidade // Vamos criar essa função agora
);

router.delete('/modalidades/:id', gestaoController.deleteModalidade);

// === HALL DA FAMA (NOVO) ===
// Agora vai funcionar porque importamos o hallController lá em cima!
router.get('/hall', hallController.getHall);
router.post(
    '/hall', 
    uploadLogo.single('logo'), // <--- O SALVADOR (Aceita Imagem)
    hallController.createEntry
);
router.delete('/hall/:id', hallController.deleteEntry);

module.exports = router;
