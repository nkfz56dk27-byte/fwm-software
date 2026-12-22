import { useEffect, useState } from 'react'
import storico from './rookieStorico.json'

const MAX_GP_PRECEDENTI = 5
const PUNTI = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]
const pausa = (ms) => new Promise(r => setTimeout(r, ms))

async function caricaStagione(anno, fetchFromJolpica, attivo) {
  const gare = {}
  let offset = 0
  let totale = 1
  while (offset < totale) {
    let data = null
    for (let tentativo = 0; tentativo < 3; tentativo++) {
      if (!attivo()) return null
      await pausa(tentativo * 5000)
      data = await fetchFromJolpica(`/${anno}/results.json?limit=100&offset=${offset}`)
      if (data?.MRData?.RaceTable?.Races?.length) break
    }
    const pagina = data?.MRData?.RaceTable?.Races || []
    if (!pagina.length) throw new Error(`Dati ${anno} non disponibili`)
    totale = Number(data.MRData.total)
    offset += 100
    pagina.forEach(g => {
      gare[g.round] = gare[g.round] || []
      g.Results.forEach(r => gare[g.round].push([
        r.Driver.driverId,
        `${r.Driver.givenName} ${r.Driver.familyName}`,
        r.Constructor.constructorId,
        /^\d+$/.test(r.positionText) ? Number(r.positionText) : null,
        Number(r.grid) || null
      ]))
    })
  }

  return Object.values(gare)
}

// Rookie di una stagione. `precedenti` = GP disputati da ogni pilota prima di quell'anno
function calcolaRookie(anno, gare, precedenti) {
  const rookie = {}
  gare.forEach(gara => {
    const visti = new Set() // nelle vetture condivise conta il primo (miglior) risultato
    gara.forEach(([id, nome, team, pos, griglia]) => {
      if (visti.has(id) || (precedenti[id] || 0) > MAX_GP_PRECEDENTI) return
      visti.add(id)
      const r = rookie[id] = rookie[id] || {
        id, nome, anno, gp: 0, punti: 0, podi: 0, migliore: null, griglia: null, vs: {}
      }
      r.gp++
      if (griglia) r.griglia = Math.min(r.griglia ?? 99, griglia)
      if (pos) {
        r.punti += PUNTI[pos - 1] || 0
        if (pos <= 3) r.podi++
        r.migliore = Math.min(r.migliore ?? 99, pos)
      }
      // Confronto con ogni compagno: conta solo se entrambi classificati
      gara.filter(c => c[2] === team && c[0] !== id).forEach(c => {
        const v = r.vs[c[1]] = r.vs[c[1]] || [0, 0]
        if (pos && c[3] && pos !== c[3]) v[pos < c[3] ? 0 : 1]++
      })
    })
  })
  return Object.values(rookie).map(r => ({
    ...r,
    gareStagione: gare.length,
    rendimento: (r.punti / (25 * gare.length)) * 100
  }))
}

