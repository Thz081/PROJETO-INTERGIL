const { createHash } = require('node:crypto');
const Acesso = require('../models/acesso.model');
const Inscricao = require('../models/inscricao.model');
const {
  diaLocal, diasRecentes, janelaOnlineMs, resumirAcessos,
  inicioHistoricoInscricoes, fimHistoricoInscricoes, resumirHistoricoInscricoes,
  quantidadeDeDiasDoEvento, resumirAtividade
} = require('../edicao/acessos');

const diasDeHistorico = 400;
const duracaoHistorico = diasDeHistorico * 86_400_000;
let janela = 0;
let recebidos = 0;
const consultasRecentes = new Map();

async function registrarPresenca(req, res, next) {
  const id = req.body?.visitante;
  if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)) return res.sendStatus(400);
  const agora = Date.now();
  const intervalo = Math.floor(agora / 10_000);
  if (janela !== intervalo) {
    janela = intervalo;
    recebidos = 0;
  }
  if (++recebidos > 600) return res.sendStatus(429);

  const dia = diaLocal(agora);
  const visitante = createHash('sha256').update(id).digest('hex');
  const filtro = { _id: dia + ':' + visitante };
  try {
    await Acesso.updateOne(filtro, {
      $setOnInsert: { dia, visitante },
      $max: { ultimoEm: new Date(agora), expiraEm: new Date(agora + duracaoHistorico) }
    }, { upsert: true });
    res.sendStatus(204);
  } catch (erro) {
    if (erro.code === 11000) return res.sendStatus(204);
    next(erro);
  }
}

function consultarHistorico(dias, agora, mensal) {
  const hoje = dias.at(-1);
  const chave = dias.length;
  const recente = consultasRecentes.get(chave);
  if (recente?.hoje === hoje && agora < recente.expira) return recente.resultado;

  const agrupamentos = {
    contagens: [{ $group: { _id: '$dia', visitantes: { $sum: 1 } } }],
    unicos: [{ $group: { _id: '$visitante' } }, { $count: 'total' }]
  };
  if (mensal) agrupamentos.meses = [
    { $group: { _id: { mes: { $substrBytes: ['$dia', 0, 7] }, visitante: '$visitante' } } },
    { $group: { _id: '$_id.mes', visitantes: { $sum: 1 } } }
  ];
  const resultado = Promise.all([
    Acesso.aggregate([
      { $match: { dia: { $gte: dias[0], $lte: hoje } } },
      { $facet: agrupamentos }
    ]).exec(),
    Acesso.findOne().sort('dia').select('dia -_id').lean(),
    Inscricao.aggregate([
      { $match: {
        data_inscricao: { $gte: inicioHistoricoInscricoes, $lt: fimHistoricoInscricoes },
        'modalidades.0': { $exists: true }
      } },
      { $group: {
        _id: { $dateToString: { date: '$data_inscricao', format: '%Y-%m-%d', timezone: 'America/Fortaleza' } },
        total: { $sum: 1 }
      } }
    ]).exec()
  ]);
  consultasRecentes.set(chave, { hoje, expira: agora + 60_000, resultado });
  resultado.catch(() => {
    if (consultasRecentes.get(chave)?.resultado === resultado) consultasRecentes.delete(chave);
  });
  return resultado;
}

async function listarAcessos(req, res, next) {
  const periodo = req.query.dias ?? '7';
  if (!['evento', '1', '7', '14', '30', '365'].includes(periodo)) return res.sendStatus(400);
  const agora = Date.now();
  const quantidade = periodo === 'evento' ? quantidadeDeDiasDoEvento(agora) : Number(periodo);
  const mensal = quantidade > 30;
  const dias = diasRecentes(agora, quantidade);
  try {
    const [[resultado, primeiro, inscricoesHistoricas], online] = await Promise.all([
      consultarHistorico(dias, agora, mensal),
      Acesso.distinct('visitante', { ultimoEm: { $gte: new Date(agora - janelaOnlineMs) } })
    ]);
    const { contagens, unicos, meses } = resultado[0];
    const inicioColeta = primeiro?.dia || null;
    const historico = resumirHistoricoInscricoes(inscricoesHistoricas);
    res.set('Cache-Control', 'private, no-store')
      .json({
        ...resumirAcessos(dias, contagens, unicos[0]?.total || 0, online.length, meses, inicioColeta || dias.at(-1)),
        inicioColeta,
        inscricoesHistoricas: historico,
        atividade: resumirAtividade(dias, contagens, historico, inicioColeta, mensal)
      });
  } catch (erro) {
    next(erro);
  }
}

module.exports = { registrarPresenca, listarAcessos };
