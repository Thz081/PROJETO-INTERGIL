const dataLocal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Fortaleza' });
const umDia = 86_400_000;
const janelaOnlineMs = 120_000;
const inicioHistoricoInscricoes = new Date('2026-11-29T00:00:00-03:00');
const fimHistoricoInscricoes = new Date('2026-12-03T00:00:00-03:00');

const diaLocal = agora => dataLocal.format(agora);
const diasRecentes = (agora, dias) => Array.from({ length: dias }, (_, i) =>
  diaLocal(agora - (dias - 1 - i) * umDia));

function resumirAcessos(dias, contagens, unicos, online, contagensMensais, inicioColeta = dias[0]) {
  const diasComHistorico = dias.filter(dia => dia >= inicioColeta);
  const registrados = new Map(contagens.map(item => [item._id, item.visitantes]));
  const visitas = contagens.reduce((soma, item) => soma + item.visitantes, 0);
  const mensal = Boolean(contagensMensais);
  const periodos = mensal ? [...new Set(diasComHistorico.map(dia => dia.slice(0, 7)))] : diasComHistorico;
  const contagemGrafico = mensal ? new Map(contagensMensais.map(item => [item._id, item.visitantes])) : registrados;
  return {
    online, unicos, visitas, hoje: registrados.get(dias.at(-1)) || 0,
    media: diasComHistorico.length ? visitas / diasComHistorico.length : 0,
    agrupamento: mensal ? 'mes' : 'dia',
    serie: periodos.map(periodo => ({ periodo, visitantes: contagemGrafico.get(periodo) || 0 }))
  };
}

function resumirHistoricoInscricoes(contagens) {
  const quantidade = (fimHistoricoInscricoes - inicioHistoricoInscricoes) / umDia;
  const dias = diasRecentes(fimHistoricoInscricoes.getTime() - 1, quantidade);
  const porDia = new Map(contagens.map(({ _id, total }) => [_id, total]));
  const serie = dias.map(periodo => ({ periodo, total: porDia.get(periodo) || 0 }));
  return { total: serie.reduce((soma, dia) => soma + dia.total, 0), serie };
}

module.exports = {
  diaLocal, diasRecentes, janelaOnlineMs, resumirAcessos,
  inicioHistoricoInscricoes, fimHistoricoInscricoes, resumirHistoricoInscricoes
};
