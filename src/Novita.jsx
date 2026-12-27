import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

const chiudiStile = { background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }
const data = (d) => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })

const SCHERMATE = ['Home', 'Classifiche e Statistiche', 'Classifiche', 'Penalty Points', 'Tabella HTML', 'Statistiche', 'Editor Foto', 'Disponibilità', 'Disponibilità Weekend', 'Disponibilità Generale', 'Calendario Accrediti', 'Pannelli Vida', 'Pannello Fonti', 'Gestione', 'Generale']
const ALTRA = '__altra__'
const nuovaSezione = () => ({ schermata: SCHERMATE[0], testo: '', foto: [] })

// Le sezioni sono salvate in JSON nella colonna "testo"; le vecchie novità sono testo semplice
const leggi = (testo) => {
  try {
    const sezioni = JSON.parse(testo)
    if (Array.isArray(sezioni)) return sezioni
  } catch { /* testo semplice */ }
  return [{ schermata: 'Generale', testo, foto: [] }]
}

// **parola** diventa grassetto
const grassetto = (riga) => riga.split('**').map((pezzo, i) => i % 2 ? <strong key={i}>{pezzo}</strong> : pezzo)

// Riduce la foto prima di salvarla nel database
const riduci = (file) => new Promise((ok, errore) => {
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.onload = () => {
    const scala = Math.min(1, 900 / img.width)
    const canvas = document.createElement('canvas')
    canvas.width = img.width * scala
    canvas.height = img.height * scala
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    URL.revokeObjectURL(url)
    ok(canvas.toDataURL('image/jpeg', 0.75))
  }
  img.onerror = errore
  img.src = url
})

// La lista come la vedono gli utenti, divisa per schermata
function Lista({ sezioni, colore = '#007AFF' }) {
  return sezioni.map((z, i) => (
    <div key={i} style={{ textAlign: 'left', marginBottom: 14 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: colore, textTransform: 'uppercase', marginBottom: 6 }}>{!z.schermata.trim() || z.schermata === 'Generale' ? 'Generale' : `In ${z.schermata.trim()}`}</div>
      <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.5 }}>
        {z.testo.split('\n').filter(r => r.trim()).map((r, j) => <li key={j}>{grassetto(r.trim())}</li>)}
      </ul>
      {z.foto.map((src, j) => <img key={j} src={src} alt="" style={{ display: 'block', maxWidth: '100%', borderRadius: 12, marginTop: 8 }} />)}
    </div>
  ))
}

// Megafono inclinato con le tre lineette del suono
const Megafono = () => (
  <svg width="38" height="38" viewBox="0 0 64 64" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
    <g transform="rotate(-18 32 32)">
      <path d="M10 27h9l19-12v36L19 39h-9a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3z" fill="#fff" />
      <path d="M15 41l4 13h7l-4-13" />
      <path d="M46 24l9-6M48 33h11M46 42l9 6" />
    </g>
  </svg>
)

