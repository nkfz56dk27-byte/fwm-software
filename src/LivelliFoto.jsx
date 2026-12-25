import { useState } from 'react'

// Aggancio magnetico: vicino a 0°, ±90° e 180° la rotazione si blocca sull'angolo esatto
const aggancia = (gradi) => {
  const g = ((Math.round(gradi) + 540) % 360) - 180
  const retto = Math.round(g / 90) * 90
  return Math.abs(g - retto) <= 4 ? retto : g
}

export function aggiungiLivelli(e, onChange, onSelect) {
  Array.from(e.target.files || []).forEach(file => {
    const lettore = new FileReader()
    lettore.onload = () => {
      const img = new Image()
      img.onload = () => {
        const id = `${Date.now()}-${Math.random()}`
        onChange(prev => [...prev, { id, nome: file.name, src: lettore.result, aspect: img.height / img.width, x: 0.5, y: 0.5, w: 0.4, rot: 0, opacita: 1 }])
        onSelect(id)
      }
      img.src = lettore.result
    }
    lettore.readAsDataURL(file)
  })
  e.target.value = ''
}

// Foto aggiuntive a livelli. x, y = centro e w = larghezza, in frazione del canvas
const stile = (l) => ({
  position: 'absolute', left: `${l.x * 100}%`, top: `${l.y * 100}%`, width: `${l.w * 100}%`,
  aspectRatio: `${1 / l.aspect}`, transform: `translate(-50%, -50%) rotate(${l.rot}deg)`, opacity: l.opacita
})

// Sposta o ridimensiona un livello, con aggancio al centro
function trascinaLivello(e, l, rect, onChange, ridimensiona) {
  e.preventDefault()
  e.stopPropagation()
  const inizio = { x: e.clientX, y: e.clientY }
  const centro = { x: rect.left + l.x * rect.width, y: rect.top + l.y * rect.height }
  const distanza = Math.hypot(inizio.x - centro.x, inizio.y - centro.y) || 1
  const modifica = (dati) => onChange(prev => prev.map(v => v.id === l.id ? { ...v, ...dati } : v))
  const muovi = (ev) => {
    if (ridimensiona) return modifica({ w: Math.max(0.05, l.w * Math.hypot(ev.clientX - centro.x, ev.clientY - centro.y) / distanza) })
    let x = l.x + (ev.clientX - inizio.x) / rect.width
    let y = l.y + (ev.clientY - inizio.y) / rect.height
    const v = Math.abs(x - 0.5) * rect.width < 8
    const h = Math.abs(y - 0.5) * rect.height < 8
    if (v) x = 0.5
    if (h) y = 0.5
    modifica({ x, y, guida: { v, h } })
  }
  const fine = () => {
    modifica({ guida: null })
    window.removeEventListener('pointermove', muovi)
    window.removeEventListener('pointerup', fine)
    window.removeEventListener('pointercancel', fine)
  }
  window.addEventListener('pointermove', muovi)
  window.addEventListener('pointerup', fine)
  window.addEventListener('pointercancel', fine)
}

// "sotto" = livello spostato dietro allo sfondo
export function LivelliImmagini({ livelli, onSelect, onChange }) {
  return livelli.filter(l => !l.nascosto).map(l => (
    <img
      key={l.id} src={l.src} draggable={false} alt=""
      style={{ ...stile(l), maxWidth: 'none', cursor: 'move', touchAction: 'none', ...(l.sotto && { zIndex: -1 }) }}
      onPointerDown={e => {
        onSelect(l.id)
        trascinaLivello(e, l, e.currentTarget.parentElement.getBoundingClientRect(), onChange)
      }}
      onMouseDown={e => e.stopPropagation()}
      onTouchStart={e => e.stopPropagation()}
    />
  ))
}

