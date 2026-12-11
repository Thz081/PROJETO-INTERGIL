const test = require('node:test');
const assert = require('node:assert/strict');
const { chaves, valoresAtuais, validarValores, validarQuantidades, descontoDe, resumir } = require('../src/edicao/punicoes');

test('os quatro níveis de punição começam valendo zero', () => {
  assert.deepEqual(chaves, ['leve', 'moderada', 'grave', 'gravissima']);
  assert.deepEqual(valoresAtuais({}), { leve: 0, moderada: 0, grave: 0, gravissima: 0 });
  assert.deepEqual(valoresAtuais({ valoresPunicao: { leve: 30, grave: -5 } }), { leve: 30, moderada: 0, grave: 0, gravissima: 0 });
});

test('a configuração de valores aceita mudanças parciais e recusa valores inválidos', () => {
  const atuais = { leve: 10, moderada: 20, grave: 30, gravissima: 40 };
  assert.deepEqual(validarValores({ grave: 75 }, atuais), { ...atuais, grave: 75 });
  assert.equal(validarValores({ grave: -1 }, atuais), null);
  assert.equal(validarValores({ grave: 1.5 }, atuais), null);
  assert.equal(validarValores({ grave: '30' }, atuais), null);
  assert.equal(validarValores({ media: 10 }, atuais), null);
  assert.equal(validarValores([], atuais), null);
});

test('as quantidades viram uma lista por nível e ignoram os zerados', () => {
  assert.deepEqual(validarQuantidades({ leve: 2, grave: 1, moderada: 0 }), [{ nivel: 'leve', quantidade: 2 }, { nivel: 'grave', quantidade: 1 }]);
  assert.equal(validarQuantidades({ leve: 0 }), null);
  assert.equal(validarQuantidades({ leve: -1 }), null);
  assert.equal(validarQuantidades({ pesada: 1 }), null);
  assert.equal(validarQuantidades({ leve: 101 }), null);
  assert.equal(resumir([{ nivel: 'leve', quantidade: 2 }, { nivel: 'gravissima', quantidade: 1 }]), '2 leve, 1 gravíssima');
});

test('punição pelo nível segue o valor atual e a fixa mantém o valor lançado', () => {
  const valores = { leve: 50, moderada: 0, grave: 10, gravissima: 0 };
  assert.equal(descontoDe({ nivel: 'leve', quantidade: 2, modo: 'nivel' }, valores), 100);
  assert.equal(descontoDe({ nivel: 'grave', quantidade: 1, modo: 'fixo', valorUnitario: 200 }, valores), 200);
});
