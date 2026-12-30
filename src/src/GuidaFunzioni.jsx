import { useEffect, useState, useRef } from 'react'
import { supabase } from './supabaseClient'
import './GuidaFunzioni.css'
import EditorGuida from './EditorGuida'

const FEATURE_SEPARATOR = '|||'

const COMMON_BUTTONS = [
  'Classifiche e Statistiche',
  'Editor Foto',
  'Disponibilità Weekend',
  'Calendario Accrediti',
  'Pannelli Vida',
  'Pannello Fonti',
  'Gestione Utenti',
  'Dispositivi Notifiche',
  'Indietro',
  'Accedi',
  'Salva',
  'Modifica',
  'Elimina',
  'Aggiungi',
  'Annulla',
  'Conferma',
  'Condividi',
  'Stampa',
  'Esporta',
  'Scarica',
  'Sincronizza',
  'Aggiorna',
  'Ricerca',
  'Filtra',
  'Apri'
]

const GUIDE_SECTIONS_DEFAULT = [
  {
    id: 'home',
    icon: '🏠',
    title: 'Home',
    subtitle: 'Panoramica e accessi rapidi',
    features: [
      'Accesso rapido a tutte le aree operative (Classifiche, Ritaglio, Disponibilità, Calendario).',
      'Widget evento imminente con informazioni sintetiche e stato generale.',
      'Pulsante guida (icona informazioni) per aprire questo pannello.'
    ]
  },
  {
    id: 'classifiche',
    icon: '🏆',
    title: 'Classifiche & Statistiche',
    subtitle: 'Gestione campionati e risultati',
    features: [
      'Creazione e modifica campionati/classifiche.',
      'Inserimento risultati GP, gestione punteggi, bonus e regole dedicate.',
      'Analisi statistiche, avanzamento stagione e viste riassuntive.'
    ]
  },
  {
    id: 'disponibilita',
    icon: '📅',
    title: 'Disponibilità Weekend',
    subtitle: 'Assegnazione articoli redazione',
    features: [
      'Gestione weekend con stato avanzamento e carico redattori.',
      'Aggiunta/modifica/eliminazione articoli per giorno e categoria.',
      'Sincronizzazione con template articoli per weekend futuri.'
    ]
  },
  {
    id: 'calendario',
    icon: '🪪',
    title: 'Calendario Accrediti',
    subtitle: 'Eventi e stato accrediti',
    features: [
      'Visualizzazione calendario eventi per campionato.',
      'Monitoraggio stato accrediti (da richiedere, richiesto, accettato).',
      'Notifiche e promemoria operativi legati agli eventi imminenti.'
    ]
  },
  {
    id: 'ritaglio',
    icon: '✂️',
    title: 'Editor Foto',
    subtitle: 'Ritaglio immagini rapido',
    features: [
      'Ritaglio immagini nel formato richiesto dalla redazione.',
      'Workflow rapido per preparazione asset grafici.',
      'Interfaccia focalizzata per operazioni veloci.'
    ]
  },
  {
    id: 'notifiche',
    icon: '🔔',
    title: 'Notifiche',
    subtitle: 'Push e aggiornamenti real-time',
    features: [
      'Ricezione notifiche push per attività e aggiornamenti importanti.',
      'Gestione dispositivi associati all\'utente.',
      'Aggiornamenti real-time su disponibilità e stato operativo.'
    ]
  }
]

function parseFeature(featureText = '') {
  const raw = String(featureText || '')
  let adminOnly = false
  let cleanedRaw = raw

  // Estrarre il flag [ADMIN]
  if (raw.startsWith('[ADMIN]')) {
    adminOnly = true
    cleanedRaw = raw.replace(/^\[ADMIN\]\s*/, '')
  }

  if (cleanedRaw.includes(FEATURE_SEPARATOR)) {
    const [title = '', ...rest] = cleanedRaw.split(FEATURE_SEPARATOR)
    return {
      title: title.trim(),
      description: rest.join(FEATURE_SEPARATOR).trim(),
      adminOnly
    }
  }

  const firstLine = cleanedRaw.split('\n')[0]?.trim() || ''
  const firstSentenceEnd = firstLine.indexOf('.')
  let fallbackTitle = firstSentenceEnd > 0 ? firstLine.slice(0, firstSentenceEnd + 1).trim() : firstLine
  if (!fallbackTitle) fallbackTitle = cleanedRaw.trim()
  if (fallbackTitle.length > 70) fallbackTitle = `${fallbackTitle.slice(0, 70)}...`
  return {
    title: fallbackTitle,
    description: cleanedRaw.trim(),
    adminOnly
  }
}

