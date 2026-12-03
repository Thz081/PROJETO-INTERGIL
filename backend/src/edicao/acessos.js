const dataLocal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Fortaleza' });
const umDia = 86_400_000;
const janelaOnlineMs = 120_000;

const diaLocal = agora => dataLocal.format(agora);
const diasRecentes = (agora, dias) => Array.from({ length: dias }, (_, i) =>
  diaLocal(agora - (dias - 1 - i) * umDia));

function resumirAcessos(dias, contagens, unicos, online) {
  const registrados = new Map(contagens.map(item => [item._id, item.visitantes]));
  const serie = dias.map(dia => ({ dia, visitantes: registrados.get(dia) || 0 }));
  return {
    online, unicos, hoje: serie.at(-1).visitantes,
    media: serie.reduce((soma, item) => soma + item.visitantes, 0) / serie.length,
    serie
  };
}

module.exports = { diaLocal, diasRecentes, janelaOnlineMs, resumirAcessos };