export default function RookieStats({ anno, annoCorrente, fetchFromJolpica, panelStyle, titleStyle, isMobile }) {
  const [nuove, setNuove] = useState({})
  const [errore, setErrore] = useState(null)
  const [tentativo, setTentativo] = useState(0)
  const [dalScelto, setDal] = useState(null)
  const [alScelto, setAl] = useState(null)
  const [ordinaPer, setOrdine] = useState('rendimento')
  const [dalTopScelto, setDalTop] = useState(null)

  // Si scaricano solo le stagioni successive allo storico salvato (di norma quella in corso)
  useEffect(() => {
    if (!annoCorrente) return
    let vivo = true
    const carica = async () => {
      setErrore(null)
      try {
        for (let a = storico.ultimoAnno + 1; a <= annoCorrente; a++) {
          const gare = await caricaStagione(a, fetchFromJolpica, () => vivo)
          if (!vivo) return
          setNuove(prev => ({ ...prev, [a]: gare }))
        }
      } catch (e) {
        if (vivo) setErrore(e.message)
      }
    }
    carica()
    return () => { vivo = false }
  }, [annoCorrente, tentativo])

  // Classifica ufficiale da Jolpica: quella locale usa altri identificativi
  const [ufficiali, setUfficiali] = useState({})
  useEffect(() => {
    let vivo = true
    fetchFromJolpica(`/${anno}/driverStandings.json`).then(d => {
      if (vivo) setUfficiali({ anno, lista: d?.MRData?.StandingsTable?.StandingsLists?.[0]?.DriverStandings || [] })
    }).catch(() => {})
    return () => { vivo = false }
  }, [anno])
  const classifica = ufficiali.anno === anno ? ufficiali.lista : []

  const precedenti = { ...storico.gp }
  const tutti = [...storico.rookie]
  for (let a = storico.ultimoAnno + 1; nuove[a]; a++) {
    tutti.push(...calcolaRookie(a, nuove[a], precedenti))
    nuove[a].forEach(gara => new Set(gara.map(r => r[0])).forEach(id => {
      precedenti[id] = (precedenti[id] || 0) + 1
    }))
  }

  const annuali = tutti.filter(r => r.anno === anno).sort((a, b) => b.punti - a.punti || (a.migliore ?? 99) - (b.migliore ?? 99))
  const primo = Math.min(...storico.rookie.map(r => r.anno))
  const minimo = primo === 1950 ? 1951 : 2000 // prima di questo i veterani non sono riconoscibili
  const al = alScelto ?? anno
  const dal = Math.min(dalScelto ?? Math.max(minimo, al - 4), al)
  const dalTop = dalTopScelto ?? minimo
  const anni = [...new Set(tutti.map(r => r.anno))].filter(a => a >= minimo).sort((a, b) => b - a)
  const ordini = {
    rendimento: ['Rendimento', (a, b) => b.rendimento - a.rendimento],
    podi: ['Podi', (a, b) => b.podi - a.podi],
    gara: ['Miglior gara', (a, b) => (a.migliore ?? 99) - (b.migliore ?? 99)],
    griglia: ['Miglior griglia', (a, b) => (a.griglia ?? 99) - (b.griglia ?? 99)],
    gp: ['GP disputati', (a, b) => b.gp - a.gp],
    anno: ['Anno', (a, b) => b.anno - a.anno]
  }
  const periodo = tutti.filter(r => r.anno >= dal && r.anno <= al)
    .sort((a, b) => ordini[ordinaPer][1](a, b) || b.rendimento - a.rendimento)
  const menuAnni = (valore, cambia) => (
    <select value={valore} onChange={e => cambia(Number(e.target.value))} style={{ margin: '0 10px 0 4px' }}>
      {anni.map(a => <option key={a} value={a}>{a}</option>)}
    </select>
  )

  const top5 = tutti.filter(r => r.anno >= dalTop && r.gp * 2 >= r.gareStagione)
    .sort((a, b) => b.rendimento - a.rendimento || b.podi - a.podi)
    .slice(0, 5)

  const tabella = (righe, conAnno) => (
    <div style={{ maxHeight: '360px', overflow: 'auto', marginBottom: '16px' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: isMobile ? '12px' : '13px', whiteSpace: 'nowrap' }}>
        <thead>
          <tr style={{ color: '#9EC5FF', textAlign: 'left' }}>
            {['#', 'Pilota', conAnno ? 'Anno' : 'Classifica', conAnno ? 'Rendimento' : 'Punti', 'GP', 'Podi', 'Miglior gara', 'Miglior griglia', 'Vs compagno'].map(t => <th key={t} style={{ padding: '6px' }}>{t}</th>)}
          </tr>
        </thead>
        <tbody>
          {righe.map((r, i) => {
            const ufficiale = classifica?.find(s => s.Driver?.driverId === r.id)
            return (
              <tr key={`${r.id}-${r.anno}`} style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                {[
                  i + 1,
                  r.nome,
                  conAnno ? r.anno : ((ufficiale?.position ?? r.posizione) ? `P${ufficiale?.position ?? r.posizione}` : '-'),
                  conAnno ? `${r.rendimento.toFixed(1)}%` : (ufficiale?.points ?? r.puntiUfficiali ?? '-'),
                  r.gp,
                  r.podi,
                  r.migliore ? `P${r.migliore}` : '-',
                  r.griglia ? `P${r.griglia}` : '-',
                  Object.entries(r.vs || {}).map(([n, [a, d]]) => `${n} ${a}-${d}`).join(', ') || '-'
                ].map((v, j) => <td key={j} style={{ padding: '6px', ...(j === 8 && { whiteSpace: 'normal', minWidth: '220px' }) }}>{v}</td>)}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )

  const caricata = anno <= storico.ultimoAnno || nuove[anno]

  return (
    <div style={{ ...panelStyle, maxWidth: '1200px', width: '100%', boxSizing: 'border-box', marginBottom: '20px' }}>
      <h3 style={titleStyle}>Rookie</h3>
      {errore && <p>{errore}. <button onClick={() => setTentativo(t => t + 1)}>Riprova</button></p>}

      <h4>Stagione {anno}</h4>
      {!caricata ? <p>Carico la stagione…</p> : annuali.length ? tabella(annuali, false) : <p>Nessun rookie in questa stagione.</p>}

      <h4>Rookie dal {dal} al {al}</h4>
      <div style={{ marginBottom: '10px' }}>
        Dal {menuAnni(dal, setDal)}
        al {menuAnni(al, setAl)}
        Ordina per
        <select value={ordinaPer} onChange={e => setOrdine(e.target.value)} style={{ margin: '0 10px 0 4px' }}>
          {Object.entries(ordini).map(([k, [nome]]) => <option key={k} value={k}>{nome}</option>)}
        </select>
        {[5, 10].map(n => <button key={n} onClick={() => setDal(Math.max(minimo, al - n + 1))} style={{ marginRight: '6px' }}>Ultime {n}</button>)}
      </div>
      {tabella(periodo, true)}

      <h4>Top 5 dal {menuAnni(dalTop, setDalTop)}</h4>
      {tabella(top5, true)}
      <p style={{ fontSize: '12px', opacity: 0.7 }}>
        Rendimento: punti gara con il sistema attuale, in percentuale sul massimo della stagione. Top 5: con almeno metà dei GP disputati.
      </p>
    </div>
  )
}
