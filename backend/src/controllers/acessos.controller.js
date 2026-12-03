const { createHash } = require('node:crypto');
const Acesso = require('../models/acesso.model');
const { diaLocal, diasRecentes, janelaOnlineMs, resumirAcessos } = require('../edicao/acessos');

const diasDeHistorico = 31;
const duracaoHistorico = diasDeHistorico * 86_400_000;
let janela = 0;
let recebidos = 0;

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
      $setOnInsert: { dia, visitante, expiraEm: new Date(agora + duracaoHistorico) },
      $max: { ultimoEm: new Date(agora) }
    }, { upsert: true });
    res.sendStatus(204);
  } catch (erro) {
    if (erro.code === 11000) return res.sendStatus(204);
    next(erro);
  }
}

async function listarAcessos(req, res, next) {
  const periodo = req.query.dias ?? '7';
  if (!['7', '14', '30'].includes(periodo)) return res.sendStatus(400);
  const quantidade = Number(periodo);
  const agora = Date.now();
  const dias = diasRecentes(agora, quantidade);
  try {
    const [resultado, online] = await Promise.all([
      Acesso.aggregate([
        { $match: { dia: { $gte: dias[0], $lte: dias.at(-1) } } },
        { $facet: {
          contagens: [{ $group: { _id: '$dia', visitantes: { $sum: 1 } } }],
          unicos: [{ $group: { _id: '$visitante' } }, { $count: 'total' }]
        } }
      ]),
      Acesso.distinct('visitante', { ultimoEm: { $gte: new Date(agora - janelaOnlineMs) } })
    ]);
    const { contagens, unicos } = resultado[0];
    res.set('Cache-Control', 'private, no-store').json(resumirAcessos(dias, contagens, unicos[0]?.total || 0, online.length));
  } catch (erro) {
    next(erro);
  }
}

module.exports = { registrarPresenca, listarAcessos };
