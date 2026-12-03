const test = require('node:test');
const assert = require('node:assert/strict');
const { gerarRelatorioWo } = require('../src/edicao/relatorio-wo');
const { fimDaTurma, ficha } = require('../src/edicao/regras');
const { modalidades, salas } = require('../src/edicao/catalogo');

test('a exceção termina às 2h somente para o 3º A DS', () => {
  assert.equal(fimDaTurma('3º A DS'), '2026-12-03T02:00:00-03:00');
  assert.equal(ficha([], { turma: '3° A DS' }).fim, fimDaTurma('3ADS'));
  for (const sala of salas.filter(s => s.turma !== '3° A DS')) {
    assert.equal(fimDaTurma(sala.turma), '2026-12-03T00:00:00-03:00');
  }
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
