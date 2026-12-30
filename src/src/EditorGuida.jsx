import { useEffect, useRef, useState } from 'react'
import FotoGuidaFunzioniSelector from './FotoGuidaFunzioniSelector'

const COLORI = ['#0F172A', '#DC2626', '#2563EB', '#16A34A', '#CA8A04', '#EA580C', '#9333EA']

const stileFoto = (layout, isMobile) => {
  if (layout === 'full') return 'display:block; float:none; clear:both; width:100%; max-width:1200px; aspect-ratio:1200/729; height:auto; object-fit:cover; border-radius:10px; margin:0 auto 18px auto;'
  const larghezza = isMobile ? 'min(42vw, 150px)' : 'min(36vw, 240px)'
  const margine = layout === 'right' ? '0 0 12px 12px' : '0 12px 12px 0'
  return `float:${layout === 'right' ? 'right' : 'left'}; width:${larghezza}; max-width:100%; height:auto; border-radius:8px; margin:${margine};`
}

// Converte il contenuto salvato (HTML o vecchio testo con codici) in HTML modificabile
function preparaHtml(grezzo) {
  let html = String(grezzo || '')
  if (!/<[a-z][^>]*>/i.test(html)) {
    html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('')
  }
  html = html
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[(RED|BLUE|GREEN|YELLOW|ORANGE|PURPLE)\](.*?)\[\/\1\]/g, (_, c, t) =>
      `<span style="color:${COLORI[['RED', 'BLUE', 'GREEN', 'YELLOW', 'ORANGE', 'PURPLE'].indexOf(c) + 1]}">${t}</span>`)
  const box = document.createElement('div')
  box.innerHTML = html
  box.querySelectorAll('p').forEach(p => {
    if (/\[ADMIN_PAR\]/.test(p.innerHTML)) {
      p.setAttribute('data-admin-only', 'true')
      p.innerHTML = p.innerHTML.replace(/\[\/?ADMIN_PAR\]/g, '')
    }
  })
  box.querySelectorAll('div[style*="clear:both"]:empty, div[style*="clear: both"]:empty').forEach(d => d.remove())
  return box.innerHTML || '<p><br></p>'
}

