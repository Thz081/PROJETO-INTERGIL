const test = require('node:test');
const assert = require('node:assert/strict');
const { diaLocal, diasRecentes, janelaOnlineMs, resumirAcessos } = require('../src/edicao/acessos');

test('o dia de visita vira à meia-noite em Pernambuco', () => {
  assert.equal(diaLocal(Date.parse('2026-12-03T02:59:59Z')), '2026-12-02');
  assert.equal(diaLocal(Date.parse('2026-12-03T03:00:00Z')), '2026-12-03');
  assert.deepEqual(diasRecentes(Date.parse('2026-12-03T03:00:00Z'), 3), ['2026-12-01', '2026-12-02', '2026-12-03']);
  assert.equal(janelaOnlineMs, 120_000);
});

test('dias vazios aparecem no gráfico e usuários repetidos entre dias contam uma vez no período', () => {
  const dias = ['2026-12-01', '2026-12-02', '2026-12-03'];
  assert.deepEqual(resumirAcessos(dias, [
    { _id: '2026-12-01', visitantes: 5 }, { _id: '2026-12-03', visitantes: 4 }
  ], 7, 2), {
    online: 2, unicos: 7, hoje: 4, media: 3,
    serie: [{ dia: dias[0], visitantes: 5 }, { dia: dias[1], visitantes: 0 }, { dia: dias[2], visitantes: 4 }]
  });
});