function serializeFeature(title = '', description = '', adminOnly = false) {
  const prefix = adminOnly ? '[ADMIN]' : ''
  return `${prefix}${String(title).trim()}${FEATURE_SEPARATOR}${String(description).trim()}`
}

function renderRichDescription(description = '', isAdmin = false) {
  let html = String(description || '')
  
  // Gestione paragrafi interi admin-only in formato testo
  if (!isAdmin) {
    html = html.replace(/\[ADMIN_PAR\]([\s\S]*?)\[\/ADMIN_PAR\]/g, '')
  } else {
    html = html.replace(/\[ADMIN_PAR\]([\s\S]*?)\[\/ADMIN_PAR\]/g, '$1')
  }
  
  // Se non admin, rimuovi il contenuto [ADMIN]...[/ADMIN]
  if (!isAdmin) {
    html = html.replace(/\[ADMIN\](.*?)\[\/ADMIN\]/g, '')
  } else {
    // Se admin, sostituisci i marker con span colorato per evidenziare
    html = html.replace(/\[ADMIN\](.*?)\[\/ADMIN\]/g, '<span style="background-color:#FEF3C7;padding:0 2px;border:1px solid #FCD34D;border-radius:2px;font-weight:600;color:#92400E;">$1</span>')
  }
  
  const tempDiv = document.createElement('div')
  tempDiv.innerHTML = html

  // Rimuovi blocchi marcati admin-only (paragrafi/foto) per utenti non admin
  if (!isAdmin) {
    tempDiv.querySelectorAll('[data-admin-only="true"]').forEach(el => el.remove())
  }

  const decodedHtml = tempDiv.innerHTML
  
  return (
    <div
      style={{
        fontSize: '14px',
        color: '#0F172A',
        lineHeight: 1.6,
        wordBreak: 'break-word'
      }}
      dangerouslySetInnerHTML={{ __html: decodedHtml }}
    />
  )
}

