import React, { useState, useEffect, useMemo, useRef } from 'react'
import { supabase } from './supabaseClient'

// ---------------------------------------------------------------------------
// DISPONIBILITÀ GENERALE
//
// Tre viste:
//   1. settimana → calendario settimanale con il riepilogo di tutti gli utenti
//   2. giorno    → cliccando un giorno: disponibilità ora per ora di tutti gli utenti
//   3. modifica  → la propria settimana tipo (vale per tutte le settimane)
//
// Stati di ogni ora:  V = verde (disponibile)
//                     B = bianco (incerto, valore di default)
//                     R = rosso (non disponibile)
//
// Dati:
//   tabella `disponibilita_generale`: una riga per utente
//     username (pk) · griglia jsonb (7 stringhe da 24 caratteri, Lun..Dom) · updated_at
//   tabella `utenti`: si leggono solo username, nome_completo, ruolo
// ---------------------------------------------------------------------------

const GIORNI = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
const GIORNI_ESTESI = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']

const FASCE = [
  { nome: 'Notte', breve: 'Notte', da: 0, a: 6 },
  { nome: 'Mattina', breve: 'Matt.', da: 6, a: 12 },
  { nome: 'Pomeriggio', breve: 'Pom.', da: 12, a: 18 },
  { nome: 'Sera', breve: 'Sera', da: 18, a: 24 }
]

const STATI = {
  V: { nome: 'Disponibile', colore: '#30D158' },
  B: { nome: 'Incerto', colore: '#ffffff' },
  R: { nome: 'Non disponibile', colore: '#FF453A' }
}

const BORDO_CELLA = '1px solid rgba(60,60,67,0.18)'
const pad = (n) => String(n).padStart(2, '0')
const oggiIndice = () => (new Date().getDay() + 6) % 7 // 0 = lunedì
const GRIGLIA_VUOTA = () => GIORNI.map(() => 'B'.repeat(24))

// Accetta solo ciò che ci aspettiamo: un dato corrotto nel database non rompe la schermata.
function normalizzaGriglia(raw) {
  const base = GRIGLIA_VUOTA()
  if (!Array.isArray(raw)) return base
  return base.map((_, g) => {
    const riga = typeof raw[g] === 'string' ? raw[g] : ''
    let out = ''
    for (let h = 0; h < 24; h++) {
      const c = riga[h]
      out += c === 'V' || c === 'R' ? c : 'B'
    }
    return out
  })
}

function impostaRange(griglia, giorno, da, a, stato) {
  const nuova = griglia.slice()
  nuova[giorno] = nuova[giorno].slice(0, da) + stato.repeat(a - da) + nuova[giorno].slice(a)
  return nuova
}

