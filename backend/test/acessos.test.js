const test = require('node:test');
const assert = require('node:assert/strict');
const { diaLocal, diasRecentes, janelaOnlineMs, resumirAcessos,
  inicioHistoricoInscricoes, fimHistoricoInscricoes, resumirHistoricoInscricoes,
  quantidadeDeDiasDoEvento, resumirAtividade } = require('../src/edicao/acessos');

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
    online: 2, unicos: 7, visitas: 9, hoje: 4, media: 3, agrupamento: 'dia',
    serie: [{ periodo: dias[0], visitantes: 5 }, { periodo: dias[1], visitantes: 0 }, { periodo: dias[2], visitantes: 4 }]
  });
});


test('a visão anual agrupa por mês e calcula a média com os dias do período', () => {
  const dias = diasRecentes(Date.parse('2026-12-03T12:00:00Z'), 365);
  const resultado = resumirAcessos(dias,
    [{ _id: '2026-12-02', visitantes: 5 }, { _id: '2026-12-03', visitantes: 4 }],
    7, 2, [{ _id: '2026-12', visitantes: 7 }]);
  assert.equal(resultado.agrupamento, 'mes');
  assert.deepEqual(resultado.serie.at(-1), { periodo: '2026-12', visitantes: 7 });
  assert.equal(resultado.visitas, 9);
  assert.equal(resultado.media, 9 / 365);
  assert.equal(resultado.hoje, 4);
});


test('dias anteriores à coleta não entram no gráfico nem na média', () => {
  const dias = ['2026-12-01', '2026-12-02', '2026-12-03'];
  const resultado = resumirAcessos(dias, [{ _id: dias[2], visitantes: 4 }], 4, 0, undefined, dias[2]);
  assert.equal(resultado.media, 4);
  assert.deepEqual(resultado.serie, [{ periodo: dias[2], visitantes: 4 }]);
});

test('o histórico de inscrições cobre os quatro dias locais e mantém dias sem registros', () => {
  assert.equal(inicioHistoricoInscricoes.toISOString(), '2026-11-29T03:00:00.000Z');
  assert.equal(fimHistoricoInscricoes.toISOString(), '2026-12-03T03:00:00.000Z');
  assert.deepEqual(resumirHistoricoInscricoes([
    { _id: '2026-12-02', total: 3 },
    { _id: '2026-11-29', total: 2 }
  ]), {
    total: 5,
    serie: [
      { periodo: '2026-11-29', total: 2 },
      { periodo: '2026-11-30', total: 0 },
      { periodo: '2026-12-01', total: 0 },
      { periodo: '2026-12-02', total: 3 }
    ]
  });
});

test('o período desde 29/11 cresce na virada do dia em Pernambuco', () => {
  assert.equal(quantidadeDeDiasDoEvento(Date.parse('2026-12-05T02:59:59Z')), 6);
  assert.equal(quantidadeDeDiasDoEvento(Date.parse('2026-12-05T03:00:00Z')), 7);
});

test('a atividade intercala as fontes, mantém a média e agrupa o total por mês', () => {
  const dias = diasRecentes(Date.parse('2026-12-04T12:00:00Z'), 6);
  const historico = resumirHistoricoInscricoes(dias.slice(0, 4).map((_id, i) => ({ _id, total: 10 + i })));
  const medidos = [{ _id: '2026-12-03', visitantes: 21 }, { _id: '2026-12-04', visitantes: 16 }];
  const atividade = resumirAtividade(dias, medidos, historico, '2026-12-03', false);

  assert.deepEqual(atividade.serie.map(dia => dia.inscricoes + dia.acessos), [10, 11, 12, 13, 21, 16]);
  assert.equal(atividade.total, 83);
  assert.equal(atividade.media, 83 / 6);
  assert.equal(atividade.acessos, 37);
  assert.equal(atividade.inscricoes, 46);

  assert.deepEqual(resumirAtividade(dias, medidos, historico, '2026-12-03', true).serie, [
    { periodo: '2026-11', acessos: 0, inscricoes: 21 },
    { periodo: '2026-12', acessos: 37, inscricoes: 25 }
  ]);
  assert.equal(resumirAtividade(dias.slice(-1), medidos, historico, '2026-12-03', false).total, 16);
  assert.equal(resumirAtividade(dias, medidos, historico, '2026-12-02', false).inscricoes, 33);
});
