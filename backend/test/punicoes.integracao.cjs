const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const Gestao = require('/app/src/models/gestao.model');

let token;
async function chamar(url, metodo = 'GET', dados, protegido = true) {
  const resposta = await fetch('http://127.0.0.1:3001/api' + url, { method: metodo,
    headers: { ...(protegido && token && { Authorization: 'Bearer ' + token }), ...(dados && { 'Content-Type': 'application/json' }) },
    body: dados && JSON.stringify(dados) });
  return [resposta.status, await resposta.json()];
}

async function testar() {
  assert.match(process.env.MONGO_URI || '', /^mongodb:\/\/mongo:27017\/intergil2026\?/);
  await mongoose.connect(process.env.MONGO_URI);
  assert.equal((await chamar('/admin/punicoes', 'GET', undefined, false))[0], 401);

  const nome = 'Gestão teste de punições';
  const senha = 'punicoes-ficticia-teste';
  await Gestao.create({ nome, senha: await bcrypt.hash(senha, 4), role: 'gestao' });
  const [login, sessao] = await chamar('/auth/login-gestao', 'POST', { nome, senha }, false);
  assert.equal(login, 200);
  token = sessao.token;

  const [, inicial] = await chamar('/admin/punicoes');
  assert.deepEqual(inicial.niveis.map(nivel => nivel.chave), ['leve', 'moderada', 'grave', 'gravissima']);
  assert.deepEqual(inicial.valores, { leve: 0, moderada: 0, grave: 0, gravissima: 0 });
  assert.equal((await chamar('/config', 'GET', undefined, false))[1].valoresPunicao, undefined);
  const wardens = inicial.salas.find(sala => sala.nome === 'Wardens');
  const base = wardens.pontos;
  const caminho = '/ranking/salas/' + wardens._id;
  const extrato = async () => (await chamar(caminho, 'GET', undefined, false))[1];
  const extratoAntes = await extrato();
  const punicoesNoExtrato = dados => dados.movimentos.filter(item => item.tipo === 'punicao');
  const saldo = async () => (await chamar('/admin/punicoes'))[1].salas.find(sala => sala._id === wardens._id).pontos;
  const aplicar = dados => chamar('/admin/punicoes', 'POST', { salaId: wardens._id, ...dados });
  const valores = valores => chamar('/admin/punicoes/valores', 'PUT', { valores });

  assert.equal((await aplicar({ quantidades: {}, operacao: 'vazia' }))[0], 400);
  assert.equal((await aplicar({ quantidades: { pesada: 1 }, operacao: 'nivel-invalido' }))[0], 400);
  assert.equal((await aplicar({ quantidades: { leve: 1 } }))[0], 400);
  assert.equal((await valores({ leve: -10 }))[0], 400);

  assert.equal((await aplicar({ quantidades: { leve: 2 }, descricao: 'Atraso na abertura', operacao: 'leves' }))[0], 200);
  assert.equal(await saldo(), base);
  const punicaoSemDesconto = punicoesNoExtrato(await extrato());
  assert.equal(punicaoSemDesconto.length, 1);
  assert.equal(punicaoSemDesconto[0].pontos, 0);
  assert.equal((await valores({ leve: 50 }))[0], 200);
  assert.equal(await saldo(), base - 100);

  assert.equal((await aplicar({ quantidades: { grave: 1 }, modo: 'fixo', valoresFixos: { grave: 200 }, operacao: 'grave-fixa' }))[0], 200);
  assert.equal((await aplicar({ quantidades: { grave: 1 }, modo: 'fixo', valoresFixos: { grave: 200 }, operacao: 'grave-fixa' }))[0], 200);
  assert.equal(await saldo(), base - 300);
  assert.equal((await valores({ grave: 10 }))[0], 200);
  assert.equal(await saldo(), base - 300);

  const [, dados] = await chamar('/admin/punicoes');
  const daSala = dados.punicoes.filter(item => item.sala === wardens._id);
  assert.equal(daSala.length, 2);
  assert.equal(daSala.find(item => item.nivel === 'leve').descricao, 'Atraso na abertura');
  assert.equal(daSala.find(item => item.nivel === 'grave').pontosDescontados, 200);

  const extratoDepois = await extrato();
  const linhas = punicoesNoExtrato(extratoDepois);
  assert.equal(linhas.length, 2);
  const [grave, leve] = linhas;
  assert.deepEqual([grave.motivo, grave.quantidade, grave.pontos], ['Punição grave', 1, -200]);
  assert.deepEqual([leve.motivo, leve.quantidade, leve.pontos], ['Punição leve', 2, -100]);
  assert.deepEqual(Object.keys(leve).sort(), ['_id', 'motivo', 'pontos', 'quantidade', 'registradoEm', 'tipo']);
  assert.deepEqual(extratoDepois.movimentos.filter(item => item.tipo !== 'punicao'), extratoAntes.movimentos);
  assert.equal(extratoDepois.adicionados, extratoAntes.adicionados);
  assert.equal(extratoDepois.descontados, extratoAntes.descontados + 300);
  assert.equal(extratoDepois.sala.pontos, base - 300);
  assert.equal(extratoDepois.adicionados - extratoDepois.descontados, extratoDepois.sala.pontos);

  const outraSala = inicial.salas.find(sala => sala._id !== wardens._id);
  const [, outroExtrato] = await chamar('/ranking/salas/' + outraSala._id, 'GET', undefined, false);
  assert.deepEqual(punicoesNoExtrato(outroExtrato), []);

  assert.equal((await chamar('/admin/punicoes/' + daSala.find(item => item.nivel === 'leve')._id, 'DELETE'))[0], 200);
  assert.equal(await saldo(), base - 200);
  assert.deepEqual(punicoesNoExtrato(await extrato()), [grave]);
  assert.equal((await chamar('/admin/punicoes/' + daSala.find(item => item.nivel === 'grave')._id, 'DELETE'))[0], 200);
  assert.equal(await saldo(), base);
  assert.deepEqual(await extrato(), extratoAntes);
  assert.equal((await valores({ leve: 0, grave: 0 }))[0], 200);
  console.log('Punições por nível, valores fixos, recálculo, repetição, desfazer e extrato público conferidos.');
}

testar().catch(erro => { console.error(erro); process.exitCode = 1; }).finally(() => mongoose.disconnect());