// ---------------------------------------------------------------------------
// Componente principale: carica i dati di tutti e decide quale vista mostrare
// ---------------------------------------------------------------------------
export default function DisponibilitaGenerale({ utenteCorrente, onClose }) {
  const username = utenteCorrente?.username

  const [vista, setVista] = useState('settimana') // 'settimana' | 'giorno' | 'modifica'
  const [daVista, setDaVista] = useState('settimana') // da dove si è entrati in "modifica"
  const [giorno, setGiorno] = useState(oggiIndice())
  const [utenti, setUtenti] = useState([])
  const [griglie, setGriglie] = useState({}) // username -> griglia (solo di chi ha salvato)
  const [caricamento, setCaricamento] = useState(true)
  const [errore, setErrore] = useState(null)
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' && window.innerWidth <= 768)
  const modificheNonSalvate = useRef(false)
  const montato = useRef(true)

  useEffect(() => {
    montato.current = true
    return () => { montato.current = false }
  }, [])

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const carica = async () => {
    setCaricamento(true)
    setErrore(null)
    try {
      // Niente select('*') su `utenti`: contiene anche la password.
      const [rUtenti, rDisp] = await Promise.all([
        supabase.from('utenti').select('username, nome_completo, ruolo').order('nome_completo'),
        supabase.from('disponibilita_generale').select('username, griglia')
      ])
      if (!montato.current) return
      if (rUtenti.error) throw rUtenti.error
      if (rDisp.error) throw rDisp.error
      const mappa = {}
      ;(rDisp.data || []).forEach((r) => { mappa[r.username] = normalizzaGriglia(r.griglia) })
      setUtenti(rUtenti.data || [])
      setGriglie(mappa)
    } catch (err) {
      console.error('[DisponibilitaGenerale] errore caricamento:', err)
      if (montato.current) setErrore('Impossibile caricare le disponibilità. Riprova.')
    }
    if (montato.current) setCaricamento(false)
  }

  useEffect(() => { carica() }, [])

  // Elenco utenti con la loro griglia (chi non ha ancora compilato è tutto bianco).
  // L'utente corrente per primo, poi ordine alfabetico.
  const elenco = useMemo(() => {
    const lista = utenti.map((u) => ({
      username: u.username,
      nome: u.nome_completo || u.username,
      compilata: !!griglie[u.username],
      griglia: griglie[u.username] || GRIGLIA_VUOTA()
    }))
    lista.sort((a, b) => {
      if (a.username === username) return -1
      if (b.username === username) return 1
      return a.nome.localeCompare(b.nome, 'it')
    })
    return lista
  }, [utenti, griglie, username])

  const apriGiorno = (g) => { setGiorno(g); setVista('giorno') }
  const apriModifica = () => { setDaVista(vista); setVista('modifica') }

  const indietro = () => {
    if (vista === 'settimana') { onClose && onClose(); return }
    if (vista === 'giorno') { setVista('settimana'); return }
    if (modificheNonSalvate.current && !window.confirm('Hai modifiche non salvate. Uscire comunque?')) return
    modificheNonSalvate.current = false
    setVista(daVista)
  }

  const larghezzaMax = vista === 'modifica' ? '860px' : '1000px'

  return (
    <div
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        backgroundImage: 'url(/sfondo-fwm.jpg)', backgroundSize: 'cover', backgroundPosition: 'center',
        overflowY: 'auto', WebkitOverflowScrolling: 'touch',
        paddingTop: isMobile ? 'calc(env(safe-area-inset-top, 0px) + 56px)' : '20px',
        paddingBottom: isMobile ? 'calc(env(safe-area-inset-bottom, 0px) + 90px)' : '30px'
      }}
    >
      <style>{`
        .dg-cella { border: ${BORDO_CELLA}; cursor: pointer; padding: 0; margin: 0; width: 100%; display: block;
                    transition: transform .08s; -webkit-tap-highlight-color: transparent; }
        .dg-cella:hover { transform: scale(1.08); position: relative; z-index: 1; }
        .dg-btn-soft { background: none; border: none; cursor: pointer; font: inherit; color: inherit; }
        .dg-btn-soft:hover { background: rgba(10,132,255,0.12); }
        .dg-giorno { transition: transform .12s, box-shadow .12s; -webkit-tap-highlight-color: transparent; }
        .dg-giorno:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(0,0,0,0.18); }
        .dg-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
        .dg-tabella { border-collapse: separate; border-spacing: 2px; }
        .dg-tabella th, .dg-tabella td { padding: 0; }
      `}</style>

      <button className="page-back-button" onClick={indietro}>Indietro</button>

      <div
        style={{
          maxWidth: larghezzaMax, margin: '0 auto', padding: isMobile ? '16px 10px' : '24px',
          background: 'var(--glass-bg-strong)', backdropFilter: 'var(--glass-blur)', WebkitBackdropFilter: 'var(--glass-blur)',
          border: '1px solid var(--glass-border)', borderRadius: 'var(--glass-radius-lg)', boxShadow: 'var(--glass-shadow)',
          width: isMobile ? 'calc(100% - 20px)' : '100%', boxSizing: 'border-box'
        }}
      >
        {vista === 'modifica' ? (
          <EditorGriglia
            username={username}
            griglieIniziali={griglie[username] || GRIGLIA_VUOTA()}
            isMobile={isMobile}
            onSalvata={(g) => setGriglie((prev) => ({ ...prev, [username]: g }))}
            onDirtyChange={(v) => { modificheNonSalvate.current = v }}
          />
        ) : caricamento ? (
          <div style={{ textAlign: 'center', padding: '50px 0', color: 'var(--glass-text-secondary)' }}>Caricamento…</div>
        ) : errore ? (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <p style={{ color: 'var(--glass-accent-red)', fontWeight: 600, marginBottom: '14px' }}>{errore}</p>
            <button onClick={carica} style={bottone('#0A84FF')}>Riprova</button>
          </div>
        ) : vista === 'settimana' ? (
          <VistaSettimana
            elenco={elenco}
            username={username}
            isMobile={isMobile}
            onApriGiorno={apriGiorno}
            onModifica={apriModifica}
          />
        ) : (
          <VistaGiorno
            elenco={elenco}
            giorno={giorno}
            setGiorno={setGiorno}
            username={username}
            isMobile={isMobile}
            onModifica={apriModifica}
          />
        )}
      </div>
    </div>
  )
}