export default function Novita({ user }) {
  const [daLeggere, setDaLeggere] = useState([])
  const [gestione, setGestione] = useState(false)
  const [elenco, setElenco] = useState([])
  const [sezioni, setSezioni] = useState([nuovaSezione()])
  const [modificaId, setModificaId] = useState(null)
  const [avviso, setAvviso] = useState('')
  const [prova, setProva] = useState(null) // pop-up di prova: non salva e non segna nulla
  const admin = user.ruolo === 'admin'
  const userId = String(user.id)

  // Il pulsante "Novità" è nella schermata Gestione (App.jsx)
  useEffect(() => {
    const apri = () => { if (admin) { setGestione(true); setAvviso(''); caricaElenco() } }
    window.addEventListener('fwm:novita', apri)
    return () => window.removeEventListener('fwm:novita', apri)
  }, [admin])

  // Novità degli ultimi 30 giorni che questo UTENTE non ha ancora letto
  useEffect(() => {
    const controlla = async () => {
      const dal = new Date(Date.now() - 30 * 86400000).toISOString()
      const [n, l] = await Promise.all([
        supabase.from('novita').select('id').gte('creata_il', dal).order('creata_il', { ascending: false }),
        supabase.from('novita_lette').select('novita_id').eq('user_id', userId)
      ])
      if (n.error || l.error) return // nel dubbio non si mostra nulla
      const lette = new Set(l.data.map(r => r.novita_id))
      const nuove = n.data.map(v => v.id).filter(id => !lette.has(id))
      if (!nuove.length) return setDaLeggere([])
      const { data: righe } = await supabase.from('novita').select('*').in('id', nuove).order('creata_il', { ascending: false })
      setDaLeggere(righe || [])
    }
    controlla()
    const torna = () => { if (document.visibilityState === 'visible') controlla() }
    document.addEventListener('visibilitychange', torna)
    return () => document.removeEventListener('visibilitychange', torna)
  }, [userId])

  const segnaLette = async () => {
    const righe = daLeggere.map(v => ({ novita_id: v.id, user_id: userId }))
    setDaLeggere([])
    const { error } = await supabase.from('novita_lette').upsert(righe, { onConflict: 'novita_id,user_id', ignoreDuplicates: true })
    if (error) console.error('Novità non segnate come lette:', error.message)
  }

  const caricaElenco = async () => {
    const [n, l, u] = await Promise.all([
      supabase.from('novita').select('*').order('creata_il', { ascending: false }).limit(10),
      supabase.from('novita_lette').select('novita_id, user_id'),
      supabase.from('utenti').select('id, nome_completo')
    ])
    if (n.error) return setAvviso(`Errore: ${n.error.message}`)
    const nomi = new Map((u.data || []).map(p => [String(p.id), p.nome_completo]))
    setElenco(n.data.map(v => ({ ...v, lettori: (l.data || []).filter(r => r.novita_id === v.id).map(r => nomi.get(r.user_id) || 'utente rimosso') })))
  }

  const cambia = (i, dati) => setSezioni(prev => prev.map((z, j) => j === i ? { ...z, ...dati } : z))

  // Mette in grassetto il testo selezionato nella casella
  const inGrassetto = (i) => {
    const casella = document.getElementById(`novita-testo-${i}`)
    const { selectionStart: da, selectionEnd: a, value } = casella
    if (da === a) return setAvviso('Seleziona prima le parole da mettere in grassetto')
    cambia(i, { testo: `${value.slice(0, da)}**${value.slice(da, a)}**${value.slice(a)}` })
  }

  const aggiungiFoto = async (i, e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    try {
      const nuove = await Promise.all(files.map(riduci))
      setSezioni(prev => prev.map((z, j) => j === i ? { ...z, foto: [...z.foto, ...nuove] } : z))
    } catch {
      setAvviso('Immagine non leggibile')
    }
  }

  const piene = sezioni.filter(z => z.testo.trim() || z.foto.length)

  const salva = async () => {
    if (!piene.length) return setAvviso('Scrivi almeno una novità')
    const testo = JSON.stringify(piene)
    const query = modificaId
      ? supabase.from('novita').update({ testo }).eq('id', modificaId)
      : supabase.from('novita').insert({ testo, autore: user.nome_completo })
    const { data: righe, error } = await query.select()
    if (error || !righe?.length) return setAvviso(`Non salvata: ${error?.message || 'permesso negato'}`)
    setAvviso(modificaId ? 'Modifica salvata' : 'Pubblicata')
    setSezioni([nuovaSezione()])
    setModificaId(null)
    caricaElenco()
  }

  const chiudi = () => { setGestione(false); setModificaId(null); setSezioni([nuovaSezione()]) }

  // Stesse classi delle altre finestre dell'app
  return (
    <>
      {gestione && (
        <div className="modal-container" style={{ zIndex: 99999 }} onClick={chiudi}>
          <div className="modal-card" style={{ maxWidth: 480, maxHeight: '80vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{modificaId ? 'Modifica novità' : 'Nuova novità'}</h2>
              <button onClick={chiudi} style={chiudiStile}>✕</button>
            </div>
            <div className="modal-form">
              {sezioni.map((z, i) => (
                <div key={i} className="form-group" style={{ background: 'rgba(120,120,128,0.08)', borderRadius: 14, padding: 12 }}>
                  <label className="form-label">Schermata</label>
                  <select className="form-input" value={z.aMano || !SCHERMATE.includes(z.schermata) ? ALTRA : z.schermata} onChange={e => cambia(i, e.target.value === ALTRA ? { aMano: true, schermata: '' } : { aMano: false, schermata: e.target.value })}>
                    {SCHERMATE.map(n => <option key={n}>{n}</option>)}
                    <option value={ALTRA}> Aggiungi categoria</option>
                  </select>
                  {(z.aMano || !SCHERMATE.includes(z.schermata)) && (
                    <input className="form-input" value={z.schermata} onChange={e => cambia(i, { aMano: true, schermata: e.target.value })} placeholder="Nome della schermata" style={{ marginTop: 8 }} />
                  )}
                  <textarea id={`novita-testo-${i}`} className="form-input" rows={4} value={z.testo} onChange={e => cambia(i, { testo: e.target.value })} placeholder="Una novità per riga" style={{ marginTop: 8, fontFamily: 'inherit', resize: 'vertical' }} />
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8, alignItems: 'center' }}>
                    <button type="button" className="btn-cancel" style={{ flex: 'none', fontWeight: 800 }} onClick={() => inGrassetto(i)}>G</button>
                    <label className="btn-cancel" style={{ flex: 'none', cursor: 'pointer' }}>
                      Aggiungi foto
                      <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={e => aggiungiFoto(i, e)} />
                    </label>
                    {sezioni.length > 1 && <button type="button" onClick={() => setSezioni(prev => prev.filter((_, j) => j !== i))} style={{ ...chiudiStile, fontSize: 14, marginLeft: 'auto' }}>Rimuovi sezione</button>}
                  </div>
                  {z.foto.map((src, j) => (
                    <div key={j} style={{ position: 'relative', marginTop: 8 }}>
                      <img src={src} alt="" style={{ display: 'block', maxWidth: '100%', borderRadius: 10 }} />
                      <button type="button" onClick={() => cambia(i, { foto: z.foto.filter((_, k) => k !== j) })} style={{ ...chiudiStile, position: 'absolute', top: 4, right: 4, background: '#fff', borderRadius: '50%', fontSize: 16, width: 28, height: 28 }}>✕</button>
                    </div>
                  ))}
                </div>
              ))}
              <button type="button" className="btn-cancel" onClick={() => setSezioni(prev => [...prev, nuovaSezione()])}>+ Aggiungi sezione</button>
              {piene.length > 0 && (
                <button type="button" className="btn-cancel" onClick={() => setProva([{ id: 'prova', creata_il: new Date(), testo: JSON.stringify(piene) }])}>👁️ Vedi il pop-up</button>
              )}
              {avviso && <div style={{ fontSize: 13, color: '#8E8E93' }}>{avviso}</div>}
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={chiudi}>Annulla</button>
                <button type="button" className="btn-save" onClick={salva}>{modificaId ? 'Salva' : 'Pubblica'}</button>
              </div>
              {elenco.map(v => (
                <div key={v.id} style={{ background: 'rgba(120,120,128,0.08)', borderRadius: 14, padding: 14, textAlign: 'left' }}>
                  <div style={{ fontSize: 12, color: '#8E8E93' }}>{data(v.creata_il)} · letta da {v.lettori.length}{v.lettori.length ? `: ${v.lettori.join(', ')}` : ''}</div>
                  <div style={{ margin: '8px 0' }}><Lista sezioni={leggi(v.testo)} /></div>
                  <button type="button" onClick={() => { setModificaId(v.id); setSezioni(leggi(v.testo)) }} style={{ background: 'none', border: 'none', color: '#007AFF', fontWeight: 600, cursor: 'pointer', padding: 0 }}>Modifica</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {(prova || (daLeggere.length > 0 && !gestione)) && (
        <div className="modal-container" style={{ zIndex: 99999, alignItems: 'center', justifyContent: 'center' }}>
          {/* Tutto il pop-up è una card grande, con gli stessi colori della Home */}
          <div style={{ width: '100%', maxWidth: 440, maxHeight: '80vh', margin: 16, display: 'flex', flexDirection: 'column', overflow: 'hidden', textAlign: 'left', color: '#fff', background: 'rgba(100,100,102,0.94)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', border: '2px solid rgba(255,255,255,0.35)', borderRadius: 30, boxShadow: '0 18px 45px rgba(0,0,0,0.35)', textShadow: '0 1px 3px rgba(0,0,0,0.35)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px 18px 12px', position: 'relative', zIndex: 2 }}>
              <span style={{ display: 'flex', width: 60, height: 60, flexShrink: 0, borderRadius: '50%', alignItems: 'center', justifyContent: 'center', background: '#E0453F', boxShadow: '0 6px 16px rgba(0,0,0,0.3)' }}>
                <Megafono />
              </span>
              <h3 style={{ margin: 0, flex: 1, fontSize: 22, fontWeight: 700, color: '#fff' }}>NOVITÀ</h3>
              <button type="button" aria-label="Chiudi" onClick={prova ? () => setProva(null) : segnaLette} style={{ width: 34, height: 34, borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,0.22)', color: '#fff', fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>✕</button>
            </div>
            <div style={{ overflowY: 'auto', padding: '4px 20px 20px', position: 'relative', zIndex: 2 }}>
              {(prova || daLeggere).map(v => (
                <div key={v.id} style={{ textAlign: 'left' }}>
                  <div style={{ fontSize: 12, opacity: 0.8, marginBottom: 8 }}>{data(v.creata_il)}</div>
                  <Lista sezioni={leggi(v.testo)} colore="#fff" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