export default function EditorGuida({ titolo, contenuto, adminOnly, isMobile, salvando, onSalva, onChiudi }) {
  const area = useRef(null)
  const cursore = useRef(null)
  const [nuovoTitolo, setNuovoTitolo] = useState(titolo)
  const [soloAdmin, setSoloAdmin] = useState(adminOnly)
  const [foto, setFoto] = useState(null) // foto selezionata
  const [modificato, setModificato] = useState(false)
  const [salvato, setSalvato] = useState(false)

  const cambiato = () => { setModificato(true); setSalvato(false) }

  useEffect(() => {
    area.current.innerHTML = preparaHtml(contenuto)
    document.execCommand('defaultParagraphSeparator', false, 'p')
    const ricorda = () => {
      const sel = window.getSelection()
      if (sel.rangeCount && area.current?.contains(sel.anchorNode)) cursore.current = sel.getRangeAt(0).cloneRange()
    }
    document.addEventListener('selectionchange', ricorda)
    return () => document.removeEventListener('selectionchange', ricorda)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Blocco di primo livello in cui si trova il cursore
  const bloccoCorrente = () => {
    let nodo = cursore.current?.startContainer
    while (nodo && nodo.parentNode !== area.current) nodo = nodo.parentNode
    return nodo
  }

  const comando = (nome, valore = null) => {
    area.current.focus()
    document.execCommand('styleWithCSS', false, nome === 'foreColor')
    document.execCommand(nome, false, valore)
    cambiato()
  }

  const paragrafoAdmin = () => {
    let blocco = bloccoCorrente()
    if (!blocco) return alert('Tocca prima il paragrafo')
    if (blocco.nodeType === 3) {
      const p = document.createElement('p')
      blocco.replaceWith(p)
      p.appendChild(blocco)
      blocco = p
    }
    blocco.toggleAttribute('data-admin-only')
    if (blocco.hasAttribute('data-admin-only')) blocco.setAttribute('data-admin-only', 'true')
    cambiato()
  }

  const aggiungiFoto = (src) => {
    const img = document.createElement('img')
    img.src = src
    img.alt = 'Foto'
    img.dataset.layout = 'full'
    img.style.cssText = stileFoto('full', isMobile)
    const blocco = bloccoCorrente()
    if (blocco) blocco.after(img)
    else area.current.appendChild(img)
    if (!img.nextSibling) img.insertAdjacentHTML('afterend', '<p><br></p>')
    scegli(img)
    cambiato()
  }

  const scegli = (img) => {
    area.current.querySelectorAll('img.scelta').forEach(i => i.classList.remove('scelta'))
    img?.classList.add('scelta')
    setFoto(img ? { el: img, layout: img.dataset.layout || 'left', admin: img.dataset.adminOnly === 'true' } : null)
  }

  const modificaFoto = (azione) => {
    const img = foto.el
    if (['left', 'right', 'full'].includes(azione)) {
      img.dataset.layout = azione
      img.style.cssText = stileFoto(azione, isMobile)
    }
    if (azione === 'su' && img.previousElementSibling) img.previousElementSibling.before(img)
    if (azione === 'giu' && img.nextElementSibling) img.nextElementSibling.after(img)
    if (azione === 'admin') {
      if (img.dataset.adminOnly) delete img.dataset.adminOnly
      else img.dataset.adminOnly = 'true'
    }
    if (azione === 'rimuovi') img.remove()
    scegli(azione === 'rimuovi' ? null : img)
    cambiato()
  }

  const salva = async () => {
    const copia = area.current.cloneNode(true)
    copia.querySelectorAll('img').forEach(i => i.removeAttribute('class'))
    if (!nuovoTitolo.trim() || (!copia.textContent.trim() && !copia.querySelector('img'))) return alert('Titolo e testo sono obbligatori')
    const ok = await onSalva(nuovoTitolo, `${copia.innerHTML}<div style="clear:both;"></div>`, soloAdmin)
    if (ok) { setModificato(false); setSalvato(true) }
  }

  const chiudi = () => {
    if (!modificato || window.confirm('Ci sono modifiche non salvate. Chiudere lo stesso?')) onChiudi()
  }

  // onMouseDown con preventDefault: la selezione del testo non si perde
  const tasto = (etichetta, titoloTasto, azione, attivo) => (
    <button type="button" key={titoloTasto} title={titoloTasto} aria-label={titoloTasto} className={`ed-tasto ${attivo ? 'attivo' : ''}`}
      onMouseDown={e => e.preventDefault()} onClick={azione}>{etichetta}</button>
  )

  return (
    <div className="ed" onClick={e => e.stopPropagation()}>
      <input className="ed-titolo" value={nuovoTitolo} placeholder="Titolo del paragrafo"
        onChange={e => { setNuovoTitolo(e.target.value); cambiato() }} />

      <div className="ed-barra">
        <div className="ed-gruppo">
          {tasto(<b>G</b>, 'Grassetto', () => comando('bold'))}
          {tasto(<i>C</i>, 'Corsivo', () => comando('italic'))}
          {tasto(<u>S</u>, 'Sottolineato', () => comando('underline'))}
        </div>
        <div className="ed-gruppo">
          {tasto('Sottotitolo', 'Sottotitolo', () => comando('formatBlock', 'h3'))}
          {tasto('Normale', 'Testo normale', () => comando('formatBlock', 'p'))}
          {tasto('• Elenco', 'Elenco puntato', () => comando('insertUnorderedList'))}
          {tasto('1. Elenco', 'Elenco numerato', () => comando('insertOrderedList'))}
        </div>
        <div className="ed-gruppo">
          {COLORI.map(c => tasto(<span className="ed-colore" style={{ background: c }} />, `Colore ${c}`, () => comando('foreColor', c)))}
        </div>
        <div className="ed-gruppo">
          {tasto('↶ Annulla', 'Annulla ultima modifica', () => comando('undo'))}
          {tasto('↷ Ripeti', 'Ripeti', () => comando('redo'))}
          {tasto('Togli stile', 'Togli formattazione', () => comando('removeFormat'))}
          {tasto('🔒 Solo admin', 'Rendi questo paragrafo visibile solo agli admin', paragrafoAdmin)}
        </div>
      </div>

      {foto && (
        <div className="ed-barra foto">
          <span>Foto:</span>
          {tasto('Sinistra', 'Foto a sinistra', () => modificaFoto('left'), foto.layout === 'left')}
          {tasto('Grande', 'Foto a tutta larghezza', () => modificaFoto('full'), foto.layout === 'full')}
          {tasto('Destra', 'Foto a destra', () => modificaFoto('right'), foto.layout === 'right')}
          {tasto('↑', 'Sposta su', () => modificaFoto('su'))}
          {tasto('↓', 'Sposta giù', () => modificaFoto('giu'))}
          {tasto('🔒 Solo admin', 'Foto solo admin', () => modificaFoto('admin'), foto.admin)}
          {tasto('Rimuovi', 'Rimuovi foto', () => modificaFoto('rimuovi'))}
        </div>
      )}

      <div ref={area} className="ed-area" contentEditable suppressContentEditableWarning
        onInput={cambiato}
        onClick={e => scegli(e.target.tagName === 'IMG' ? e.target : null)}
        onPaste={e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')) }}
        onDrop={e => e.preventDefault()} />

      <FotoGuidaFunzioniSelector onSelect={aggiungiFoto} />

      <label className="ed-admin">
        <input type="checkbox" checked={soloAdmin} onChange={e => { setSoloAdmin(e.target.checked); cambiato() }} />
        Tutta la scheda visibile solo agli admin
      </label>

      <div className="ed-azioni">
        <span>{salvato ? '✓ Salvato' : modificato ? 'Modifiche non salvate' : ''}</span>
        <button type="button" className="gf-pill grigio" onClick={chiudi}>Chiudi</button>
        <button type="button" className="gf-pill blu" onClick={salva} disabled={salvando}>{salvando ? 'Salvo…' : 'Salva'}</button>
      </div>
    </div>
  )
}