function bottone(colore, outline) {
  return {
    padding: '12px 22px', borderRadius: '10px', border: 'none', fontWeight: 700, fontSize: '15px', cursor: 'pointer',
    color: outline ? colore : '#fff', background: outline ? 'rgba(120,120,128,0.15)' : colore
  }
}

function Titolo({ children, sotto }) {
  return (
    <>
      <h1 style={{ margin: 0, fontSize: '24px', color: 'var(--glass-text-primary)', textAlign: 'center' }}>{children}</h1>
      {sotto && <p style={{ margin: '6px 0 14px', fontSize: '13px', color: 'var(--glass-text-secondary)', textAlign: 'center' }}>{sotto}</p>}
    </>
  )
}

function Legenda() {
  return (
    <div style={{ display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap', fontSize: '12px', color: 'var(--glass-text-secondary)' }}>
      {Object.values(STATI).map((s) => (
        <span key={s.nome} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: 14, height: 14, borderRadius: '50%', background: s.colore, border: '1px solid rgba(60,60,67,0.35)' }} />
          {s.nome}
        </span>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// VISTA 1 — Calendario settimanale
// ---------------------------------------------------------------------------
function BarraQuota({ v, b, r }) {
  const tot = v + b + r || 1
  return (
    <div style={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', border: '1px solid rgba(60,60,67,0.25)', background: '#fff' }}>
      <div style={{ width: `${(v / tot) * 100}%`, background: STATI.V.colore }} />
      <div style={{ width: `${(b / tot) * 100}%`, background: STATI.B.colore }} />
      <div style={{ width: `${(r / tot) * 100}%`, background: STATI.R.colore }} />
    </div>
  )
}

function VistaSettimana({ elenco, username, isMobile, onApriGiorno, onModifica }) {
  const oggi = oggiIndice()
  const compilati = elenco.filter((u) => u.compilata).length
  const mia = elenco.find((u) => u.username === username)

  // Per ogni giorno: quota di ore V/B/R per fascia (su tutti gli utenti) + utenti con almeno un'ora verde
  const riepilogo = useMemo(
    () =>
      GIORNI.map((_, g) => {
        const fasce = FASCE.map((f) => {
          let v = 0, b = 0, r = 0
          elenco.forEach((u) => {
            for (let h = f.da; h < f.a; h++) {
              const c = u.griglia[g][h]
              if (c === 'V') v++
              else if (c === 'R') r++
              else b++
            }
          })
          return { v, b, r }
        })
        const disponibili = elenco.filter((u) => u.griglia[g].includes('V')).length
        return { fasce, disponibili }
      }),
    [elenco]
  )

  return (
    <>
      <Titolo
        sotto={`${compilati} ${compilati === 1 ? 'utente ha compilato' : 'utenti hanno compilato'} su ${elenco.length}. Tocca un giorno per vedere tutti.`}
      >
        Disponibilità Generale
      </Titolo>

      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
        <button onClick={onModifica} style={bottone('#0A84FF')}>
          {mia && mia.compilata ? 'Modifica la mia disponibilità' : 'Compila la mia disponibilità'}
        </button>
        {mia && !mia.compilata && (
          <span style={{ fontSize: '12px', color: 'var(--glass-accent-orange)' }}>Non hai ancora compilato la tua disponibilità.</span>
        )}
      </div>

      <div
        style={{
          display: 'grid', gap: isMobile ? '6px' : '8px',
          gridTemplateColumns: isMobile ? '1fr' : 'repeat(7, 1fr)'
        }}
      >
        {GIORNI.map((nome, g) => {
          const { fasce, disponibili } = riepilogo[g]
          const eOggi = g === oggi
          return (
            <button
              key={nome}
              className="dg-giorno"
              onClick={() => onApriGiorno(g)}
              aria-label={`${GIORNI_ESTESI[g]}: vedi la disponibilità di tutti`}
              style={{
                cursor: 'pointer', textAlign: 'left', background: '#fff', borderRadius: '14px', padding: isMobile ? '8px 10px' : '12px 10px',
                border: eOggi ? '2px solid var(--glass-accent-blue)' : '1px solid rgba(60,60,67,0.15)',
                display: isMobile ? 'grid' : 'block',
                gridTemplateColumns: isMobile ? '78px 1fr' : undefined,
                alignItems: 'center', gap: '10px', color: 'var(--glass-text-primary)'
              }}
            >
              <div style={{ marginBottom: isMobile ? 0 : '10px' }}>
                <div style={{ fontSize: isMobile ? '15px' : '16px', fontWeight: 700 }}>
                  {isMobile ? GIORNI_ESTESI[g].slice(0, 3) : GIORNI_ESTESI[g]}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--glass-text-secondary)' }}>
                  {disponibili} disp.{eOggi ? ' · oggi' : ''}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(4, 1fr)' : '1fr', gap: isMobile ? '8px' : '8px' }}>
                {FASCE.map((f, i) => (
                  <div key={f.nome}>
                    <div style={{ fontSize: '10px', color: 'var(--glass-text-secondary)', marginBottom: '3px' }}>{f.breve}</div>
                    <BarraQuota {...fasce[i]} />
                  </div>
                ))}
              </div>
            </button>
          )
        })}
      </div>

      <p style={{ margin: '14px 0 8px', fontSize: '12px', color: 'var(--glass-text-secondary)', textAlign: 'center' }}>
        Ogni barra mostra la quota di ore verdi, bianche e rosse di tutti gli utenti in quella fascia.
      </p>
      <Legenda />
    </>
  )
}

// ---------------------------------------------------------------------------
// VISTA 2 — Un giorno, tutti gli utenti, ora per ora
// ---------------------------------------------------------------------------
function VistaGiorno({ elenco, giorno, setGiorno, username, isMobile, onModifica }) {
  const [fascia, setFascia] = useState('tutto')
  const f = FASCE.find((x) => x.nome === fascia)
  const ore = useMemo(() => {
    const da = f ? f.da : 0
    const a = f ? f.a : 24
    return Array.from({ length: a - da }, (_, i) => da + i)
  }, [f])

  const larghezzaNome = isMobile ? 96 : 160
  const larghezzaCella = isMobile ? 24 : 30
  const altezzaCella = isMobile ? 28 : 30
  const giornoPrec = (giorno + 6) % 7
  const giornoSucc = (giorno + 1) % 7

  const disponibiliPerOra = ore.map((h) => elenco.filter((u) => u.griglia[giorno][h] === 'V').length)
  const totale = elenco.length || 1

  const stileFrecce = {
    width: 40, height: 40, borderRadius: '50%', border: 'none', cursor: 'pointer', fontSize: '20px', fontWeight: 700,
    background: 'rgba(120,120,128,0.15)', color: 'var(--glass-text-primary)'
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
        <button style={stileFrecce} onClick={() => setGiorno(giornoPrec)} aria-label={`Vai a ${GIORNI_ESTESI[giornoPrec]}`}>‹</button>
        <div style={{ textAlign: 'center' }}>
          <h1 style={{ margin: 0, fontSize: '24px', color: 'var(--glass-text-primary)' }}>{GIORNI_ESTESI[giorno]}</h1>
          <div style={{ fontSize: '13px', color: 'var(--glass-text-secondary)' }}>Disponibilità di tutti gli utenti</div>
        </div>
        <button style={stileFrecce} onClick={() => setGiorno(giornoSucc)} aria-label={`Vai a ${GIORNI_ESTESI[giornoSucc]}`}>›</button>
      </div>

      {/* Filtro per fascia: utile soprattutto da telefono, dove 24 ore stanno strette */}
      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap', margin: '12px 0' }}>
        {[{ nome: 'tutto', etichetta: 'Tutto il giorno' }, ...FASCE.map((x) => ({ nome: x.nome, etichetta: x.nome }))].map((o) => {
          const attivo = fascia === o.nome
          return (
            <button
              key={o.nome}
              onClick={() => setFascia(o.nome)}
              style={{
                padding: '7px 12px', borderRadius: 'var(--glass-radius-pill)', cursor: 'pointer', fontSize: '13px', fontWeight: 600,
                background: attivo ? 'var(--glass-accent-blue)' : 'rgba(120,120,128,0.15)', color: attivo ? '#fff' : 'var(--glass-text-primary)',
                border: 'none'
              }}
            >
              {o.etichetta}
            </button>
          )
        })}
      </div>

      {elenco.length === 0 ? (
        <p style={{ textAlign: 'center', color: 'var(--glass-text-secondary)', padding: '30px 0' }}>Nessun utente.</p>
      ) : (
        <div className="dg-scroll">
          <table
            className="dg-tabella"
            style={{ width: '100%', minWidth: larghezzaNome + ore.length * larghezzaCella, tableLayout: 'fixed', userSelect: 'none', WebkitUserSelect: 'none' }}
          >
            <colgroup>
              <col style={{ width: larghezzaNome }} />
              {ore.map((h) => <col key={h} />)}
            </colgroup>
            <thead>
              <tr>
                <th style={{ position: 'sticky', left: 0, zIndex: 2, background: '#f2f2f7', borderRadius: '6px', fontSize: '12px', textAlign: 'left', padding: '6px 8px' }}>
                  Utente
                </th>
                {ore.map((h) => (
                  <th key={h} style={{ fontSize: '10px', fontWeight: 600, color: 'var(--glass-text-secondary)', padding: '4px 0' }}>{pad(h)}</th>
                ))}
              </tr>
              {/* Quanti utenti sono disponibili (verde) in ogni ora */}
              <tr>
                <th style={{ position: 'sticky', left: 0, zIndex: 2, background: '#f2f2f7', borderRadius: '6px', fontSize: '11px', textAlign: 'left', padding: '6px 8px', color: '#248A3D' }}>
                  Disponibili
                </th>
                {disponibiliPerOra.map((n, i) => (
                  <th
                    key={ore[i]}
                    title={`${n} su ${elenco.length} disponibili alle ${pad(ore[i])}:00`}
                    style={{
                      fontSize: '11px', fontWeight: 700, borderRadius: '5px', height: 24,
                      background: `rgba(48,209,88,${(0.12 + 0.6 * (n / totale)).toFixed(2)})`,
                      color: n === 0 ? 'var(--glass-text-secondary)' : '#0b4d1e'
                    }}
                  >
                    {n}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {elenco.map((u) => {
                const riga = u.griglia[giorno]
                const sono = u.username === username
                return (
                  <tr key={u.username}>
                    <td
                      title={u.compilata ? u.nome : `${u.nome} — non ha ancora compilato`}
                      style={{
                        position: 'sticky', left: 0, zIndex: 1, background: sono ? '#e5f0ff' : '#f2f2f7', borderRadius: '6px',
                        padding: '4px 8px', fontSize: '12px', fontWeight: sono ? 700 : 500, overflow: 'hidden',
                        color: u.compilata ? 'var(--glass-text-primary)' : 'var(--glass-text-secondary)'
                      }}
                    >
                      <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.nome}{sono ? ' (tu)' : ''}</div>
                      {!u.compilata && <div style={{ fontSize: '9px', fontStyle: 'italic', fontWeight: 400 }}>non compilata</div>}
                    </td>
                    {ore.map((h) => {
                      const s = STATI[riga[h]]
                      return (
                        <td key={h}>
                          <div
                            title={`${u.nome} · ${pad(h)}:00 · ${s.nome}`}
                            style={{ height: altezzaCella, background: s.colore, border: BORDO_CELLA, borderRadius: '5px', opacity: u.compilata ? 1 : 0.55 }}
                          />
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ marginTop: '14px' }}><Legenda /></div>

      <div style={{ display: 'flex', justifyContent: 'center', marginTop: '16px' }}>
        <button onClick={onModifica} style={bottone('#0A84FF', true)}>Modifica la mia disponibilità</button>
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// VISTA 3 — La mia settimana tipo (modificabile)
// ---------------------------------------------------------------------------
function EditorGriglia({ username, griglieIniziali, isMobile, onSalvata, onDirtyChange }) {
  const [griglia, setGriglia] = useState(griglieIniziali)
  const [salvata, setSalvata] = useState(griglieIniziali)
  const [statoScelto, setStatoScelto] = useState('V')
  const [salvataggio, setSalvataggio] = useState(false)
  const [messaggio, setMessaggio] = useState(null)
  const trascinando = useRef(false)
  const saltaClick = useRef(false)

  const modificata = useMemo(() => griglia.join('|') !== salvata.join('|'), [griglia, salvata])

  useEffect(() => { onDirtyChange(modificata) }, [modificata])
  useEffect(() => () => onDirtyChange(false), [])

  useEffect(() => {
    const fine = () => { trascinando.current = false }
    window.addEventListener('pointerup', fine)
    window.addEventListener('pointercancel', fine)
    return () => {
      window.removeEventListener('pointerup', fine)
      window.removeEventListener('pointercancel', fine)
    }
  }, [])

  useEffect(() => {
    if (!modificata) return
    const handler = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [modificata])

  const dipingiOra = (g, h) => setGriglia((prev) => impostaRange(prev, g, h, h + 1, statoScelto))
  const riempiGiorno = (g) => setGriglia((prev) => impostaRange(prev, g, 0, 24, statoScelto))
  const riempiOraTuttiGiorni = (h) => setGriglia((prev) => prev.map((_, g) => impostaRange(prev, g, h, h + 1, statoScelto)[g]))
  const riempiFascia = (g, fascia) => setGriglia((prev) => impostaRange(prev, g, fascia.da, fascia.a, statoScelto))
  const riempiFasciaTuttiGiorni = (fascia) =>
    setGriglia((prev) => prev.map((_, g) => impostaRange(prev, g, fascia.da, fascia.a, statoScelto)[g]))

  const azzera = () => {
    if (window.confirm('Vuoi riportare tutta la settimana su "Incerto" (bianco)?')) setGriglia(GRIGLIA_VUOTA())
  }

  // Mouse: dipinge subito e continua trascinando. Touch/penna: solo tap, così lo scroll non dipinge per sbaglio.
  const onCellaPointerDown = (e, g, h) => {
    if (e.pointerType !== 'mouse') return
    e.preventDefault()
    saltaClick.current = true
    trascinando.current = true
    dipingiOra(g, h)
  }
  const onCellaPointerEnter = (g, h) => { if (trascinando.current) dipingiOra(g, h) }
  const onCellaClick = (g, h) => {
    if (saltaClick.current) { saltaClick.current = false; return }
    dipingiOra(g, h)
  }

  const salva = async () => {
    if (!username || salvataggio) return
    setSalvataggio(true)
    setMessaggio(null)
    const { error } = await supabase
      .from('disponibilita_generale')
      .upsert({ username, griglia, updated_at: new Date().toISOString() }, { onConflict: 'username' })
    setSalvataggio(false)
    if (error) {
      console.error('[DisponibilitaGenerale] errore salvataggio:', error)
      setMessaggio({ tipo: 'errore', testo: 'Salvataggio non riuscito. Riprova.' })
      return
    }
    setSalvata(griglia)
    onSalvata(griglia)
    setMessaggio({ tipo: 'ok', testo: 'Disponibilità salvata.' })
    setTimeout(() => setMessaggio(null), 2500)
  }

  const altezzaCella = isMobile ? 26 : 28
  const disabilitaAzioni = !modificata || salvataggio

  return (
    <>
      <Titolo sotto="Vale per tutte le settimane, finché non la modifichi. Scegli un colore e tocca le ore.">La mia disponibilità</Titolo>

      <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '14px' }}>
        {Object.entries(STATI).map(([chiave, s]) => {
          const attivo = statoScelto === chiave
          return (
            <button
              key={chiave}
              onClick={() => setStatoScelto(chiave)}
              style={{
                display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', cursor: 'pointer',
                borderRadius: 'var(--glass-radius-pill)', fontWeight: 700, fontSize: '14px',
                background: attivo ? 'rgba(10,132,255,0.15)' : 'rgba(120,120,128,0.12)',
                border: attivo ? '2px solid var(--glass-accent-blue)' : '2px solid transparent',
                color: 'var(--glass-text-primary)'
              }}
            >
              <span style={{ width: 18, height: 18, borderRadius: '50%', background: s.colore, border: '1px solid rgba(60,60,67,0.35)' }} />
              {s.nome}
            </button>
          )
        })}
      </div>

      <div className="dg-scroll">
        <table
          className="dg-tabella"
          style={{ width: '100%', minWidth: isMobile ? '340px' : '560px', tableLayout: 'fixed', userSelect: 'none', WebkitUserSelect: 'none' }}
        >
          <colgroup>
            <col style={{ width: isMobile ? '52px' : '72px' }} />
            {GIORNI.map((g) => <col key={g} />)}
          </colgroup>
          <thead>
            <tr>
              <th />
              {GIORNI.map((g, i) => (
                <th key={g}>
                  <button
                    className="dg-btn-soft"
                    onClick={() => riempiGiorno(i)}
                    title={`Colora tutto ${GIORNI_ESTESI[i]}`}
                    style={{ width: '100%', padding: '8px 0', fontSize: '13px', fontWeight: 700, borderRadius: '8px', color: 'var(--glass-text-primary)' }}
                  >
                    {g}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FASCE.map((fascia) => (
              <React.Fragment key={fascia.nome}>
                <tr>
                  <td>
                    <button
                      className="dg-btn-soft"
                      onClick={() => riempiFasciaTuttiGiorni(fascia)}
                      title={`Colora ${fascia.nome} in tutti i giorni`}
                      style={{ width: '100%', padding: '6px 2px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--glass-accent-blue)', borderRadius: '6px' }}
                    >
                      {fascia.nome}
                    </button>
                  </td>
                  {GIORNI.map((_, g) => (
                    <td key={g}>
                      <button
                        className="dg-btn-soft"
                        onClick={() => riempiFascia(g, fascia)}
                        title={`${GIORNI_ESTESI[g]} ${fascia.nome} (${pad(fascia.da)}–${pad(fascia.a % 24)})`}
                        style={{ width: '100%', padding: '4px 0', fontSize: '11px', color: 'var(--glass-text-secondary)', borderRadius: '6px' }}
                      >
                        ▼
                      </button>
                    </td>
                  ))}
                </tr>
                {Array.from({ length: fascia.a - fascia.da }, (_, k) => fascia.da + k).map((h) => (
                  <tr key={h}>
                    <td>
                      <button
                        className="dg-btn-soft"
                        onClick={() => riempiOraTuttiGiorni(h)}
                        title={`Colora le ${pad(h)}:00 in tutti i giorni`}
                        style={{ width: '100%', height: altezzaCella, fontSize: '12px', color: 'var(--glass-text-secondary)', textAlign: 'right', paddingRight: '6px', borderRadius: '6px' }}
                      >
                        {pad(h)}:00
                      </button>
                    </td>
                    {GIORNI.map((_, g) => {
                      const s = STATI[griglia[g][h]]
                      return (
                        <td key={g}>
                          <button
                            className="dg-cella"
                            aria-label={`${GIORNI_ESTESI[g]} ${pad(h)}:00 — ${s.nome}`}
                            onPointerDown={(e) => onCellaPointerDown(e, g, h)}
                            onPointerEnter={() => onCellaPointerEnter(g, h)}
                            onClick={() => onCellaClick(g, h)}
                            style={{ height: altezzaCella, background: s.colore, borderRadius: '5px' }}
                          />
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '18px' }}>
        <button
          onClick={salva}
          disabled={disabilitaAzioni}
          style={{
            padding: '12px 26px', borderRadius: '10px', border: 'none', fontWeight: 700, fontSize: '16px', color: '#fff',
            background: disabilitaAzioni ? 'rgba(52,199,89,0.45)' : '#34C759', cursor: disabilitaAzioni ? 'default' : 'pointer',
            boxShadow: '0 4px 10px rgba(52,199,89,0.3)'
          }}
        >
          {salvataggio ? 'Salvataggio…' : modificata ? 'Salva' : 'Salvato'}
        </button>
        <button
          onClick={() => setGriglia(salvata)}
          disabled={disabilitaAzioni}
          style={{
            padding: '12px 20px', borderRadius: '10px', border: 'none', fontWeight: 600, fontSize: '15px',
            background: 'rgba(120,120,128,0.15)', color: 'var(--glass-text-primary)',
            cursor: disabilitaAzioni ? 'default' : 'pointer', opacity: disabilitaAzioni ? 0.5 : 1
          }}
        >
          Annulla modifiche
        </button>
        <button
          onClick={azzera}
          disabled={salvataggio}
          style={{ padding: '12px 20px', borderRadius: '10px', border: 'none', fontWeight: 600, fontSize: '15px', background: 'rgba(255,69,58,0.12)', color: 'var(--glass-accent-red)', cursor: 'pointer' }}
        >
          Azzera tutto
        </button>
      </div>

      {modificata && !messaggio && (
        <p style={{ margin: '12px 0 0', textAlign: 'center', fontSize: '13px', color: 'var(--glass-accent-orange)' }}>Hai modifiche non salvate.</p>
      )}
      {messaggio && (
        <p style={{ margin: '12px 0 0', textAlign: 'center', fontSize: '14px', fontWeight: 600, color: messaggio.tipo === 'ok' ? '#248A3D' : 'var(--glass-accent-red)' }}>
          {messaggio.testo}
        </p>
      )}
    </>
  )
}