// Riquadro di trascinamento della foto selezionata: sta sopra a tutto (anche a TECNICA)
export function LivelliManiglia({ livelli, selezionato, onChange, width, height, isMobile }) {
  const [ruotando, setRuotando] = useState(false)
  const l = livelli.find(v => v.id === selezionato && !v.nascosto)
  if (!l) return null
  const dritta = l.rot % 90 === 0
  const colore = dritta ? '#34C759' : '#007AFF'
  const ruota = (e) => {
    e.preventDefault()
    e.stopPropagation()
    const rect = e.currentTarget.closest('[data-livelli]').getBoundingClientRect()
    const cx = rect.left + l.x * rect.width
    const cy = rect.top + l.y * rect.height
    const angolo = (ev) => Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI
    const inizio = angolo(e)
    const muovi = (ev) => {
      const rot = aggancia(l.rot + angolo(ev) - inizio)
      onChange(prev => prev.map(v => v.id === l.id ? { ...v, rot } : v))
    }
    const fine = () => {
      setRuotando(false)
      window.removeEventListener('pointermove', muovi)
      window.removeEventListener('pointerup', fine)
      window.removeEventListener('pointercancel', fine)
    }
    setRuotando(true)
    window.addEventListener('pointermove', muovi)
    window.addEventListener('pointerup', fine)
    window.addEventListener('pointercancel', fine)
  }
  const trascina = (e, ridimensiona) =>
    trascinaLivello(e, l, e.currentTarget.closest('[data-livelli]').getBoundingClientRect(), onChange, ridimensiona)
  return (
    <div data-livelli style={{ position: 'absolute', top: 0, left: 0, width, height, pointerEvents: 'none', zIndex: 30 }}>
      <div onPointerDown={e => trascina(e, false)} style={{ ...stile(l), opacity: 1, pointerEvents: 'auto', touchAction: 'none', cursor: 'move', outline: `2px ${dritta ? 'solid' : 'dashed'} ${colore}` }}>
        <div style={{ position: 'absolute', left: '50%', top: -26, width: 2, height: 26, marginLeft: -1, background: colore }} />
        <div onPointerDown={ruota} title="Trascina per ruotare" style={{ position: 'absolute', left: '50%', top: -46, marginLeft: -12, width: 24, height: 24, borderRadius: '50%', background: colore, color: '#fff', border: '2px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, cursor: 'grab', touchAction: 'none' }}>↻</div>
        <div onPointerDown={e => trascina(e, true)} style={{ position: 'absolute', right: -10, bottom: -10, width: 20, height: 20, borderRadius: '50%', background: '#007AFF', border: '2px solid #fff', cursor: 'nwse-resize', touchAction: 'none' }} />
        {isMobile && (
          <button title="Elimina" onPointerDown={e => e.stopPropagation()} onClick={() => onChange(prev => prev.filter(v => v.id !== l.id))} style={{ position: 'absolute', right: -14, top: -14, width: 28, height: 28, padding: 0, borderRadius: '50%', background: '#FF3B30', color: '#fff', border: '2px solid #fff', fontSize: 15, fontWeight: 700, lineHeight: 1, cursor: 'pointer' }}>✕</button>
        )}
      </div>
      {/* Linee del centro durante lo spostamento */}
      {l.guida?.v && <div style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: 1, background: '#FF2D9B' }} />}
      {l.guida?.h && <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 1, background: '#FF2D9B' }} />}
      {/* Guide e gradi durante la rotazione */}
      {ruotando && dritta && <>
        <div style={{ position: 'absolute', left: 0, right: 0, top: `${l.y * 100}%`, height: 1, background: '#34C759' }} />
        <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${l.x * 100}%`, width: 1, background: '#34C759' }} />
      </>}
      {ruotando && (
        <div style={{ position: 'absolute', left: `${l.x * 100}%`, top: `${l.y * 100}%`, transform: 'translate(-50%, -50%)', background: colore, color: '#fff', fontWeight: 700, fontSize: 14, padding: '3px 9px', borderRadius: 12, whiteSpace: 'nowrap' }}>
          {l.rot}°{l.rot === 0 ? ' ✓ dritta' : ''}
        </div>
      )}
    </div>
  )
}

// Da aperto l'archetto è girato verso l'esterno
function Lucchetto({ aperto }) {
  return (
    <svg width="24" height="24" viewBox="0 0 22 22" fill="none" stroke={aperto ? '#007AFF' : '#1c1c1e'} strokeWidth="2" strokeLinecap="round" style={{ display: 'block' }}>
      <path d={aperto ? 'M13 10V6.5a3.5 3.5 0 0 1 7 0V9' : 'M5.5 10V6.5a3.5 3.5 0 0 1 7 0V10'} />
      <rect x="3" y="10" width="12" height="10" rx="2" fill={aperto ? '#E5F1FF' : '#1c1c1e'} />
      <path d="M9 14v2.5" stroke={aperto ? '#007AFF' : '#fff'} />
    </svg>
  )
}

export function LivelliPannello({ livelli, onChange, selezionato, onSelect, sfondo, bloccato, onBlocco, onAggiungi, onChiudi, isMobile }) {
  // Dall'alto verso il basso, come si vede nel pannello
  const righe = [
    ...livelli.filter(l => !l.sotto).reverse(),
    { id: 'sfondo', nome: 'Sfondo', src: sfondo },
    ...livelli.filter(l => l.sotto).reverse()
  ]
  const modifica = (id, dati) => onChange(prev => prev.map(v => v.id === id ? { ...v, ...dati } : v))

  // Sposta la riga trascinata al posto di quella su cui si trova il puntatore
  const riordina = (id, sopraA) => onChange(prev => {
    const elenco = [...prev.filter(l => l.sotto), { id: 'sfondo' }, ...prev.filter(l => !l.sotto)]
    const da = elenco.findIndex(l => l.id === id)
    const a = elenco.findIndex(l => l.id === sopraA)
    if (da < 0 || a < 0 || da === a) return prev
    const [mosso] = elenco.splice(da, 1)
    elenco.splice(a, 0, mosso)
    const base = elenco.findIndex(l => l.id === 'sfondo')
    return elenco.map((l, i) => ({ ...l, sotto: i < base })).filter(l => l.id !== 'sfondo')
  })

  const inizia = (e, id) => {
    if (id !== 'sfondo') onSelect(id)
    if (id === 'sfondo' && bloccato) return
    e.preventDefault()
    const muovi = (ev) => {
      const sopra = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-riga]')?.dataset.riga
      if (sopra && !(sopra === 'sfondo' && bloccato)) riordina(id, sopra)
    }
    const fine = () => {
      window.removeEventListener('pointermove', muovi)
      window.removeEventListener('pointerup', fine)
      window.removeEventListener('pointercancel', fine)
    }
    window.addEventListener('pointermove', muovi)
    window.addEventListener('pointerup', fine)
    window.addEventListener('pointercancel', fine)
  }

  const tasto = { border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 16, padding: 4 }
  const scelto = livelli.find(l => l.id === selezionato)

  return (
    <div style={{ position: 'fixed', zIndex: 10020, background: '#fff', color: '#1c1c1e', boxShadow: '0 8px 30px rgba(0,0,0,0.25)', borderRadius: 16, padding: 12, fontSize: 13, overflowY: 'auto',
      ...(isMobile ? { position: 'static', width: '100%', boxSizing: 'border-box', marginTop: 12, flexShrink: 0 } : { right: 16, top: 90, width: 270, maxHeight: '75vh' }) }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>Livelli</strong>
        <button style={tasto} onClick={onChiudi}>✕</button>
      </div>
      <button onClick={onAggiungi} style={{ width: '100%', padding: 8, margin: '6px 0', borderRadius: 8, border: '1px dashed #007AFF', background: '#fff', color: '#007AFF', cursor: 'pointer', fontWeight: 600 }}>{isMobile ? 'Scegli dalla galleria' : 'Scegli dal computer'}</button>
      {!isMobile && <div style={{ textAlign: 'center', color: '#888', fontSize: 12 }}>Con "Aggiungi livello" attivo puoi anche trascinare una foto sull'anteprima</div>}

      {righe.map(r => {
        const eSfondo = r.id === 'sfondo'
        const fermo = eSfondo && bloccato
        return (
          <div key={r.id} data-riga={r.id} onPointerDown={e => inizia(e, r.id)}
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 6, marginTop: 6, borderRadius: 10, userSelect: 'none', touchAction: 'none', cursor: fermo ? 'default' : 'grab', border: `2px solid ${r.id === selezionato ? '#007AFF' : '#eee'}` }}>
            <span style={{ color: fermo ? '#ddd' : '#999' }}>⠿</span>
            <img src={r.src} alt="" draggable={false} style={{ width: 56, height: 40, objectFit: 'contain', background: '#f2f2f7', borderRadius: 6, opacity: r.nascosto ? 0.3 : 1 }} />
            <span style={{ flex: 1, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{r.nome}</span>
            {eSfondo ? (
              <button style={tasto} title={bloccato ? 'Sblocca' : 'Blocca'} onPointerDown={e => e.stopPropagation()} onClick={() => onBlocco(!bloccato)}><Lucchetto aperto={!bloccato} /></button>
            ) : (
              <>
                <button style={tasto} title="Mostra o nascondi" onPointerDown={e => e.stopPropagation()} onClick={() => modifica(r.id, { nascosto: !r.nascosto })}>{r.nascosto ? '🚫' : '👁️'}</button>
                <button style={tasto} title="Elimina" onPointerDown={e => e.stopPropagation()} onClick={() => onChange(prev => prev.filter(v => v.id !== r.id))}>🗑️</button>
              </>
            )}
          </div>
        )
      })}

      {scelto && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
          <label>Opacità <input type="range" min="0.1" max="1" step="0.05" value={scelto.opacita} onChange={e => modifica(scelto.id, { opacita: Number(e.target.value) })} /></label>
          <button onClick={() => modifica(scelto.id, { rot: 0 })} style={{ padding: 6, borderRadius: 8, border: '1px solid #ddd', cursor: 'pointer', background: scelto.rot === 0 ? '#34C759' : '#fff', color: scelto.rot === 0 ? '#fff' : '#1c1c1e' }}>{scelto.rot === 0 ? '0° ✓ dritta' : `${scelto.rot}° → raddrizza`}</button>
          <button onClick={() => onSelect(null)} style={{ padding: 6, borderRadius: 8, border: 'none', background: '#007AFF', color: '#fff', cursor: 'pointer' }}>Fine</button>
        </div>
      )}
    </div>
  )
}

export async function disegnaLivelli(ctx, livelli, W, H) {
  for (const l of livelli.filter(v => !v.nascosto)) {
    const img = new Image()
    img.src = l.src
    await img.decode()
    ctx.save()
    ctx.globalAlpha = l.opacita
    ctx.translate(l.x * W, l.y * H)
    ctx.rotate((l.rot * Math.PI) / 180)
    ctx.drawImage(img, -l.w * W / 2, -l.w * W * l.aspect / 2, l.w * W, l.w * W * l.aspect)
    ctx.restore()
  }
}
