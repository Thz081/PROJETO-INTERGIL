const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const Gestao = require('/app/src/models/gestao.model');
const Podio = require('/app/src/models/podio.model');
const Sala = require('/app/src/models/sala.model');

let token;
async function chamar(url, metodo = 'GET', dados, protegido = false) {
  const resposta = await fetch('http://127.0.0.1:3001/api' + url, { method: metodo,
    headers: { ...(protegido && { Authorization: 'Bearer ' + token }), ...(dados && { 'Content-Type': 'application/json' }) },
    body: dados && JSON.stringify(dados) });
  return [resposta.status, await resposta.json()];
}

async function testar() {
  assert.match(process.env.MONGO_URI || '', /^mongodb:\/\/mongo:27017\/intergil2026\?/);
  await mongoose.connect(process.env.MONGO_URI);
  const [, inicial] = await chamar('/ranking/salas');
  assert.equal(inicial.reduce((pontos,sala) => pontos+sala.pontos,0), 5000, 'Use uma base de homologação recém-criada.');
  const porNome = Object.fromEntries(inicial.map(sala => [sala.nome, sala]));
  const { Olympus, Monarcas, Valhalla, Ardharia } = porNome;
  assert.deepEqual([Olympus.pontos, Monarcas.pontos, Valhalla.pontos, Ardharia.pontos],[800,500,500,800]);
  const caminho = '/ranking/salas/' + Olympus._id;
  const extrato = async () => (await chamar(caminho))[1];
  assert.deepEqual(new Set((await extrato()).movimentos.map(item => item.motivo)), new Set(['Taça das Casas 2026.2','Entrega da camisa do Intergil']));
  assert.equal((await chamar('/admin/pontuacao'))[0],401);

  const senha = 'pontuacao-ficticia-teste';
  const nome = 'Gestão teste de pontuação';
  await Gestao.create({ nome, senha: await bcrypt.hash(senha,4), role: 'gestao' });
  const [login, sessao] = await chamar('/auth/login-gestao', 'POST', { nome, senha });
  assert.equal(login,200);
  token = sessao.token;
  const salvar = (posicoes, versao, formato = 'Feminino') =>
    chamar('/admin/pontuacao/podios/101','PUT',{formato,posicoes,versao},true);
  const vencedor = [Olympus._id, Monarcas._id, Valhalla._id];
  const dupla = [Olympus._id, Olympus._id, null];
  assert.equal((await salvar(dupla,0,'Masculino'))[0],200);
  assert.equal((await extrato()).sala.pontos,1600);
  assert.deepEqual((await extrato()).movimentos.filter(item => item.colocacao).map(item => item.colocacao).sort(),[1,2]);
  assert.equal((await salvar([null, Olympus._id, null],1,'Masculino'))[0],200);
  assert.equal((await extrato()).sala.pontos,1100);
  assert.equal((await salvar([null,null,null],2,'Masculino'))[0],200);
  assert.equal((await extrato()).sala.pontos,800);
  assert.equal((await salvar(vencedor,0,'Qualquer'))[0],400);
  const [salvo,pontos] = await salvar(vencedor,0);
  assert.equal(salvo,200);
  assert.equal(pontos.salas.find(sala => sala._id === Olympus._id).pontos,1300);
  assert.equal((await salvar(vencedor,0))[0],200);
  assert.equal((await extrato()).sala.pontos,1300);
  assert.equal((await salvar([Ardharia._id, Monarcas._id, Valhalla._id],0))[0],409);
  assert.equal((await salvar([Monarcas._id, Olympus._id, null],1))[0],200);
  assert.equal((await extrato()).sala.pontos,1100);
  const [,resultados] = await chamar('/resultados/modalidades');
  const futsal = resultados.modalidades.find(mod => mod.slug === 'futsal');
  assert.equal(futsal.formatos.find(op => op.chave === 'Feminino').posicoes[1].nome,'Olympus');
  assert(futsal.formatos.find(op => op.chave === 'Masculino').posicoes.every(p => p === null));
  assert.equal(futsal.formatos.find(op => op.chave === 'Feminino').posicoes[1].pontos,undefined);
  assert.deepEqual(resultados.modalidades.find(mod => mod.slug === 'free-fire').formatos.map(op => op.nome),['Mapa aberto','4×4','X1']);

  const ajustar = (pontos, motivo, operacao) => chamar('/admin/pontos','PUT',{salaId:Olympus._id,pontos,motivo,operacao},true);
  assert.equal((await ajustar(-50,'   '))[0],400);
  assert.equal((await ajustar(50))[0],400);
  assert.equal((await ajustar(-50,'Desconto de homologação','desconto-sintetico'))[0],200);
  assert.equal((await ajustar(-50,'Desconto de homologação','desconto-sintetico'))[0],200);
  const detalhado = await extrato();
  assert.deepEqual([detalhado.adicionados,detalhado.descontados,detalhado.sala.pontos],[1100,50,1050]);
  assert(detalhado.movimentos.some(item => item.motivo === 'Desconto de homologação'));

  assert.equal((await chamar('/admin/config','PUT',{rankingVisivel:false},true))[0],200);
  assert.equal((await chamar('/ranking/salas'))[0],404);
  assert.equal((await chamar(caminho))[0],404);
  assert.equal((await chamar('/resultados/modalidades'))[0],200);
  assert.equal((await chamar('/admin/pontuacao','GET',undefined,true))[0],200);
  assert.equal((await chamar('/admin/config','PUT',{rankingVisivel:true},true))[0],200);
  assert.equal((await extrato()).sala.pontos,1050);
  assert.equal((await chamar('/admin/config', 'PUT', { manutencao: true }))[0], 401);
  assert.equal((await chamar('/admin/config', 'PUT', { manutencao: 'sim' }, true))[0], 400);
  assert.equal((await chamar('/config'))[1].manutencao, false);
  assert.equal((await chamar('/admin/config', 'PUT', { manutencao: true }, true))[0], 200);
  try {
    assert.equal((await chamar('/config'))[1].manutencao, true);
    assert.equal((await chamar('/auth/login-gestao', 'POST', { nome, senha }))[0], 200);
    assert.equal((await chamar('/auth/login-monitor', 'POST', {}))[0], 503);
    assert.equal((await chamar('/inscricoes', 'POST', {}))[0], 503);
    assert.equal((await chamar('/modalidades'))[0], 503);
    assert.equal((await chamar('/modalidades', 'GET', undefined, true))[0], 200);
    assert.equal((await chamar('/admin/pontuacao', 'GET', undefined, true))[0], 200);
  } finally { assert.equal((await chamar('/admin/config', 'PUT', { manutencao: false }, true))[0], 200); }
  assert.equal((await chamar('/config'))[1].manutencao, false);
  assert.equal((await chamar('/modalidades'))[0], 200);

  // Reproduz o pódio e o crédito que já existiam antes da separação.
  await Podio.create({ _id: '103:Individual', modalidadeId: 103, formato: 'Individual',
    posicoes: [Olympus._id, null, Olympus._id], versao: 4 });
  await Sala.updateOne({ _id: Olympus._id }, { $inc: { pontos: 600 }, $push: { movimentosPontuacao: { $each: [
    { podio: '103:Individual', colocacao: 1, pontos: 500, motivo: 'Futmesa · Individual' },
    { podio: '103:Individual', colocacao: 3, pontos: 100, motivo: 'Futmesa · Individual' }
  ] } } });
  const formatosFutmesa = dados => dados.modalidades.find(mod => mod.slug === 'futmesa').formatos;
  const [, gestao] = await chamar('/admin/pontuacao', 'GET', undefined, true);
  const formatos = formatosFutmesa(gestao);
  assert.deepEqual(formatos.map(item => item.nome), [
    'Individual · Masculino', 'Individual · Feminino', 'Dupla · Masculino', 'Dupla · Feminino'
  ]);
  assert.deepEqual(formatos[0].posicoes.map(sala => sala?._id || null), [Olympus._id, null, Olympus._id]);
  assert.equal(formatos[0].versao, 4);
  assert.deepEqual(formatos[1].posicoes, [null, null, null]);
  assert.equal((await extrato()).sala.pontos, 1650);

  const salvarFutmesa = (formato, posicoes, versao) => chamar('/admin/pontuacao/podios/103', 'PUT', {
    formato, posicoes, versao
  }, true);
  assert.equal((await salvarFutmesa(formatos[1].chave, [Olympus._id, null, null], 0))[0], 200);
  assert.equal((await extrato()).sala.pontos, 2150);
  assert.equal((await salvarFutmesa(formatos[0].chave, [null, Olympus._id, null], 4))[0], 200);
  const corrigido = await extrato();
  assert.equal(corrigido.sala.pontos, 1850);
  assert.deepEqual(corrigido.movimentos.filter(item => item.motivo.startsWith('Futmesa')).map(item => [item.motivo, item.pontos]).sort(), [
    ['Futmesa · Individual · Feminino', 500], ['Futmesa · Individual · Masculino', 300]
  ]);
  const [, publicos] = await chamar('/resultados/modalidades');
  assert.deepEqual(formatosFutmesa(publicos).slice(0, 2).map(item => item.posicoes.map(sala => sala?.nome || null)), [
    [null, 'Olympus', null], ['Olympus', null, null]
  ]);
  assert.equal((await salvarFutmesa(formatos[1].chave, [null, null, null], 1))[0], 200);
  assert.equal((await salvarFutmesa(formatos[0].chave, [null, null, null], 5))[0], 200);
  assert.equal((await extrato()).sala.pontos, 1050);
  const formatoDe = (dados, slug) => dados.modalidades.find(mod => mod.slug === slug).formatos;
  const posicoesDe = formato => formato.posicoes.map(sala => sala?._id || null);
  const salvarPodio = (id, formato, posicoes, versao) => chamar('/admin/pontuacao/podios/' + id, 'PUT', {
    formato, posicoes, versao
  }, true);

  // Pódio de Kata lançado na antiga categoria Karatê.
  await Podio.create({ _id: '115:Karatê', modalidadeId: 115, formato: 'Karatê',
    posicoes: vencedor, versao: 2 });
  await Sala.updateOne({ _id: Olympus._id }, { $inc: { pontos: 500 }, $push: { movimentosPontuacao: {
    podio: '115:Karatê', colocacao: 1, pontos: 500, motivo: 'Kata · Karatê'
  } } });
  const [, antes] = await chamar('/resultados/modalidades');
  const kata = formatoDe(antes, 'kata');
  assert.equal(kata.length, 1);
  assert.equal(kata[0].geral, true);
  assert.equal(kata[0].versao, 2);
  assert.deepEqual(posicoesDe(kata[0]), vencedor);
  assert.equal((await extrato()).sala.pontos, 1550);
  assert.equal((await salvarPodio(115, 'Judô', vencedor, 0))[0], 400);
  assert.equal((await salvarPodio(115, kata[0].chave, [null, Olympus._id, null], 2))[0], 200);
  const depoisKata = await extrato();
  assert.equal(depoisKata.sala.pontos, 1350);
  assert.deepEqual(depoisKata.movimentos.filter(item => item.motivo.startsWith('Kata')).map(item => [item.motivo, item.pontos]), [
    ['Kata', 300]
  ]);

  const cubo = formatoDe(antes, 'cubo-magico');
  assert.deepEqual(cubo.map(item => item.nome), ['Iniciante', 'Intermediário']);
  assert(cubo.every(item => item.posicoes.every(posicao => posicao === null)));
  assert.equal((await salvarPodio(120, cubo[0].chave, vencedor, 0))[0], 200);
  assert.equal((await salvarPodio(120, cubo[1].chave, [null, null, Olympus._id], 0))[0], 200);
  const [, depois] = await chamar('/resultados/modalidades');
  assert.deepEqual(formatoDe(depois, 'cubo-magico').map(posicoesDe), [vencedor, [null, null, Olympus._id]]);
  const depoisCubo = await extrato();
  assert.equal(depoisCubo.sala.pontos, 1950);
  assert.deepEqual(depoisCubo.movimentos.filter(item => item.motivo.startsWith('Cubo mágico')).map(item => [item.motivo, item.pontos]).sort(), [
    ['Cubo mágico · Iniciante', 500], ['Cubo mágico · Intermediário', 100]
  ]);
  console.log('Bônus iniciais, pódios por formato, correções, versão concorrente, motivos e ocultação conferidos.');
}

testar().catch(erro => { console.error(erro); process.exitCode = 1; }).finally(() => mongoose.disconnect());