function GuidaFunzioni({ user, onClose }) {
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768)
  const [activeSectionId, setActiveSectionId] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [isEditMode, setIsEditMode] = useState(false)
  const [sections, setSections] = useState([])
  const [editingSection, setEditingSection] = useState(null)
  const [showAddSection, setShowAddSection] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [expandedFeatures, setExpandedFeatures] = useState([])
  const [editingFeatureIndex, setEditingFeatureIndex] = useState(null)

  const isAdmin = user?.ruolo === 'admin'

  const toggleFeature = (idx) => {
    setExpandedFeatures(prev => 
      prev.includes(idx) 
        ? prev.filter(i => i !== idx)
        : [...prev, idx]
    )
  }

  useEffect(() => {
    caricaSezioni()
  }, [])

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  async function caricaSezioni() {
    try {
      const { data, error } = await supabase
        .from('guida_sezioni')
        .select('*')
        .order('ordine', { ascending: true })

      if (error) {
        console.error('Errore caricamento sezioni:', error)
        setSections(GUIDE_SECTIONS_DEFAULT)
        setActiveSectionId(GUIDE_SECTIONS_DEFAULT[0].id)
        return
      }

      if (data && data.length > 0) {
        const sezioniCaricate = data.map(d => ({
          id: d.id,
          icon: d.icon,
          title: d.title,
          subtitle: d.subtitle,
          genitore: d.genitore || null,
          features: d.features || []
        }))
        setSections(sezioniCaricate)
        setActiveSectionId(prev => sezioniCaricate.some(x => x.id === prev) ? prev : sezioniCaricate[0].id)
      } else {
        await salvaSezioneDiDefault()
      }
    } catch (err) {
      console.error('Errore:', err)
      setSections(GUIDE_SECTIONS_DEFAULT)
      setActiveSectionId(GUIDE_SECTIONS_DEFAULT[0].id)
    }
  }

  async function salvaSezioneDiDefault() {
    try {
      const sezioniDaInserire = GUIDE_SECTIONS_DEFAULT.map((s, idx) => ({
        id: s.id,
        icon: s.icon,
        title: s.title,
        subtitle: s.subtitle,
        features: s.features,
        ordine: idx
      }))

      const { error } = await supabase
        .from('guida_sezioni')
        .insert(sezioniDaInserire)

      if (error) {
        console.error('Errore salvataggio sezioni default:', error)
      } else {
        setSections(GUIDE_SECTIONS_DEFAULT)
        setActiveSectionId(GUIDE_SECTIONS_DEFAULT[0].id)
      }
    } catch (err) {
      console.error('Errore:', err)
      setSections(GUIDE_SECTIONS_DEFAULT)
      setActiveSectionId(GUIDE_SECTIONS_DEFAULT[0].id)
    }
  }

  async function salvaSezione(sezione, options = {}) {
    const { closeForm = true, showSuccess = true } = options
    setIsSaving(true)
    let riuscito = false
    try {
      const { error } = await supabase
        .from('guida_sezioni')
        .upsert({
          id: sezione.id,
          icon: sezione.icon,
          title: sezione.title,
          subtitle: sezione.subtitle,
          features: sezione.features,
          genitore: sezione.genitore || null,
          ordine: sections.findIndex(s => s.id === sezione.id)
        })

      if (error) {
        console.error('Errore salvataggio sezione:', error)
        alert('Errore durante il salvataggio')
      } else {
        riuscito = true
        await caricaSezioni()
        if (closeForm) setEditingSection(null)
        if (showSuccess) alert('Sezione salvata con successo!')
      }
    } catch (err) {
      console.error('Errore:', err)
      alert('Errore durante il salvataggio')
    }
    setIsSaving(false)
    return riuscito
  }

  async function aggiungiNuovaSezione(nuovaSezione) {
    setIsSaving(true)
    try {
      const { error } = await supabase
        .from('guida_sezioni')
        .insert({
          id: nuovaSezione.id,
          icon: nuovaSezione.icon,
          title: nuovaSezione.title,
          subtitle: nuovaSezione.subtitle,
          features: nuovaSezione.features,
          genitore: nuovaSezione.genitore || null,
          ordine: sections.length
        })

      if (error) {
        console.error('Errore aggiunta sezione:', error)
        alert('Errore durante l\'aggiunta della sezione')
      } else {
        await caricaSezioni()
        setActiveSectionId(nuovaSezione.id)
        setShowAddSection(false)
        alert('Sezione aggiunta con successo!')
      }
    } catch (err) {
      console.error('Errore:', err)
      alert('Errore durante l\'aggiunta della sezione')
    }
    setIsSaving(false)
  }

  async function eliminaSezione(idSezione) {
    if (!confirm('Sei sicuro di voler eliminare questa sezione?')) return
    
    setIsSaving(true)
    try {
      const { error } = await supabase
        .from('guida_sezioni')
        .delete()
        .eq('id', idSezione)

      if (error) {
        console.error('Errore eliminazione sezione:', error)
        alert('Errore durante l\'eliminazione')
      } else {
        await supabase.from('guida_sezioni').update({ genitore: null }).eq('genitore', idSezione)
        setEditingSection(null)
        await caricaSezioni()
        alert('Sezione eliminata con successo!')
      }
    } catch (err) {
      console.error('Errore:', err)
      alert('Errore durante l\'eliminazione')
    }
    setIsSaving(false)
  }

  function spostaParagrafo(sez, indice, verso) {
    const features = [...sez.features]
    ;[features[indice], features[indice + verso]] = [features[indice + verso], features[indice]]
    setExpandedFeatures([])
    salvaSezione({ ...sez, features }, { closeForm: false, showSuccess: false })
  }

  const normalizedSearch = searchTerm.trim().toLowerCase()

  const filteredSections = sections.filter(section => {
    if (!normalizedSearch) return true

    const inTitle = section.title.toLowerCase().includes(normalizedSearch)
    const inSubtitle = section.subtitle.toLowerCase().includes(normalizedSearch)
    const inFeatures = section.features.some(feature => {
      const parsed = parseFeature(feature)
      return parsed.title.toLowerCase().includes(normalizedSearch) || parsed.description.toLowerCase().includes(normalizedSearch)
    })

    return inTitle || inSubtitle || inFeatures
  })

  useEffect(() => {
    if (!filteredSections.length) return
    if (!activeSectionId) {
      setActiveSectionId(filteredSections[0].id)
      return
    }
    const exists = filteredSections.some(section => section.id === activeSectionId)
    if (!exists) {
      setActiveSectionId(filteredSections[0].id)
    }
  }, [activeSectionId, filteredSections])

  useEffect(() => {
    setExpandedFeatures([])
    setEditingFeatureIndex(null)
  }, [activeSectionId])

  const activeSection = filteredSections.find(section => section.id === activeSectionId) || filteredSections[0]
  const vociDi = (sez) => sez.features
      .map((feature, originalIndex) => ({
        originalIndex,
        parsed: parseFeature(feature)
      }))
      .filter(item => {
        // Nascondi paragrafi adminOnly agli utenti non-admin
        if (item.parsed.adminOnly && !isAdmin) return false
        
        if (!normalizedSearch) return true
        return item.parsed.title.toLowerCase().includes(normalizedSearch) || item.parsed.description.toLowerCase().includes(normalizedSearch)
      })

  // Un solo livello: sezioni principali e, sotto ognuna, le sue sottosezioni
  const principali = sections.filter(x => !x.genitore || !sections.some(p => p.id === x.genitore))
  const figlie = (id) => sections.filter(x => x.genitore === id)
  const aperta = activeSection?.genitore || activeSection?.id
  const inElenco = principali.flatMap(p => {
    const sotto = figlie(p.id).filter(f => normalizedSearch ? filteredSections.includes(f) : p.id === aperta)
    return filteredSections.includes(p) || sotto.length ? [p, ...sotto] : []
  })
  const radice = sections.find(x => x.id === aperta) || activeSection
  const gruppo = radice ? [radice, ...figlie(radice.id)] : []
  const scegli = (id) => {
    if (id !== activeSectionId) { setActiveSectionId(id); setEditingFeatureIndex(null); setExpandedFeatures([]) }
    setTimeout(() => document.getElementById(`gf-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  if (showAddSection) {
    return <FormNuovaSezione 
      principali={principali}
      genitore={typeof showAddSection === 'string' ? showAddSection : null}
      onSave={aggiungiNuovaSezione}
      onCancel={() => setShowAddSection(false)}
      isSaving={isSaving}
      isMobile={isMobile}
    />
  }

  if (editingSection) {
    return <FormModificaSezione 
      principali={principali.filter(x => x.id !== editingSection.id)}
      haSottosezioni={figlie(editingSection.id).length > 0}
      section={editingSection}
      onSave={salvaSezione}
      onCancel={() => setEditingSection(null)}
      onDelete={() => eliminaSezione(editingSection.id)}
      isSaving={isSaving}
      isMobile={isMobile}
    />
  }

  return (
    <div
      className="gf-pagina"
    >
      <div className="gf-barra">
        <button className="page-back-button" onClick={onClose}>
          <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
          Indietro
        </button>

        {isAdmin && (
          <div style={{
            display: 'flex',
            gap: '10px',
            marginTop: isMobile ? '0' : '20px',
            flexWrap: isMobile ? 'wrap' : 'nowrap'
          }}>
            <button
              onClick={() => setIsEditMode(!isEditMode)}
              className={`gf-pill ${isEditMode ? 'rosso' : 'blu'}`}
            >
              {isEditMode ? 'Esci da Modifica' : 'Modifica'}
            </button>
            {isEditMode && (
              <button
                onClick={() => setShowAddSection(true)}
                className="gf-pill verde"
              >
                Aggiungi Sezione
              </button>
            )}
          </div>
        )}
      </div>

      <div
        className="gf-corpo"
      >
        <aside
          className="gf-lato"
        >
          <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '10px', fontWeight: 700 }}>
            GUIDA FUNZIONI {isEditMode && <span style={{color: '#FF3B30'}}>(MODALITÀ MODIFICA)</span>}
          </div>

          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cerca sezione o funzione..."
            className="gf-cerca"
          />

          <div
            style={{
              display: 'flex',
              flexDirection: isMobile ? 'row' : 'column',
              gap: '8px',
              overflowX: isMobile ? 'auto' : 'visible',
              paddingBottom: isMobile ? '6px' : 0
            }}
          >
            {inElenco.map(section => {
              const isActive = section.id === activeSectionId
              return (
                <div key={section.id} className={principali.includes(section) ? '' : 'gf-figlia'}>
                  <button
                    onClick={() => scegli(section.id)}
                    className={`gf-voce ${isActive ? 'attiva' : ''}`}
                  >
                    <div className="gf-voce-titolo">
                      <span className="gf-icona">{section.icon}</span>
                      <span>{section.title}</span>
                    </div>
                    <div className="gf-voce-sotto">{section.subtitle}</div>
                  </button>
                </div>
              )
            })}
          </div>

          {filteredSections.length === 0 && (
            <div style={{ fontSize: '12px', color: '#64748B', marginTop: '6px' }}>
              Nessun risultato trovato.
            </div>
          )}
        </aside>

        <main className="gf-contenuto">
          {!activeSection ? (
            <div style={{ color: '#64748B', fontSize: '15px' }}>
              Nessuna sezione da mostrare. Prova a modificare la ricerca.
            </div>
          ) : (
            <>
              {gruppo.map(sez => (
                <section key={sez.id} id={`gf-${sez.id}`} className="gf-blocco">
              <div className="gf-testata">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="gf-icona grande">{sez.icon}</span>
                  <div>
                    <h2 style={{ margin: 0, color: '#0F172A', fontSize: '24px' }}>{sez.title}</h2>
                    <p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '14px' }}>{sez.subtitle}</p>
                  </div>
                </div>
                {isEditMode && (
                  <div className="gf-azioni">
                    <button type="button" className="gf-btn" onClick={() => setEditingSection(sez)}>Modifica sezione</button>
                    {!sez.genitore && <button type="button" className="gf-btn" onClick={() => setShowAddSection(sez.id)}>+ Sottosezione</button>}
                    <button type="button" className="gf-btn pieno" onClick={() => setEditingFeatureIndex(`${sez.id}:nuovo`)} disabled={editingFeatureIndex !== null}>+ Nuovo paragrafo</button>
                  </div>
                )}
              </div>

              <div style={{ marginTop: '18px', display: 'grid', gap: '10px' }}>
                {vociDi(sez).map((featureItem) => {
                  const chiave = `${sez.id}:${featureItem.originalIndex}`
                  const isExpanded = expandedFeatures.includes(chiave)
                  const isEditingThis = editingFeatureIndex === chiave

                  return (
                    <div
                      key={featureItem.originalIndex}
                      onClick={() => !isEditingThis && toggleFeature(chiave)}
                      className={`gf-scheda ${featureItem.parsed.adminOnly ? 'admin' : ''} ${isExpanded ? 'aperta' : ''} ${isEditingThis ? 'in-modifica' : ''}`}
                    >
                      {isEditingThis ? (
                        <EditorGuida
                          titolo={featureItem.parsed.title}
                          contenuto={featureItem.parsed.description}
                          adminOnly={featureItem.parsed.adminOnly}
                          isMobile={isMobile}
                          salvando={isSaving}
                          onSalva={(titolo, html, soloAdmin) => salvaSezione(
                            { ...sez, features: sez.features.map((f, idx) =>
                              idx === featureItem.originalIndex ? serializeFeature(titolo, html, soloAdmin) : f) },
                            { closeForm: false, showSuccess: false }
                          )}
                          onChiudi={() => setEditingFeatureIndex(null)}
                        />
                      ) : (
                        <>
                          <div className="gf-riga">
                            <span className="gf-nome">{featureItem.parsed.title || 'Senza titolo'}</span>
                            {featureItem.parsed.adminOnly && isEditMode && <span className="gf-badge">Solo admin</span>}
                            <span className="gf-freccia" aria-hidden="true">⌄</span>
                          </div>
                          {isExpanded && <div className="gf-testo">{renderRichDescription(featureItem.parsed.description, isAdmin)}</div>}
                          {isEditMode && (
                            <div className="gf-azioni sotto" onClick={e => e.stopPropagation()}>
                              <button type="button" className="gf-btn pieno" disabled={editingFeatureIndex !== null}
                                onClick={() => setEditingFeatureIndex(chiave)}>Modifica</button>
                              <button type="button" className="gf-btn" disabled={featureItem.originalIndex === 0 || editingFeatureIndex !== null}
                                onClick={() => spostaParagrafo(sez, featureItem.originalIndex, -1)}>↑ Su</button>
                              <button type="button" className="gf-btn" disabled={featureItem.originalIndex === sez.features.length - 1 || editingFeatureIndex !== null}
                                onClick={() => spostaParagrafo(sez, featureItem.originalIndex, 1)}>↓ Giù</button>
                              <button type="button" className="gf-btn rosso" disabled={editingFeatureIndex !== null}
                                onClick={() => {
                                  if (window.confirm('Eliminare questo paragrafo?')) {
                                    salvaSezione({ ...sez, features: sez.features.filter((_, idx) => idx !== featureItem.originalIndex) }, { closeForm: false, showSuccess: false })
                                  }
                                }}>Elimina</button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )
                })}
              </div>

              {isEditMode && editingFeatureIndex === `${sez.id}:nuovo` && (
                <div className="gf-scheda in-modifica" style={{ marginTop: 10 }} ref={el => { if (el && !el.dataset.visto) { el.dataset.visto = '1'; el.scrollIntoView({ behavior: 'smooth', block: 'start' }) } }}>
                  <EditorGuida
                    titolo="" contenuto="" adminOnly={false} isMobile={isMobile} salvando={isSaving}
                    onSalva={async (titolo, html, soloAdmin) => {
                      const indice = sez.features.length
                      const ok = await salvaSezione(
                        { ...sez, features: [...sez.features, serializeFeature(titolo, html, soloAdmin)] },
                        { closeForm: false, showSuccess: false })
                      if (ok) { setExpandedFeatures(prev => [...prev, `${sez.id}:${indice}`]); setEditingFeatureIndex(null) }
                      return ok
                    }}
                    onChiudi={() => setEditingFeatureIndex(null)}
                  />
                </div>
              )}
                </section>
              ))}
            </>
          )}
        </main>
      </div>
    </div>
  )
}

const ICONE = ['🏠', '🏆', '📅', '🪪', '✂️', '🔔', '📄', '⚙️', '📊', '💬', '🔍', '📱', '🖼️', '📝', '🎯', '🚀', '💡', '🎨', '📈', '🔧', '🏎️', '⚡', '✅']

function FormSezione({ iniziale, titoloPagina, principali = [], haSottosezioni, onSave, onCancel, onDelete, isSaving }) {
  const [dati, setDati] = useState(iniziale)
  const cambia = (campo, valore) => setDati(prev => ({ ...prev, [campo]: valore }))

  const salva = () => {
    const titolo = dati.title.trim()
    const sottotitolo = dati.subtitle.trim()
    if (!titolo || !sottotitolo) return alert('Compila titolo e sottotitolo')
    // per le sezioni nuove il codice interno si ricava dal titolo
    const id = dati.id || `${titolo.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`
    onSave({ id, icon: dati.icon, title: titolo, subtitle: sottotitolo, genitore: dati.genitore || null, features: dati.features || [] })
  }

  return (
    <div className="gf-pagina">
      <div className="gf-modulo">
        <h2>{titoloPagina}</h2>
        <div className="gf-anteprima">
          <span className="gf-icona grande">{dati.icon}</span>
          <div><strong>{dati.title || 'Titolo'}</strong><small>{dati.subtitle || 'Sottotitolo'}</small></div>
        </div>
        <label>Titolo<input value={dati.title} onChange={e => cambia('title', e.target.value)} /></label>
        <label>Sottotitolo<input value={dati.subtitle} onChange={e => cambia('subtitle', e.target.value)} /></label>
        <label>Si trova dentro
          <select value={dati.genitore || ''} disabled={haSottosezioni} onChange={e => cambia('genitore', e.target.value || null)}>
            <option value="">Nessuna (sezione principale)</option>
            {principali.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </label>
        <span className="gf-etichetta">Icona</span>
        <div className="gf-icone">
          {ICONE.map(icona => (
            <button type="button" key={icona} className={dati.icon === icona ? 'scelta' : ''} aria-pressed={dati.icon === icona}
              onClick={() => cambia('icon', icona)}>{icona}</button>
          ))}
        </div>
        <div className="gf-azioni fondo">
          {onDelete && <button type="button" className="gf-btn rosso a-sinistra" onClick={onDelete} disabled={isSaving}>Elimina sezione</button>}
          <button type="button" className="gf-btn" onClick={onCancel} disabled={isSaving}>Annulla</button>
          <button type="button" className="gf-btn pieno" onClick={salva} disabled={isSaving}>{isSaving ? 'Salvo…' : 'Salva'}</button>
        </div>
      </div>
    </div>
  )
}

function FormModificaSezione({ section, ...props }) {
  return <FormSezione {...props} iniziale={section} titoloPagina="Modifica sezione" />
}

function FormNuovaSezione({ genitore, ...props }) {
  return <FormSezione {...props} iniziale={{ id: '', icon: '📄', title: '', subtitle: '', genitore, features: [] }} titoloPagina={genitore ? 'Nuova sottosezione' : 'Nuova sezione'} />
}

export default GuidaFunzioni