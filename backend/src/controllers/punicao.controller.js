const mongoose = require('mongoose');
const Sala = require('../models/sala.model');
const Config = require('../models/config.model');
const Punicao = require('../models/punicao.model');
const LogAcao = require('../models/logAcao.model');
const { configuracao } = require('./config.controller');
const { niveis, chaves, modos, valoresAtuais, validarValores, validarQuantidades, valorUnitario,
  nomeNivel, resumir, limiteValor } = require('../edicao/punicoes');

function falha(status, message) {
  throw Object.assign(new Error(message), { status });
}

function rota(fn) {
  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    try { await fn(req, res); }
    catch (erro) {
      if (erro.status) return res.status(erro.status).json({ message: erro.message });
      next(erro);
    }
  };
}

const autor = req => `Gestão: ${req.user.nome}`;
const registrar = (req, acao, session) => LogAcao.create([{ autor: autor(req), acao }], { session });

function ajustarSaldo(sala, delta) {
  const total = sala.pontos - delta;
  if (!Number.isSafeInteger(total)) falha(400, 'A pontuação final é grande demais.');
  sala.pontos = total;
}

async function consultar() {
  const [config, salas, punicoes] = await Promise.all([
    configuracao(),
    Sala.find().select('nome turma logo_url pontos').sort({ turma: 1 }).lean(),
    Punicao.find().select('-__v -operacao').sort({ createdAt: -1 }).lean()
  ]);
  return { niveis, valores: valoresAtuais(config), salas, punicoes };
}

exports.listar = rota(async (_req, res) => res.json(await consultar()));

exports.aplicar = rota(async (req, res) => {
  const { salaId, quantidades, modo = 'nivel', valoresFixos, descricao, operacao } = req.body || {};
  if (typeof salaId !== 'string' || !mongoose.isObjectIdOrHexString(salaId)) falha(400, 'Selecione uma sala válida.');
  const itens = validarQuantidades(quantidades);
  if (!itens) falha(400, 'Informe ao menos uma punição, com até 100 por nível.');
  if (!modos.includes(modo)) falha(400, 'Escolha se a punição acompanha o valor do nível ou fica com valor fixo.');
  if (descricao !== undefined && descricao !== null && typeof descricao !== 'string') falha(400, 'Descrição inválida.');
  const texto = (descricao || '').trim();
  if (texto.length > 240) falha(400, 'Descreva a punição em até 240 caracteres.');
  if (typeof operacao !== 'string' || !/^[a-z0-9-]{1,72}$/i.test(operacao)) falha(400, 'Identificador de lançamento inválido.');

  await mongoose.connection.transaction(async session => {
    if (await Punicao.exists({ operacao }).session(session)) return;
    const sala = await Sala.findById(salaId).session(session);
    if (!sala) falha(404, 'Sala não encontrada.');
    const config = await Config.findById((await configuracao())._id).session(session).lean();
    const valores = valoresAtuais(config);
    const registros = itens.map(({ nivel, quantidade }) => {
      const fixo = modo === 'fixo' ? (valoresFixos?.[nivel] ?? valores[nivel]) : undefined;
      if (modo === 'fixo' && (!Number.isSafeInteger(fixo) || fixo < 0 || fixo > limiteValor))
        falha(400, `Informe um valor válido para a punição ${nomeNivel(nivel).toLowerCase()}.`);
      const registro = { sala: sala._id, nivel, quantidade, modo, operacao, autor: autor(req),
        ...(texto && { descricao: texto }), ...(modo === 'fixo' && { valorUnitario: fixo }) };
      return { ...registro, pontosDescontados: quantidade * valorUnitario(registro, valores) };
    });
    const total = registros.reduce((soma, item) => soma + item.pontosDescontados, 0);
    ajustarSaldo(sala, total);
    await sala.save({ session });
    await Punicao.create(registros, { session, ordered: true });
    await registrar(req, `${sala.nome} recebeu punição (${resumir(itens)}) · −${total} pts${texto ? ` · ${texto}` : ''}`, session);
  });
  res.json(await consultar());
});

exports.salvarValores = rota(async (req, res) => {
  await mongoose.connection.transaction(async session => {
    const config = await Config.findById((await configuracao())._id).session(session);
    const anteriores = valoresAtuais(config);
    const novos = validarValores(req.body?.valores, anteriores);
    if (!novos) falha(400, 'Informe valores inteiros de 0 a 1.000.000 para as punições.');
    const mudaram = chaves.filter(chave => novos[chave] !== anteriores[chave]);
    if (!mudaram.length) return;
    config.valoresPunicao = novos;
    await config.save({ session });

    const afetadas = await Punicao.find({ modo: 'nivel', nivel: { $in: mudaram } }).session(session);
    const deltas = new Map();
    for (const punicao of afetadas) {
      const novo = punicao.quantidade * novos[punicao.nivel];
      const chave = String(punicao.sala);
      deltas.set(chave, (deltas.get(chave) || 0) + novo - punicao.pontosDescontados);
      punicao.pontosDescontados = novo;
      await punicao.save({ session });
    }
    const salas = await Sala.find({ _id: { $in: [...deltas.keys()] } }).session(session);
    for (const sala of salas) {
      ajustarSaldo(sala, deltas.get(String(sala._id)));
      await sala.save({ session });
    }
    await registrar(req, `Alterou o valor das punições: ${mudaram.map(chave =>
      `${nomeNivel(chave).toLowerCase()} ${anteriores[chave]} → ${novos[chave]} pts`).join(', ')}.`, session);
  });
  res.json(await consultar());
});

exports.desfazer = rota(async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) falha(400, 'Punição inválida.');
  await mongoose.connection.transaction(async session => {
    const punicao = await Punicao.findById(req.params.id).session(session);
    if (!punicao) falha(404, 'Esta punição já foi desfeita.');
    const sala = await Sala.findById(punicao.sala).session(session);
    if (sala) {
      ajustarSaldo(sala, -punicao.pontosDescontados);
      await sala.save({ session });
    }
    await punicao.deleteOne({ session });
    await registrar(req, `Desfez punição de ${sala?.nome || 'sala removida'} (${resumir([punicao])}) · +${punicao.pontosDescontados} pts`, session);
  });
  res.json(await consultar());
});
