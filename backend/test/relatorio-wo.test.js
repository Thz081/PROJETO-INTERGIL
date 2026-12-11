const test = require('node:test');
const assert = require('node:assert/strict');
const { gerarRelatorioWo } = require('../src/edicao/relatorio-wo');
const { fim, ficha } = require('../src/edicao/regras');
const { modalidades, salas } = require('../src/edicao/catalogo');

test('todas as turmas voltam ao prazo geral', () => {
  for (const sala of salas) assert.equal(ficha([], { turma: sala.turma }).fim, fim);
});

test('o relatório inclui as 12 turmas e usa titulares por turma e formato', () => {
  const atleta = (modalidades, turmaOrigem = '1BDS') => ({ aluno: { turma: turmaOrigem }, modalidades, turmaOrigem });
  const dados = [
    ...Array.from({ length: 5 }, () => atleta(['101-0'])),
    ...Array.from({ length: 4 }, () => atleta(['101-1'])),
    ...Array.from({ length: 3 }, () => atleta(['107-1'])),
    atleta(['107-2', '107-2']),
    atleta(['101-1'], '3ADS'),
    { aluno: null, modalidades: ['101-1'], turmaOrigem: '1BDS' }
  ];
  const relatorio = gerarRelatorioWo(salas, modalidades, dados);
  assert.equal(relatorio.length, 12);
  const monarcas = relatorio.find(sala => sala.chave === '3ADS');
  assert.equal(monarcas.nome, 'Monarcas');
  assert.equal(monarcas.pendencias.find(p => p.modalidade === 'Futsal' && p.genero === 'F').inscritos, 1);
  const { pendencias } = relatorio.find(sala => sala.chave === '1BDS');
  assert.ok(!pendencias.some(p => p.modalidade === 'Futsal' && p.genero === 'M'));
  assert.deepEqual(pendencias.find(p => p.modalidade === 'Futsal'), {
    modalidade: 'Futsal', formato: 'Feminino', genero: 'F', inscritos: 4,
    minimo: 5, faltam: 1, situacao: 'Equipe incompleta'
  });
  const basquete = pendencias.filter(p => p.modalidade === 'Basquete');
  assert.ok(!basquete.some(p => p.formato === '3×3 · Masculino'));
  assert.equal(basquete.find(p => p.formato === '3×3 · Feminino').faltam, 2);
  assert.equal(basquete.find(p => p.formato === '5×5 masculino').minimo, 5);
  assert.equal(basquete.find(p => p.formato === '5×5 masculino').situacao, 'Sem inscritos');
  assert.ok(pendencias.every(p => p.minimo !== null), 'todo formato do catálogo oficial tem um mínimo definido');
});

test('RPG de mesa precisa de cinco e PVP precisa de dois; Card Game e Cosplay são individuais', () => {
  const rpg = modalidades.find(item => item.slug === 'rpg');
  const sala = salas.find(item => item.turma === '3° A DS');
  const codigo = nome => rpg._id + '-' + rpg.submodalidades.findIndex(item => item.nome === nome);
  const inscricao = (...nomes) => ({ aluno: { turma: sala.turma }, modalidades: nomes.map(codigo) });
  const registros = [
    inscricao('RPG de mesa', 'PVP', 'Card Game', 'Cosplay'),
    ...Array.from({ length: 3 }, () => inscricao('RPG de mesa'))
  ];
  const pendencias = gerarRelatorioWo([sala], [rpg], registros)[0].pendencias;
  assert.deepEqual(pendencias.map(p => [p.formato, p.minimo, p.faltam]).sort(),
    [['PVP', 2, 1], ['RPG de mesa', 5, 1]]);
  registros.push(inscricao('RPG de mesa', 'PVP'));
  assert.deepEqual(gerarRelatorioWo([sala], [rpg], registros)[0].pendencias, []);
});

test('três atletas em uma modalidade de duplas formam um par e deixam um inscrito sem par', () => {
  const sala = salas[0];
  const modalidade = modalidades.find(m => m.slug === 'volei-quase-de-praia');
  const inscricoes = Array.from({ length: 4 }, (_, i) => ({
    aluno: { turma: sala.turma },
    modalidades: i < 3 ? ['106-0'] : []
  }));
  const pendencias = () => gerarRelatorioWo([sala], [modalidade], inscricoes)[0].pendencias;
  assert.deepEqual(pendencias().find(item => item.genero === 'M'), {
    modalidade: modalidade.nome, formato: 'Masculino', genero: 'M',
    inscritos: 3, minimo: 2, faltam: 1, situacao: 'Equipe incompleta',
    duplasCompletas: 1, inscritosSemPar: 1
  });
  assert.equal(pendencias().find(item => item.genero === 'F').situacao, 'Sem inscritos');
  inscricoes[3].modalidades = ['106-0'];
  assert.equal(pendencias().some(item => item.genero === 'M'), false);
});
