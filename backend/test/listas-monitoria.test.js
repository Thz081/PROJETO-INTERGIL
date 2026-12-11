const test = require('node:test');
const assert = require('node:assert/strict');
const { fim } = require('../src/edicao/regras');
const { listasLiberadas, formatosAutorizados, linhasDeInscritos } = require('../src/edicao/listas-monitoria');

test('o download libera às 7h30 de Pernambuco, depois do fim das inscrições', () => {
  assert.equal(Date.parse(fim), Date.parse('2026-12-03T03:00:00Z'));
  assert.equal(listasLiberadas(Date.parse(fim)), false);
  assert.equal(listasLiberadas(Date.parse('2026-12-03T10:29:59.999Z')), false);
  assert.equal(listasLiberadas(Date.parse('2026-12-03T10:30:00.000Z')), true);
});

test('a lista contém somente as escolhas permitidas e mantém os códigos originais', () => {
  const modalidade = { _id: 107, submodalidades: [{ nome: '5×5' }, { nome: '3×3' }] };
  const formatos = formatosAutorizados(modalidade, ['3×3']);
  assert.deepEqual(formatos, [{ codigo: '107-1', nome: '3×3' }]);
  assert.deepEqual(formatosAutorizados({ _id: 110 }), [{ codigo: '110', nome: 'Geral' }]);
  assert.deepEqual(linhasDeInscritos([
    { aluno: { nome: 'Caio', turma: '2° A DS' }, modalidades: ['107-0'] },
    { aluno: { nome: 'José', turma: '1° A ADM' }, turmaOrigem: '1° A DS', modalidades: ['107-0', '107-1', '107-1'] },
    { aluno: null, modalidades: ['107-1'] }
  ], formatos), [{ aluno: 'José', turma: '1° A DS', formato: '3×3' }]);
});
