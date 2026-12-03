const formato = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric', month: 'long', timeZone: 'America/Recife'
});

export const ultimoDiaInscricoes = fim => formato.format(Date.parse(fim) - 1);

export function prazoDeInscricao(config, turma) {
  const chave = String(turma || '').toUpperCase().replace(/[^1-3ABDSM]/g, '');
  return config.prazoExtraInscricoes?.turma === chave ? config.prazoExtraInscricoes.fim : config.fimInscricoes;
}

export const diaHoraInscricoes = fim => new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'America/Recife'
}).format(Date.parse(fim));
