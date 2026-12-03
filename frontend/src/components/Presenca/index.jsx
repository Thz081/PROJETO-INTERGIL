import { useEffect } from 'react';
import { apiURL } from '../../api';

const chaveLocal = 'intergil_visitante_2026';
let memoria;

function identificador() {
  if (!memoria) {
    memoria = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
    try {
      const salvo = localStorage.getItem(chaveLocal);
      if (/^[a-f0-9]{32}$/.test(salvo || '')) memoria = salvo;
      else localStorage.setItem(chaveLocal, memoria);
    } catch {
      // O identificador continua estável durante a aba quando o armazenamento está indisponível.
    }
  }
  return memoria;
}

export default function Presenca() {
  useEffect(() => {
    if (!globalThis.crypto?.getRandomValues) return;
    const visitante = identificador();
    let ultimoEnvio = 0;
    function sinalizar() {
      const agora = Date.now();
      if (document.visibilityState !== 'visible' || agora - ultimoEnvio < 20_000) return;
      ultimoEnvio = agora;
      fetch(apiURL + '/acessos/presenca', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitante }), keepalive: true
      }).catch(() => {});
    }

    sinalizar();
    const intervalo = setInterval(sinalizar, 45_000);
    document.addEventListener('visibilitychange', sinalizar);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', sinalizar);
    };
  }, []);

  return null;
}
