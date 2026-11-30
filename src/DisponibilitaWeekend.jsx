import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'
import AlertSVG from './assets/alert.svg'
import html2canvas from 'html2canvas'

// ===== MAPPING UTENTE → REDATTORE =====
const UTENTE_TO_REDATTORE = {
  'gcianci': 'Giuseppe',
  'dmuscarella': 'Daniele',
  'msassara': 'Marco',
  'aciancola': 'Alessio',
  'pmanzoni': 'Prisca',
  'fparascandolo': 'Fabrizio',
  'vcaravella': 'Valeria',
  'mluraghi': 'Martina',
  'fdelfini': 'Flavia',
  'nmaruzzo': 'Nicole',
  'sderamo': 'Sofia',
  'vcancelliere': 'Veronica',
  'avalerioti': 'Alessia',
  'mdelia': 'Mattia'
}

// ===== MAPPING REDATTORE → UTENTE (inversa, per inviare notifiche all'username giusto) =====
const REDATTORE_TO_UTENTE = Object.fromEntries(
  Object.entries(UTENTE_TO_REDATTORE).map(([username, nome]) => [nome, username])
)

// ===== COSTANTI =====
const GIORNI_WEEKEND = [
  { id: 'giovedi', nome: 'Giovedì', emoji: '🔵', colore: 'rgba(0, 122, 255, 0.3)' },
  { id: 'venerdi', nome: 'Venerdì', emoji: '🟢', colore: 'rgba(52, 199, 89, 0.3)' },
  { id: 'sabato', nome: 'Sabato', emoji: '🟠', colore: 'rgba(255, 149, 0, 0.3)' },
  { id: 'domenica', nome: 'Domenica', emoji: '🔴', colore: 'rgba(255, 59, 48, 0.3)' }
]

const CATEGORIE = [
  { id: 'live', nome: '🏁 Live Coverage' },
  { id: 'analisi', nome: '📊 Analisi' },
  { id: 'sintesi', nome: '📝 Sintesi' },
  { id: 'dichiarazioni', nome: '💬 Dichiarazioni' },
  { id: 'news', nome: '📰 News' },
  { id: 'social', nome: '🎙️ Social & Paddock' },
  { id: 'tecnico', nome: '⚖️ FIA & Tecnico' },
  { id: 'opinioni', nome: '✍️ Opinioni' }
]

// ===== HELPER: formatta intervallo date weekend in gg/mm/aaaa =====
function formattaDataIt(dataIso) {
  if (!dataIso) return ''
  const [anno, mese, giorno] = String(dataIso).split('-')
  if (!anno || !mese || !giorno) return dataIso
  return `${giorno}/${mese}/${anno}`
}
function formattaIntervalloData(weekend) {
  if (weekend?.data_inizio && weekend?.data_fine) {
    return `${formattaDataIt(weekend.data_inizio)} - ${formattaDataIt(weekend.data_fine)}`
  }
  if (weekend?.data && weekend.data.includes(' - ')) {
    return weekend.data.split(' - ').map(formattaDataIt).join(' - ')
  }
  return weekend?.data || ''
}

const TEMPLATE_ARTICOLI = [
  { titolo: 'Dichiarazioni piloti/TP', categoria: 'dichiarazioni', giorno: 'giovedi' },
  { titolo: 'Analisi Brembo - Immagini circuito', categoria: 'tecnico', giorno: 'giovedi' },
  { titolo: 'Live PL1', categoria: 'live', giorno: 'venerdi' },
  { titolo: 'Live PL2', categoria: 'live', giorno: 'venerdi' },
  { titolo: 'Analisi telemetria', categoria: 'analisi', giorno: 'venerdi' },
  { titolo: 'Analisi passo gara', categoria: 'analisi', giorno: 'venerdi' },
  { titolo: 'Analisi/commento', categoria: 'analisi', giorno: 'venerdi' },
  { titolo: 'Sintesi PL1', categoria: 'sintesi', giorno: 'venerdi' },
  { titolo: 'Sintesi PL2', categoria: 'sintesi', giorno: 'venerdi' },
  { titolo: 'Dichiarazioni piloti/TP post PL1', categoria: 'dichiarazioni', giorno: 'venerdi' },
  { titolo: 'Dichiarazioni piloti/TP post PL2', categoria: 'dichiarazioni', giorno: 'venerdi' },
  { titolo: 'News durante PL1', categoria: 'news', giorno: 'venerdi' },
  { titolo: 'News durante PL2', categoria: 'news', giorno: 'venerdi' },
  { titolo: 'Investigazioni e decisioni FIA', categoria: 'tecnico', giorno: 'venerdi' },
  { titolo: 'Bookmakers', categoria: 'tecnico', giorno: 'venerdi' },
  { titolo: 'Tabella parti usate', categoria: 'tecnico', giorno: 'venerdi' },
  { titolo: 'Live PL3', categoria: 'live', giorno: 'sabato' },
  { titolo: 'Live Qualifiche', categoria: 'live', giorno: 'sabato' },
  { titolo: 'Analisi telemetria qualifiche', categoria: 'analisi', giorno: 'sabato' },
  { titolo: 'Analisi strategie qualifiche', categoria: 'analisi', giorno: 'sabato' },
  { titolo: 'Griglia di partenza', categoria: 'tecnico', giorno: 'sabato' },
  { titolo: 'Sintesi PL3', categoria: 'sintesi', giorno: 'sabato' },
  { titolo: 'Sintesi Qualifica', categoria: 'sintesi', giorno: 'sabato' },
  { titolo: 'Dichiarazioni piloti/TP post PL3', categoria: 'dichiarazioni', giorno: 'sabato' },
  { titolo: 'Dichiarazioni piloti/TP post Qualifiche', categoria: 'dichiarazioni', giorno: 'sabato' },
  { titolo: 'News durante PL3', categoria: 'news', giorno: 'sabato' },
  { titolo: 'News durante Qualifiche', categoria: 'news', giorno: 'sabato' },
  { titolo: 'Investigazioni e decisioni FIA', categoria: 'tecnico', giorno: 'sabato' },
  { titolo: 'Aggiornamenti ufficiali scuderie', categoria: 'tecnico', giorno: 'sabato' },
  { titolo: 'Paddock Live (Vanzini/Bobbi/Capelli/Gene)', categoria: 'social', giorno: 'sabato' },
  { titolo: 'Social (Valsecchi/Vanzini/Bobbi)', categoria: 'social', giorno: 'sabato' },
  { titolo: 'Live Gara', categoria: 'live', giorno: 'domenica' },
  { titolo: 'Analisi strategie', categoria: 'analisi', giorno: 'domenica' },
  { titolo: 'Analisi telemetria', categoria: 'analisi', giorno: 'domenica' },
  { titolo: 'Analisi/commento', categoria: 'analisi', giorno: 'domenica' },
  { titolo: 'Sintesi gara', categoria: 'sintesi', giorno: 'domenica' },
  { titolo: 'Dichiarazioni podio P1', categoria: 'dichiarazioni', giorno: 'domenica' },
  { titolo: 'Dichiarazioni podio P2', categoria: 'dichiarazioni', giorno: 'domenica' },
  { titolo: 'Dichiarazioni podio P3', categoria: 'dichiarazioni', giorno: 'domenica' },
  { titolo: 'Dichiarazioni piloti/TP post gara', categoria: 'dichiarazioni', giorno: 'domenica' },
  { titolo: 'News durante gara', categoria: 'news', giorno: 'domenica' },
  { titolo: 'News classifiche aggiornate', categoria: 'news', giorno: 'domenica' },
  { titolo: 'Investigazioni e decisioni FIA', categoria: 'tecnico', giorno: 'domenica' },
  { titolo: 'Race Anatomy', categoria: 'tecnico', giorno: 'domenica' },
  { titolo: 'Paddock Live (Vanzini/Bobbi/Capelli/Gene)', categoria: 'social', giorno: 'domenica' },
  { titolo: 'Social (Valsecchi/Vanzini/Bobbi/Capelli/Gene)', categoria: 'social', giorno: 'domenica' },
  { titolo: 'Opinioni blog (Turrini/Zapelloni/Mazzola)', categoria: 'opinioni', giorno: 'domenica' }
]

const REDATTORI_DEFAULT = [
  'Alessia', 'Alessio', 'Daniele', 'Fabrizio', 'Flavia', 'Giuseppe', 
  'Marco', 'Martina', 'Mattia', 'Nicole', 'Prisca', 'Sofia', 'Valeria'
]

// ===== UTILITY FUNCTIONS =====
function renderTextWithBold(text, ranges) {
  if (!ranges || ranges.length === 0) {
    return <span>{text}</span>
  }

  const parts = []
  let lastIndex = 0

  ranges.sort((a, b) => a.start - b.start).forEach(range => {
    if (range.start > lastIndex) {
      parts.push(<span key={`text-${lastIndex}`}>{text.substring(lastIndex, range.start)}</span>)
    }
    parts.push(<strong key={`bold-${range.start}`}>{text.substring(range.start, range.end)}</strong>)
    lastIndex = range.end
  })

  if (lastIndex < text.length) {
    parts.push(<span key={`text-${lastIndex}`}>{text.substring(lastIndex)}</span>)
  }

  return <>{parts}</>
}

function getWordsFromText(text) {
  const words = []
  let currentWord = ''
  
  for (let char of text) {
    if (/[a-zA-Z0-9àèéìòùÀÈÉÌÒÙ]/.test(char)) {
      currentWord += char
    } else {
      if (currentWord) {
        words.push(currentWord)
        currentWord = ''
      }
    }
  }
  if (currentWord) words.push(currentWord)
  
  return [...new Set(words)]
}

// ===== COMPONENTE PRINCIPALE =====
export default function DisponibilitaWeekend({ utenteCorrente, onClose, onNotificheChange, categoria }) {
    // Forza reload notifiche su evento custom (invisibile all'utente)
    useEffect(() => {
      const reload = () => {
        console.log('[EVENT] Ricarica notifiche triggered');
        caricaNotifiche();
      };
      window.addEventListener('ricarica-notifiche', reload);
      window.addEventListener('notificheDisponibilitaAggiornate', reload);
      return () => {
        window.removeEventListener('ricarica-notifiche', reload);
        window.removeEventListener('notificheDisponibilitaAggiornate', reload);
      };
    }, []);
  // Ref per sincronizzare sempre l'utente corrente
  const utenteRef = useRef(utenteCorrente)
  useEffect(() => { utenteRef.current = utenteCorrente }, [utenteCorrente])
  const [weekends, setWeekends] = useState([])
  const [loading, setLoading] = useState(true)
  const [showNuovo, setShowNuovo] = useState(false)
  const [modalitaModifica, setModalitaModifica] = useState(false)
  const [notifiche, setNotifiche] = useState([])
  const [showNotifiche, setShowNotifiche] = useState(false)
  const [notificheKey, setNotificheKey] = useState(0) // Forza re-render modale
  const [notificheAggiornate, setNotificheAggiornate] = useState(false) // Feedback visivo
  const [categorie, setCategorie] = useState([])
  const [windowWidth, setWindowWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1000)
  
  const isAdmin = utenteCorrente?.ruolo === 'admin'
  const isMobile = windowWidth <= 768
  // Prima prova nome_redattore dal DB, poi mapping statico (legacy), poi nomeCompleto, poi nome
  const nomeRedattore = utenteCorrente?.nome_redattore || UTENTE_TO_REDATTORE[utenteCorrente?.username] || utenteCorrente?.nomeCompleto || utenteCorrente?.nome || ''

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    document.title = categoria ? `FWM - Disponibilità ${categoria.nome}` : "FWM - Disponibilità Weekend"
  }, [categoria])

  useEffect(() => {
    caricaWeekends()
    caricaCategorie()
    caricaNotifiche()
  }, [])

  useEffect(() => {
    // REALTIME SUBSCRIPTION per notifiche (unica e stabile)
    const channel = supabase
      .channel('notifiche_disponibilita_changes')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'notifiche_disponibilita'
      }, (payload) => {
        console.log('%c[NOTIFICHE][REALTIME] Cambiamento ricevuto:', 'background: #34C759; color: white; font-size: 16px', payload)
        console.log('%c[NOTIFICHE][REALTIME] Username attuale:', 'background: #34C759; color: white; font-size: 16px', utenteRef.current?.username)
        caricaNotifiche()
        if (onNotificheChange) onNotificheChange()
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'articoli'
      }, (payload) => {
        console.log('%c[ARTICOLI][REALTIME] Cambiamento articoli ricevuto:', 'background: #FF9500; color: white; font-size: 16px', payload)
        caricaWeekends()
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'weekend'
      }, (payload) => {
        console.log('%c[WEEKEND][REALTIME] Cambiamento weekend ricevuto:', 'background: #5856D6; color: white; font-size: 16px', payload)
        caricaWeekends()
      })
      .subscribe((status) => {
        // Se il canale (ri)parte o cade, riallinea i dati: evita di restare "indietro" dopo una disconnessione
        if (status === 'SUBSCRIBED') {
          caricaWeekends()
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          console.warn('[REALTIME] Canale disponibilità:', status)
        }
      })
    // Su desktop il browser sospende/rallenta le schede in background: al ritorno ricarica i dati
    const risincronizza = () => {
      if (document.visibilityState === 'visible') caricaWeekends()
    }
    document.addEventListener('visibilitychange', risincronizza)
    window.addEventListener('focus', risincronizza)
    window.addEventListener('online', risincronizza)
    const timerLista = setInterval(risincronizza, 15000)
    return () => {
      clearInterval(timerLista)
      document.removeEventListener('visibilitychange', risincronizza)
      window.removeEventListener('focus', risincronizza)
      window.removeEventListener('online', risincronizza)
      supabase.removeChannel(channel)
    }
  }, [])

  async function caricaCategorie() {
    const { data } = await supabase
      .from('categorie_weekend')
      .select('*')
      .order('created_at', { ascending: true })
    setCategorie(Array.isArray(data) ? data : [])
  }

  async function caricaWeekends() {
    let query = supabase
      .from('weekend')
      .select(`*, articoli:articoli(*)`)
      .order('data_creazione', { ascending: false })
    // Filtra per categoria se specificata
    if (categoria?.id) {
      query = query.eq('categoria_id', categoria.id)
    }
    const { data, error } = await query
    if (error) {
      console.error('Errore caricamento:', error)
      setLoading(false)
      return
    }
    setWeekends(Array.isArray(data) ? data : [])
    setLoading(false)
  }

  async function eliminaWeekend(id) {
    const { error } = await supabase.from('weekend').delete().eq('id', id)
    if (error) {
      console.error('Errore eliminazione weekend:', error)
      return
    }
    caricaWeekends()
  }

  async function caricaNotifiche() {
    try {
      const username = utenteRef.current?.username;
      if (!username) return;
      const { data: tutteNotifiche } = await supabase
        .from('notifiche_disponibilita')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50)
      const { data: lette } = await supabase
        .from('notifiche_disponibilita_lette')
        .select('notifica_id')
        .eq('username', username)
      const idsLette = new Set((lette || []).map(l => l.notifica_id))
      const notificheConStato = (tutteNotifiche || []).map(n => ({ 
        ...n, 
        letta: idsLette.has(n.id) 
      }))
      const nonLette = notificheConStato.filter(n => !n.letta)
      setNotifiche(notificheConStato)
      setNotificheKey(k => k + 1) // Cambia chiave per forzare re-render modale
      setNotificheAggiornate(true)
      setTimeout(() => setNotificheAggiornate(false), 2000)
      console.log('[DEBUG caricaNotifiche] Notifiche aggiornate:', notificheConStato)
      console.log('[DEBUG caricaNotifiche] Notifiche NON lette:', nonLette.map(n => n.id))
      if (onNotificheChange) {
        console.log('🔄 DEBUG: Chiamo onNotificheChange per aggiornare Home')
        onNotificheChange()
      }
    } catch (err) {
      console.error('Errore caricamento notifiche:', err)
    }
  }

  async function creaNotifica(messaggio, weekend_id = null) {
    try {
      const payload = { messaggio, weekend_id };
      console.log('[DEBUG CREA NOTIFICA] Payload che verrà inserito:', payload);
      const { data, error } = await supabase.from('notifiche_disponibilita').insert(payload);
      if (error) {
        console.error('[ERRORE SUPABASE INSERT]', error, 'Payload:', payload);
      } else {
        console.log('[DEBUG CREA NOTIFICA] Insert riuscito:', data);
        // Aggiorna subito le notifiche senza aspettare il realtime
        await caricaNotifiche();
        // Evento custom solo su creazione manuale
        window.dispatchEvent(new CustomEvent('notificheDisponibilitaAggiornate', {
          detail: {
            nonLette: 0, // Non calcolato qui
            tutte: 0
          }
        }))
        // NOTA: l'invio della push OneSignal per la creazione weekend è gestito
        // esplicitamente in creaWeekend() (tabella push_disponibilita_weekend).
        // Questa funzione crea solo la notifica interna, per evitare invii duplicati.
      }
    } catch (err) {
      console.error('Errore creazione notifica (catch JS):', err);
    }
  }

  async function segnaComeLetta(notificaId) {
    try {
      const { error } = await supabase.from('notifiche_disponibilita_lette').upsert({ 
        username: utenteCorrente.username, 
        notifica_id: notificaId 
      }, { onConflict: ['username', 'notifica_id'] })
      if (error && error.code !== '23505') {
        console.error('Errore segna come letta:', error)
      }
      await caricaNotifiche()
    } catch (err) {
      console.error('Errore segna come letta (catch JS):', err)
    }
  }

  async function segnaTutteComeLette() {
    try {
      console.log('🔍 DEBUG: Inizio segnaTutteComeLette')
      console.log('🔍 DEBUG: utenteCorrente.username:', utenteCorrente?.username)
      console.log('🔍 DEBUG: notifiche totali:', notifiche.length)
      
      const nonLette = notifiche.filter(n => !n.letta)
      console.log('🔍 DEBUG: notifiche non lette:', nonLette.length)
      
      for (const n of nonLette) {
        console.log('🔍 DEBUG: Inserisco notifica ID:', n.id, 'per utente:', utenteCorrente.username)
        const { error } = await supabase.from('notifiche_disponibilita_lette').upsert({ 
          username: utenteCorrente.username, 
          notifica_id: n.id 
        }, { onConflict: ['username', 'notifica_id'] })
        if (error && error.code !== '23505') {
          console.error('❌ Errore inserimento notifica letta:', error)
        } else if (!error) {
          console.log('✅ Notifica marcata come letta:', n.id)
        }
      }
      
      console.log('🔄 DEBUG: Ricarico notifiche...')
      await caricaNotifiche()
      console.log('✅ DEBUG: segnaTutteComeLette completato')
      
    } catch (err) {
      console.error('❌ Errore segna tutte come lette:', err)
      alert('❌ Errore durante il salvataggio: ' + err.message)
    }
  }

  useEffect(() => {
    if (utenteCorrente) {
      caricaNotifiche()
    }
  }, [utenteCorrente])

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#f5f5f7' }}>
      <button className="page-back-button" onClick={onClose}>Indietro</button>
      <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', justifyContent: isMobile ? 'flex-start' : 'flex-end', alignItems: isMobile ? 'stretch' : 'center', padding: isMobile ? '60px 10px 10px' : '20px 30px', background: 'white', borderBottom: '1px solid #e0e0e0', gap: isMobile ? '10px' : '0', position: 'relative' }}>
        <div style={{ position: isMobile ? 'static' : 'absolute', left: 0, right: 0, textAlign: 'center', order: isMobile ? -1 : 0, padding: isMobile ? '10px 0' : '0', pointerEvents: 'none' }}>
          <div style={{ fontSize: isMobile ? '17px' : '24px', fontWeight: 'bold', whiteSpace: isMobile ? 'normal' : 'nowrap' }}>
            Disponibilità Weekend
            {categoria && <span style={{ color: categoria.colore, marginLeft: isMobile ? '0' : '10px', display: isMobile ? 'block' : 'inline', fontSize: isMobile ? '14px' : '24px', marginTop: isMobile ? '5px' : '0' }}>- {categoria.nome}</span>}
          </div>
          {isAdmin && <div style={{ fontSize: '12px', color: '#FF9500' }}>Admin</div>}
        </div>
        {isAdmin ? (
          <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? '8px' : '12px', position: 'relative', zIndex: 2 }}>
            <button
              onClick={() => setShowNotifiche(true)} 
              style={{ 
                justifyContent: 'center',
                position: 'relative',
                display: 'flex', 
                alignItems: 'center', 
                gap: '6px', 
                padding: isMobile ? '12px' : '8px 16px', 
                background: '#007AFF', 
                color: 'white', 
                border: 'none', 
                borderRadius: '10px', 
                fontSize: isMobile ? '14px' : '16px', 
                fontWeight: '600', 
                cursor: 'pointer',
                minHeight: isMobile ? '48px' : 'auto'
              }}
            >
              🔔 Notifiche
              {notifiche.filter(n => !n.letta).length > 0 && (
                <span style={{ 
                  position: 'absolute', 
                  top: '-5px', 
                  right: '-5px', 
                  background: '#FF3B30', 
                  color: 'white', 
                  borderRadius: '50%', 
                  width: '20px', 
                  height: '20px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  fontSize: '10px', 
                  fontWeight: 'bold' 
                }}>
                  {notifiche.filter(n => !n.letta).length}
                </span>
              )}
            </button>
            <button onClick={() => setModalitaModifica(!modalitaModifica)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: isMobile ? '12px' : '8px 16px', background: modalitaModifica ? '#007AFF' : '#FF9500', color: 'white', border: 'none', borderRadius: '10px', fontSize: isMobile ? '14px' : '16px', fontWeight: '600', cursor: 'pointer', minHeight: isMobile ? '48px' : 'auto' }}>
              {modalitaModifica ? '✓ Fine' : 'Modifica'}
            </button>
            <button onClick={() => setShowNuovo(true)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: isMobile ? '12px' : '8px 16px', background: '#34C759', color: 'white', border: 'none', borderRadius: '10px', fontSize: isMobile ? '14px' : '16px', fontWeight: '600', cursor: 'pointer', minHeight: isMobile ? '48px' : 'auto' }}>Nuovo</button>
          </div>
        ) : (
          <button 
            onClick={() => setShowNotifiche(true)} 
            style={{ 
              position: 'relative',
              display: 'flex', 
              alignItems: 'center', 
              gap: '6px', 
              padding: '8px 16px', 
              background: '#007AFF', 
              color: 'white', 
              border: 'none', 
              borderRadius: '10px', 
              fontSize: '16px', 
              fontWeight: '600', 
              cursor: 'pointer' 
            }}
          >
            🔔 Notifiche
            {notifiche.filter(n => !n.letta).length > 0 && (
              <span style={{ 
                position: 'absolute', 
                top: '-5px', 
                right: '-5px', 
                background: '#FF3B30', 
                color: 'white', 
                borderRadius: '50%', 
                width: '20px', 
                height: '20px', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                fontSize: '10px', 
                fontWeight: 'bold' 
              }}>
                {notifiche.filter(n => !n.letta).length}
              </span>
            )}
          </button>
        )}
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: '30px' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '100px', color: '#666' }}>Caricamento...</div>
        ) : weekends.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '100px' }}>
            <div style={{ fontSize: '60px', marginBottom: '20px' }}></div>
            <div style={{ fontSize: '20px', color: '#666', marginBottom: '10px' }}>Nessun weekend disponibile</div>
            {isAdmin && <div style={{ fontSize: '14px', color: '#999' }}>Clicca "Nuovo" per creare la prima tabella</div>}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '900px', margin: '0 auto' }}>
            {weekends.map(weekend => (
              <WeekendCard key={weekend.id} weekend={weekend} categorie={categorie} isAdmin={isAdmin} nomeUtente={nomeRedattore} modalitaModifica={modalitaModifica} onDelete={() => eliminaWeekend(weekend.id)} onUpdate={caricaWeekends} isMobile={isMobile} />
            ))}
          </div>
        )}
      </div>

      {showNuovo && <NuovoWeekendModal categoria={categoria} onClose={() => setShowNuovo(false)} onCreated={() => { setShowNuovo(false); caricaWeekends(); }} onCreaNotifica={creaNotifica} />}
      
      {showNotifiche && (
        <>
          <NotificheModal
            key={notificheKey}
            notifiche={notifiche}
            onClose={() => setShowNotifiche(false)}
            onSegnaLetta={segnaComeLetta}
            onSegnaTutteLette={segnaTutteComeLette}
          />
          {notificheAggiornate && (
            <div style={{position:'fixed',top:80,left:'50%',transform:'translateX(-50%)',background:'#34C759',color:'white',padding:'10px 24px',borderRadius:8,fontWeight:'bold',zIndex:9999,boxShadow:'0 2px 8px #0002'}}>Notifiche aggiornate!</div>
          )}
        </>
      )}
    </div>
  )
}

function WeekendCard({ weekend, categorie, isAdmin, nomeUtente, modalitaModifica, onDelete, onUpdate, isMobile }) {
  const [showDettaglio, setShowDettaglio] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  
  const articoli = weekend.articoli || []
  const totale = articoli.length
  const assegnati = articoli.filter(a => a.stato === 'assegnato').length
  const percentuale = totale > 0 ? Math.round((assegnati / totale) * 100) : 0
  const mieiArticoli = articoli.filter(a => a.assegnato_a === nomeUtente).length
  
  // Articoli critici ancora liberi
  const articoliCriticiLiberi = articoli.filter(a => a.critico && a.stato === 'libero')
  
  // Trova la categoria del weekend
  const categoriaWeekend = categorie.find(c => c.id === weekend.categoria_id)
  const colore = categoriaWeekend?.colore || '#8E8E93'

  return (
    <div style={{ position: 'relative' }}>
      <button 
        onClick={() => setShowDettaglio(true)} 
        style={{ 
          width: '100%', 
          padding: '20px', 
          background: 'white', 
          border: `4px solid ${colore}`,
          borderRadius: '15px', 
          boxShadow: `0 4px 12px ${colore}40`,
          cursor: 'pointer', 
          textAlign: 'left' 
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {articoliCriticiLiberi.length > 0 && (
              <img src={AlertSVG} alt="⚠️" style={{ width: '24px', height: '24px' }} />
            )}
            <div>
              <div style={{ fontSize: '22px', fontWeight: 'bold' }}>{weekend.nome_gp}</div>
              <div style={{ fontSize: '14px', color: '#666' }}>
                {formattaIntervalloData(weekend)}
                {categoriaWeekend && <span style={{ marginLeft: '10px', color: colore, fontWeight: 'bold' }}>• {categoriaWeekend.nome}</span>}
              </div>
            </div>
          </div>
          <div style={{ textAlign: 'right', marginRight: isAdmin ? '35px' : '0' }}>
            <div style={{ fontSize: '20px', fontWeight: 'bold', color: percentuale > 70 ? '#34C759' : '#FF9500' }}>{percentuale}%</div>
            <div style={{ fontSize: '12px', color: '#666' }}>completato</div>
          </div>
        </div>
        <div style={{ height: '8px', background: '#eee', borderRadius: '4px', marginBottom: '15px', overflow: 'hidden' }}>
          <div style={{ width: `${percentuale}%`, height: '100%', background: '#34C759' }}></div>
        </div>
        <div style={{ display: 'flex', gap: '20px', fontSize: '13px', color: '#666' }}>
          <span>👥 {weekend.redattori?.length || 0} redattori</span>
          <span>📄 {totale} articoli</span>
          {mieiArticoli > 0 && <span style={{ color: '#34C759', fontWeight: 'bold' }}>✓ {mieiArticoli} tuoi</span>}
        </div>
      </button>

      {isAdmin && modalitaModifica && (
        <button onClick={() => setShowDeleteConfirm(true)} style={{ position: 'absolute', top: '8px', right: '8px', background: 'white', border: 'none', borderRadius: '50%', width: '36px', height: '36px', cursor: 'pointer', fontSize: '20px', color: '#FF3B30', boxShadow: '0 2px 5px rgba(0,0,0,0.2)' }}>✕</button>
      )}

      {showDeleteConfirm && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000 }}>
          <div style={{ background: 'white', padding: '30px', borderRadius: '15px', maxWidth: '400px' }}>
            <div style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '15px' }}>✕ Elimina Weekend</div>
            <div style={{ marginBottom: '20px', color: '#666' }}>Sei sicuro di voler eliminare il weekend {weekend.nome_gp}?<br/><br/>Questa azione non può essere annullata.</div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button onClick={() => setShowDeleteConfirm(false)} style={{ padding: '10px 20px', background: '#f0f0f0', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Annulla</button>
              <button onClick={() => { onDelete(); setShowDeleteConfirm(false) }} style={{ padding: '10px 20px', background: '#FF3B30', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Elimina</button>
            </div>
          </div>
        </div>
      )}

      {showDettaglio && <RedattoreWeekendView weekend={weekend} categorie={categorie} nomeRedattore={nomeUtente} isAdmin={isAdmin} onClose={() => { setShowDettaglio(false); onUpdate() }} onDelete={onDelete} isMobile={isMobile} />}
    </div>
  )
}


function NuovoWeekendModal({ categoria, onClose, onCreated, onCreaNotifica }) {
  const [nomeGP, setNomeGP] = useState('')
  const [dataInizio, setDataInizio] = useState('')
  const [dataFine, setDataFine] = useState('')
  const [redattori, setRedattori] = useState(new Set(REDATTORI_DEFAULT))
  const [nuovoRedattore, setNuovoRedattore] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [categorie, setCategorie] = useState([])
  const [categoriaSelezionata, setCategoriaSelezionata] = useState(categoria?.id || null)
  const [templates, setTemplates] = useState([])
  const [templateSelezionato, setTemplateSelezionato] = useState(null)

  useEffect(() => {
    caricaCategorie()
  }, [])

  useEffect(() => {
    if (categoriaSelezionata) {
      caricaRedattoriCategoria(categoriaSelezionata)
      caricaTemplates(categoriaSelezionata)
    } else {
      setRedattori(new Set(REDATTORI_DEFAULT))
      setTemplates([])
      setTemplateSelezionato(null)
    }
  }, [categoriaSelezionata])

  async function caricaCategorie() {
    const { data } = await supabase
      .from('categorie_weekend')
      .select('*')
      .order('created_at', { ascending: true })
    setCategorie(data || [])
  }

  async function caricaTemplates(categoriaId) {
    const { data } = await supabase
      .from('template_articoli')
      .select('*')
      .eq('categoria_id', categoriaId)
      .order('nome')
    
    setTemplates(data || [])
    // Un solo template: selezionato in automatico. Più template: la scelta è OBBLIGATORIA
    // (la selezione precedente si azzera, apparteneva a un'altra categoria).
    setTemplateSelezionato(data && data.length === 1 ? data[0].id : null)
  }

  async function caricaRedattoriCategoria(categoriaId) {
    // Carica username redattori assegnati a questa categoria
    const { data: gruppi } = await supabase
      .from('gruppi_redattori')
      .select('username')
      .eq('categoria_id', categoriaId)
    
    if (gruppi && gruppi.length > 0) {
      // Carica nomi completi
      const { data: utenti } = await supabase
        .from('utenti')
        .select('username, nome_completo')
        .in('username', gruppi.map(g => g.username))
      
      const nomiCompleti = utenti?.map(u => u.nome_completo || u.username) || []
      setRedattori(new Set(nomiCompleti))
    } else {
      setRedattori(new Set(REDATTORI_DEFAULT))
    }
  }

  // Template OBBLIGATORIO: senza un template valido il weekend non si apre.
  const templateScelto = templates.find(t => String(t.id) === String(templateSelezionato)) || null
  const templateValido = !!templateScelto && Array.isArray(templateScelto.articoli) && templateScelto.articoli.length > 0
  const puoiCreare = !!nomeGP && !!dataInizio && !!dataFine && !!categoriaSelezionata && templateValido && !salvando

  async function creaWeekend() {
    if (salvando) return
    if (!nomeGP || !dataInizio || !dataFine) return
    if (!categoriaSelezionata) {
      alert('Seleziona una categoria: i template articoli dipendono dalla categoria.')
      return
    }
    if (!templateValido) {
      alert('Seleziona un template articoli: senza template il weekend non può essere creato.')
      return
    }

    // Ordina gli articoli del template PRIMA di toccare il database: se qualcosa va storto qui,
    // non è stato scritto ancora niente.
    const articoliOrdinati = [...templateScelto.articoli].sort((x, y) => {
      if (x.giorno !== y.giorno) return String(x.giorno || '').localeCompare(String(y.giorno || ''))
      if (x.categoria !== y.categoria) return String(x.categoria || '').localeCompare(String(y.categoria || ''))
      return String(x.titolo || '').localeCompare(String(y.titolo || ''))
    })

    setSalvando(true)

    // Calcola la data per la notifica generica (giorno prima dell'inizio, alle 9:00 fuso Roma)
    // — usata solo come riferimento sul campo data_notifica_articoli_critici della tabella weekend;
    // le vere notifiche vengono programmate una per giorno più sotto.
    const dataNotifica = new Date(dataInizio)
    dataNotifica.setDate(dataNotifica.getDate() - 1)
    dataNotifica.setHours(9, 0, 0, 0)

    const ordineGiorniSettimana = GIORNI_WEEKEND.map(g => g.id)
    let giorniArticoliCreati = []

    const { data: weekend, error: errorWeekend } = await supabase
      .from('weekend')
      .insert({
        nome_gp: nomeGP,
        data: `${dataInizio} - ${dataFine}`,
        data_inizio: dataInizio,
        data_fine: dataFine,
        data_notifica_articoli_critici: dataNotifica.toISOString(),
        redattori: Array.from(redattori).sort(),
        categoria_id: categoriaSelezionata
      })
      .select()
      .single()

    if (errorWeekend) {
      console.error('Errore creazione weekend:', errorWeekend)
      alert('Errore nella creazione del weekend')
      setSalvando(false)
      return
    }
    
    // Articoli del weekend: copiati dal template scelto, flag "critico" compreso
    const articoli = articoliOrdinati.map(t => ({
      weekend_id: weekend.id,
      titolo: t.titolo,
      categoria: t.categoria,
      giorno: t.giorno,
      stato: 'libero',
      range_grassetto: t.range_grassetto || [],
      critico: t.critico === true || t.critico === 'true'
    }))
    const { error: errorArticoli } = await supabase.from('articoli').insert(articoli)
    if (errorArticoli) {
      // Mai un weekend senza articoli: se la copia dal template fallisce, annulla tutto
      console.error('Errore creazione articoli:', errorArticoli)
      await supabase.from('weekend').delete().eq('id', weekend.id)
      alert('Errore nella creazione degli articoli: il weekend NON è stato creato. Riprova.')
      setSalvando(false)
      return
    }
    giorniArticoliCreati = [...new Set(articoli.map(a => a.giorno))]

    // Crea notifica interna (non blocca se fallisce)
    try {
      if (onCreaNotifica) {
        await onCreaNotifica(`Nuovo weekend aperto: ${nomeGP} (${dataInizio} - ${dataFine})`, weekend.id)
      }
    } catch (err) {
      console.error('Errore creazione notifica:', err)
    }

    // Promemoria "articoli critici ancora liberi": UNO PER OGNI GIORNATA che ha articoli critici,
    // programmato per le 9:00 del giorno PRIMA di quella giornata (es. giovedì per il venerdì).
    // Le date delle singole giornate vengono dal calendario scelto (data inizio / data fine).
    // All'apertura del weekend NON parte nulla: gli orari già passati vengono saltati.
    // Al momento dell'invio il server deve mandare la notifica solo se per quella giornata
    // (data.giorno) ci sono ancora articoli critici liberi.
    try {
      const { inserisciNotificaPush } = await import('./pushNotificationService')
      const giorniCritici = new Set(articoli.filter(a => a.critico).map(a => a.giorno))
      const [aI, mI, gI] = dataInizio.split('-').map(Number)
      const [aF, mF, gF] = dataFine.split('-').map(Number)
      const inizio = new Date(aI, mI - 1, gI)
      const fine = new Date(aF, mF - 1, gF)
      const durata = Math.round((fine - inizio) / 86400000)
      const GIORNO_SETTIMANA = { giovedi: 4, venerdi: 5, sabato: 6, domenica: 0 }
      // Data reale di una giornata: quella che cade nel weekend scelto; se il weekend non la
      // comprende (es. weekend da venerdì ma template con articoli del giovedì), la più vicina.
      const dataDelGiorno = (giornoId) => {
        const wd = GIORNO_SETTIMANA[giornoId]
        if (wd === undefined) return null
        const dopo = (wd - inizio.getDay() + 7) % 7   // prima occorrenza da data inizio in poi
        const prima = dopo - 7                        // occorrenza precedente
        let scarto = dopo
        if (dopo > durata && (-prima) < (dopo - durata)) scarto = prima
        return new Date(aI, mI - 1, gI + scarto)
      }
      for (const g of GIORNI_WEEKEND) {
        if (!giorniCritici.has(g.id)) continue
        const dataGiorno = dataDelGiorno(g.id)
        if (!dataGiorno) continue
        const quando = new Date(dataGiorno.getFullYear(), dataGiorno.getMonth(), dataGiorno.getDate() - 1, 9, 0, 0, 0)
        if (quando.getTime() <= Date.now()) {
          console.log(`[DEBUG] Notifica articoli critici ${g.nome} NON programmata: orario già passato (${quando.toISOString()})`)
          continue
        }
        await inserisciNotificaPush({
          title: '⚠️ Articoli critici ancora liberi',
          body: `Ci sono ancora articoli critici non selezionati per ${g.nome} (${nomeGP})`,
          notification_type: 'articoli_critici',
          target_all: true,
          scheduled_for: quando.toISOString(),
          data: { weekend_id: weekend.id, giorno: g.id }
        })
        console.log(`[DEBUG] Notifica articoli critici ${g.nome} programmata per:`, quando.toISOString())
      }
    } catch (err) {
      console.error('Errore programmazione notifiche articoli critici:', err)
    }

    // INVIO NOTIFICA PUSH (PLUS, SEPARATA)
    try {
      // Notifica push OneSignal — un solo insert, nella tabella dedicata push_disponibilita_weekend.
      // NOTA: in precedenza c'era anche un ciclo che inviava una notifica realtime "in-app"
      // (via notifiche_push/inviaNotificaAUtente) a ciascun redattore. È stato rimosso perché
      // duplicava la push reale OneSignal per chi aveva il sito già aperto: ora l'unico canale
      // di invio "push" è questo, mentre la notifica interna resta quella di onCreaNotifica
      // (tabella notifiche_disponibilita, campanella condivisa).
      const { error: pushWeekendError } = await supabase.from('push_disponibilita_weekend').insert({
        title: 'Nuovo weekend disponibile',
        body: `È stato aperto il weekend: ${nomeGP} (${dataInizio} - ${dataFine})`,
        notification_type: 'disponibilita_weekend',
        target_all: true,
        data: { weekend_id: weekend.id }
      });
      if (pushWeekendError) {
        console.error('[ERRORE INSERIMENTO push_disponibilita_weekend - CREAZIONE WEEKEND]', pushWeekendError);
      } else {
        // Trigger funzione cloud su Vercel per processare notifiche
        try {
          await fetch('https://fwm-software.vercel.app/api/processPushNotifications', { method: 'POST' });
        } catch (err) {
          console.error('[ERRORE TRIGGER PROCESS PUSH NOTIFICATIONS]', err);
        }
      }
    } catch (err) {
      console.error('Errore invio notifica push:', err)
    }

    setSalvando(false)
    onCreated();
  }

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000 }}>
      <div style={{ background: 'white', borderRadius: '15px', width: '700px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 30px', borderBottom: '1px solid #e0e0e0' }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold' }}>Nuova Tabella Weekend</div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
        </div>
        <div style={{ flex: 1, overflow: 'auto', padding: '30px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '25px' }}>
            <div>
              <div style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px' }}>Nome GP</div>
              <input type="text" placeholder="es: GP Abu Dhabi" value={nomeGP} onChange={e => setNomeGP(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '16px' }} />
            </div>
            <div>
              <div style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px' }}>Data Inizio Weekend</div>
              <input 
                type="date" 
                value={dataInizio} 
                onChange={e => setDataInizio(e.target.value)} 
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '16px' }} 
              />
            </div>
            <div>
              <div style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px' }}>Data Fine Weekend</div>
              <input 
                type="date" 
                value={dataFine} 
                onChange={e => setDataFine(e.target.value)} 
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '16px' }} 
              />
              <div style={{ fontSize: '12px', color: '#666', marginTop: '5px' }}>
                La notifica per articoli critici verrà inviata il giorno prima alle 9:00 (fuso Roma)
              </div>
            </div>
            <div>
              <div style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px' }}>Categoria <span style={{ color: '#FF3B30' }}>*</span></div>
              <select 
                value={categoriaSelezionata || ''} 
                onChange={e => setCategoriaSelezionata(e.target.value || null)} 
                style={{ 
                  width: '100%', 
                  padding: '10px', 
                  borderRadius: '8px', 
                  border: '1px solid #ddd', 
                  fontSize: '16px',
                  background: 'white',
                  cursor: 'pointer'
                }}
              >
                <option value="">Seleziona una categoria…</option>
                {categorie.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.nome}</option>
                ))}
              </select>
            </div>
            <div style={{ height: '1px', background: '#e0e0e0' }}></div>
            <div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '10px' }}>📋 Template Articoli <span style={{ color: '#FF3B30' }}>*</span></div>

              {!categoriaSelezionata ? (
                <div style={{ padding: '12px', background: '#FFF3CD', borderRadius: '8px', fontSize: '14px', color: '#856404' }}>
                  ⚠️ Seleziona prima una categoria: i template dipendono dalla categoria.
                </div>
              ) : templates.length === 0 ? (
                <div style={{ padding: '12px', background: '#FFF3CD', borderRadius: '8px', fontSize: '14px', color: '#856404' }}>
                  ⚠️ Nessun template disponibile per questa categoria: senza template il weekend non può essere creato. <br />
                  <span style={{ fontSize: '12px' }}>Vai in Gestione → Template Articoli per crearne uno.</span>
                </div>
              ) : (
                <>
                  <div style={{ marginBottom: '10px' }}>
                    <select
                      value={templateSelezionato || ''}
                      onChange={e => setTemplateSelezionato(e.target.value || null)}
                      style={{
                        width: '100%',
                        padding: '10px',
                        borderRadius: '8px',
                        border: templateValido ? '1px solid #ddd' : '2px solid #FF3B30',
                        fontSize: '14px',
                        background: 'white',
                        cursor: 'pointer'
                      }}
                    >
                      <option value="">— Seleziona un template —</option>
                      {templates.map(t => (
                        <option key={t.id} value={t.id}>{t.nome} ({t.articoli?.length || 0} articoli)</option>
                      ))}
                    </select>
                  </div>
                  {templateValido ? (
                    <div style={{ padding: '10px', background: '#f0f0f0', borderRadius: '8px', fontSize: '12px', color: '#666' }}>
                      ✓ Verranno creati {templateScelto.articoli.length} articoli, di cui {templateScelto.articoli.filter(a => a.critico === true || a.critico === 'true').length} critici
                    </div>
                  ) : (
                    <div style={{ padding: '10px', background: '#FDECEA', borderRadius: '8px', fontSize: '12px', color: '#c0392b', fontWeight: 600 }}>
                      Scegli un template per poter creare il weekend.
                    </div>
                  )}
                </>
              )}
            </div>
            <div style={{ height: '1px', background: '#e0e0e0' }}></div>
            <div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '10px' }}>👥 Redattori disponibili</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '15px' }}>
                {Array.from(redattori).sort().map(r => (
                  <div key={r} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', background: '#34C7591A', borderRadius: '8px' }}>
                    <span style={{ color: '#34C759', fontSize: '18px' }}>✓</span>
                    <span style={{ fontSize: '14px', flex: 1 }}>{r}</span>
                    <button onClick={() => { const newSet = new Set(redattori); newSet.delete(r); setRedattori(newSet) }} style={{ background: 'none', border: 'none', color: '#999', cursor: 'pointer', fontSize: '16px' }}>✕</button>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <input type="text" placeholder="Aggiungi redattore..." value={nuovoRedattore} onChange={e => setNuovoRedattore(e.target.value)} onKeyPress={e => { if (e.key === 'Enter' && nuovoRedattore.trim()) { setRedattori(new Set([...redattori, nuovoRedattore.trim()])); setNuovoRedattore('') }}} style={{ flex: 1, padding: '8px', borderRadius: '8px', border: '1px solid #ddd' }} />
                <button onClick={() => { if (nuovoRedattore.trim()) { setRedattori(new Set([...redattori, nuovoRedattore.trim()])); setNuovoRedattore('') }}} style={{ padding: '8px 16px', background: '#007AFF', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>+ Aggiungi</button>
              </div>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '15px', justifyContent: 'flex-end', padding: '20px 30px', borderTop: '1px solid #e0e0e0' }}>
          <button onClick={onClose} style={{ padding: '10px 20px', background: '#f0f0f0', border: 'none', borderRadius: '10px', cursor: 'pointer' }}>Annulla</button>
          <button onClick={creaWeekend} disabled={!puoiCreare} title={puoiCreare ? '' : 'Compila nome, date, categoria e seleziona un template'} style={{ padding: '10px 20px', background: !puoiCreare ? '#ccc' : '#34C759', color: 'white', border: 'none', borderRadius: '10px', cursor: !puoiCreare ? 'not-allowed' : 'pointer', fontWeight: 'bold' }}>
            {salvando ? 'Creazione...' : 'Crea Tabella'}
          </button>
        </div>
      </div>
    </div>
  )
}


function RedattoreWeekendView({ weekend, nomeRedattore, isAdmin, onClose, onDelete, isMobile }) {
  const [articoli, setArticoli] = useState([])
  const [articoliSelezionati, setArticoliSelezionati] = useState(new Set())
  const [expandedDays, setExpandedDays] = useState(new Set())
  const [showArticoliCritici, setShowArticoliCritici] = useState(false)
  const [showAdminView, setShowAdminView] = useState(false)
  const [showTabella, setShowTabella] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [selezioniCollaborative, setSelezioniCollaborative] = useState({}) // { [articoloId]: username }
  const channelRef = useRef(null)
  const articoliRef = useRef([])
  // Identifica questo dispositivo/scheda: serve a distinguere le selezioni dello stesso utente su più dispositivi
  const clientIdRef = useRef(Math.random().toString(36).slice(2) + Date.now().toString(36))
  const nomeRedattoreRef = useRef(nomeRedattore)
  nomeRedattoreRef.current = nomeRedattore
  const articoliSelezionatiRef = useRef(new Set())
  useEffect(() => { articoliSelezionatiRef.current = articoliSelezionati }, [articoliSelezionati])

  useEffect(() => {
    articoliRef.current = articoli
  }, [articoli])

      // All'avvio, rimuovi tutte le selezioni temporanee (occhi) dell'utente SOLO quando il canale è pronto
      const puliziaEffettuataRef = useRef(false);
      useEffect(() => {
        if (!channelRef.current || puliziaEffettuataRef.current) return;
        const key = `articoliSelezionati_${weekend.id}_${nomeRedattore}`;
        let selezioneTemporanea = [];
        try {
          selezioneTemporanea = JSON.parse(sessionStorage.getItem(key)) || [];
        } catch {
          selezioneTemporanea = [];
        }
        for (const id of selezioneTemporanea) {
          channelRef.current.send({
            type: 'broadcast',
            event: 'selezione',
            payload: {
              articoloId: id,
              username: nomeRedattore,
              clientId: clientIdRef.current,
              selezionato: false
            }
          });
        }
        puliziaEffettuataRef.current = true;
      }, [weekend.id, nomeRedattore, channelRef.current]);
    // Rimuovi selezioni temporanee (occhi) su chiusura pagina/app
    useEffect(() => {
      function pulisciSelezioniTemporanee() {
        if (!channelRef.current) return;
        const key = `articoliSelezionati_${weekend.id}_${nomeRedattore}`;
        let selezioneTemporanea = [];
        try {
          selezioneTemporanea = JSON.parse(sessionStorage.getItem(key)) || [];
        } catch {
          selezioneTemporanea = [];
        }
        selezioneTemporanea.forEach(id => {
          const art = (articoliRef.current || []).find(a => a.id === id);
          if (art && art.assegnato_a !== nomeRedattore) {
            channelRef.current.send({
              type: 'broadcast',
              event: 'selezione',
              payload: {
                articoloId: id,
                username: nomeRedattore,
                clientId: clientIdRef.current,
                selezionato: false
              }
            });
          }
        });
        sessionStorage.removeItem(key);
      }
      function handleVisibilityChange() {
        if (document.visibilityState === 'hidden') {
          pulisciSelezioniTemporanee();
        }
      }
      document.addEventListener('visibilitychange', handleVisibilityChange);
      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        // Pulizia anche su unmount (navigazione interna)
        pulisciSelezioniTemporanee();
      };
    }, [weekend.id, nomeRedattore]);
  // Setup realtime channel per selezione collaborativa e aggiornamento articoli
  useEffect(() => {
    let chiusuraVolontaria = false // true quando il canale viene chiuso da noi (uscita dalla schermata)
    const channel = supabase.channel('selezione_articoli_'+weekend.id)
      .on('broadcast', { event: 'selezione' }, payload => {
        console.log('[REALTIME] Broadcast ricevuto:', payload);
        if (!payload || !payload.payload) return;
        // payload: { articoloId, username, clientId, selezionato }
        const { articoloId, username, clientId, selezionato } = payload.payload;
        if (clientId && clientId === clientIdRef.current) return; // messaggio mio
        // Stesso utente ma altro dispositivo: mostra comunque l'occhio, con etichetta dedicata
        const etichetta = (username === nomeRedattoreRef.current && clientId && clientId !== clientIdRef.current)
          ? `${username} (altro dispositivo)`
          : username;
        setSelezioniCollaborative(prev => {
          const nuovo = { ...prev };
          if (selezionato) {
            nuovo[articoloId] = etichetta;
          } else {
            if (nuovo[articoloId] === etichetta) delete nuovo[articoloId];
          }
          console.log('[REALTIME] Stato selezioniCollaborative aggiornato:', nuovo);
          return nuovo;
        });
      })
      // Chi entra dopo chiede "chi sta selezionando?" e chi ha selezioni non confermate le rimanda
      .on('broadcast', { event: 'chi_ce' }, payload => {
        if (payload?.payload?.clientId === clientIdRef.current) return;
        for (const id of articoliSelezionatiRef.current) {
          const art = (articoliRef.current || []).find(a => a.id === id);
          if (art && art.assegnato_a === nomeRedattoreRef.current) continue; // già confermato: lo mostra il DB
          channel.send({
            type: 'broadcast',
            event: 'selezione',
            payload: { articoloId: id, username: nomeRedattoreRef.current, clientId: clientIdRef.current, selezionato: true }
          });
        }
      })
      .subscribe((status) => {
        console.log('[REALTIME] Canale selezione articoli, stato:', status);
        if (status === 'SUBSCRIBED') {
          ricaricaSoloArticoli();
          channel.send({ type: 'broadcast', event: 'chi_ce', payload: { clientId: clientIdRef.current } });
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || (status === 'CLOSED' && !chiusuraVolontaria)) {
          console.warn('[REALTIME] Canale selezione articoli CADUTO:', status);
        }
      });
    channelRef.current = channel;
    // Canale SEPARATO per le modifiche del database: il canale degli "occhi" è solo broadcast e si collega
    // subito, senza dipendere dalla sottoscrizione a Postgres (che può andare in timeout).
    let chiusuraDbVolontaria = false
    const channelDb = supabase.channel('articoli_db_'+weekend.id)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'articoli'
      }, payload => {
        // Nessun filtro lato server (come nel componente principale, che funziona): filtro qui per weekend.
        // Se il weekend_id non è nel payload (es. DELETE) ricarica comunque.
        const wid = payload?.new?.weekend_id ?? payload?.old?.weekend_id
        console.log('[REALTIME] articoli cambiato:', payload?.eventType, wid)
        if (wid !== undefined && wid !== null && String(wid) !== String(weekend.id)) return
        // Aggiorna la schermata quando cambia lo stato di un articolo
        caricaArticoli();
      })
      .subscribe((status) => {
        console.log('[REALTIME] Canale articoli (DB), stato:', status);
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || (status === 'CLOSED' && !chiusuraDbVolontaria)) {
          console.warn('[REALTIME] Canale articoli (DB) CADUTO:', status);
        }
      });
    return () => {
      chiusuraVolontaria = true;
      chiusuraDbVolontaria = true;
      supabase.removeChannel(channel);
      supabase.removeChannel(channelDb);
    };
  }, [weekend.id]);

  // Risincronizzazione: al ritorno sulla scheda/finestra, a connessione ripristinata e ogni 5s come rete di sicurezza.
  // Aggiorna solo la lista articoli, senza toccare le selezioni temporanee dell'utente.
  useEffect(() => {
    const risincronizza = () => {
      if (document.visibilityState === 'visible') ricaricaSoloArticoli();
    };
    document.addEventListener('visibilitychange', risincronizza);
    window.addEventListener('focus', risincronizza);
    window.addEventListener('online', risincronizza);
    const timer = setInterval(risincronizza, 5000);
    return () => {
      document.removeEventListener('visibilitychange', risincronizza);
      window.removeEventListener('focus', risincronizza);
      window.removeEventListener('online', risincronizza);
      clearInterval(timer);
    };
  }, [weekend.id]);

  async function ricaricaSoloArticoli() {
    const { data } = await supabase.from('articoli').select('*').eq('weekend_id', weekend.id).order('giorno').order('categoria').order('titolo')
    if (data) setArticoli(data)
  }

  useEffect(() => {
    caricaArticoli()
  }, [weekend.id])

  async function caricaArticoli() {
    const { data } = await supabase.from('articoli').select('*').eq('weekend_id', weekend.id).order('giorno').order('categoria').order('titolo')
    setArticoli(data || [])
    // Recupera la selezione temporanea da sessionStorage
    const key = `articoliSelezionati_${weekend.id}_${nomeRedattore}`;
    let selezioneTemporanea = [];
    try {
      selezioneTemporanea = JSON.parse(sessionStorage.getItem(key)) || [];
    } catch {
      selezioneTemporanea = [];
    }
    // Mantieni solo quelli ancora liberi o già assegnati a me
    const validi = (data || []).filter(a =>
      selezioneTemporanea.includes(a.id) && (a.stato === 'libero' || a.assegnato_a === nomeRedattore)
    ).map(a => a.id);
    // Aggiungi anche quelli già assegnati a me (se non già inclusi)
    const miei = (data || []).filter(a => a.assegnato_a === nomeRedattore).map(a => a.id);
    const unione = Array.from(new Set([...validi, ...miei]));
    setArticoliSelezionati(new Set(unione));
    // Aggiorna anche la sessionStorage per coerenza
    sessionStorage.setItem(key, JSON.stringify(unione));
  }

  // Registra su Supabase (tabella prenotazioni_weekend) cosa è successo a ogni salvataggio:
  // una riga per ogni articolo prenotato dall'utente (tipo 'prenotato') e una per ogni articolo
  // ancora libero in quel momento (tipo 'libero'), con titolo, giorno e categoria in colonne leggibili.
  // Gli articoli vengono riletti dal database dopo gli update, così lo stato è quello reale.
  async function registraPrenotazione(conferma) {
    try {
      const { data, error } = await supabase
        .from('articoli')
        .select('id, titolo, categoria, giorno, stato, assegnato_a')
        .eq('weekend_id', weekend.id)
        .order('giorno')
        .order('categoria')
        .order('titolo')
      if (error) throw error
      const tutti = data || []
      const salvataggioId = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`
      const riga = (a, tipo) => ({
        salvataggio_id: salvataggioId,
        weekend_id: String(weekend.id),
        nome_gp: weekend.nome_gp,
        username: nomeRedattore,
        confermato: !!conferma,
        tipo,
        articolo: a.titolo,
        giorno: a.giorno,
        categoria: a.categoria,
        articolo_id: String(a.id)
      })
      const righe = [
        ...tutti.filter(a => a.assegnato_a === nomeRedattore).map(a => riga(a, 'prenotato')),
        ...tutti.filter(a => a.stato === 'libero' && !a.assegnato_a).map(a => riga(a, 'libero'))
      ]
      if (righe.length === 0) return
      const { error: errInserimento } = await supabase.from('prenotazioni_weekend').insert(righe)
      if (errInserimento) throw errInserimento
    } catch (err) {
      // Un errore nel registro non deve mai bloccare la prenotazione
      console.error('[ERRORE REGISTRO PRENOTAZIONE]', err)
    }
  }

  async function salvaArticoli(conferma = false) {
    setSalvando(true)
    for (const id of articoliSelezionati) {
      await supabase.from('articoli').update({ stato: 'assegnato', assegnato_a: nomeRedattore }).eq('id', id)
    }
    const articoliMiei = articoli.filter(a => a.assegnato_a === nomeRedattore)
    for (const art of articoliMiei) {
      if (!articoliSelezionati.has(art.id)) {
        await supabase.from('articoli').update({ stato: 'libero', assegnato_a: null }).eq('id', art.id)
      }
    }
    // Registro su Supabase: prenotati + ancora liberi
    await registraPrenotazione(conferma)
    // CREA NOTIFICA quando conferma
    if (conferma && articoliSelezionati.size > 0) {
      await supabase.from('notifiche_disponibilita').insert({
        messaggio: `${nomeRedattore} ha confermato ${articoliSelezionati.size} articoli per ${weekend.nome_gp}`,
        weekend_id: weekend.id
      })
      // Forza ricarica notifiche per farle apparire subito
      window.dispatchEvent(new CustomEvent('notificheDisponibilitaAggiornate', {
        detail: {
          nonLette: 0,
          tutte: 0
        }
      }))
      // Inserisci anche nella tabella push_disponibilita_weekend per pipeline OneSignal
      const { error: pushConfermaError } = await supabase.from('push_disponibilita_weekend').insert({
        title: 'Disponibilità Weekend',
        body: `${nomeRedattore} ha confermato ${articoliSelezionati.size} articoli per ${weekend.nome_gp}`,
        notification_type: 'disponibilita_weekend',
        target_all: true,
        data: { weekend_id: weekend.id }
      })
      if (pushConfermaError) {
        console.error('[ERRORE INSERIMENTO push_disponibilita_weekend - CONFERMA ARTICOLI]', pushConfermaError);
      }
        // Trigger funzione cloud su Vercel per processare notifiche
        try {
          await fetch('https://fwm-software.vercel.app/api/processPushNotifications', { method: 'POST' });
        } catch (err) {
          console.error('[ERRORE TRIGGER PROCESS PUSH NOTIFICATIONS]', err);
        }
    }
    // PULISCE selezioni temporanee dopo conferma
    if (channelRef.current) {
      for (const id of articoliSelezionati) {
        channelRef.current.send({
          type: 'broadcast',
          event: 'selezione',
          payload: {
            articoloId: id,
            username: nomeRedattore,
            clientId: clientIdRef.current,
            selezionato: false
          }
        });
      }
    }
    // Dopo la conferma, svuota la selezione temporanea anche da sessionStorage SOLO se sono io a confermare
    const key = `articoliSelezionati_${weekend.id}_${nomeRedattore}`;
    sessionStorage.removeItem(key);
    setSalvando(false)
    if (conferma) alert(`✅ Confermati ${articoliSelezionati.size} articoli per ${nomeRedattore}!`)
    caricaArticoli()
  }

  function toggleGiorno(giorno) {
    const newSet = new Set(expandedDays)
    if (newSet.has(giorno)) newSet.delete(giorno)
    else newSet.add(giorno)
    setExpandedDays(newSet)
  }

  function toggleArticolo(articoloId, articolo) {
    const newSet = new Set(articoliSelezionati)
    let selezionato = false;
    if (newSet.has(articoloId)) {
      newSet.delete(articoloId)
      selezionato = false;
    } else if (articolo.stato === 'libero' || articolo.assegnato_a === nomeRedattore) {
      newSet.add(articoloId)
      selezionato = true;
    } else {
      alert(`❌ Articolo già assegnato a ${articolo.assegnato_a}`)
      return
    }
    setArticoliSelezionati(newSet)
    // Salva la selezione temporanea in sessionStorage
    const key = `articoliSelezionati_${weekend.id}_${nomeRedattore}`;
    sessionStorage.setItem(key, JSON.stringify(Array.from(newSet)));
      // Non serve più ripristinare la selezione temporanea qui: viene gestita in caricaArticoli
    // Broadcast selezione/deselezione
    if (channelRef.current) {
      console.log('[REALTIME] Invio broadcast selezione. Stato canale:', channelRef.current.state, '| utente:', nomeRedattore, '| articolo:', articoloId, '| selezionato:', selezionato)
      channelRef.current.send({
        type: 'broadcast',
        event: 'selezione',
        payload: {
          articoloId,
          username: nomeRedattore,
          clientId: clientIdRef.current,
          selezionato
        }
      }).then(esito => console.log('[REALTIME] Esito invio broadcast:', esito))
    }
    // Aggiorna anche localmente lo stato collaborativo
    setSelezioniCollaborative(prev => {
      const nuovo = { ...prev };
      if (selezionato) {
        nuovo[articoloId] = nomeRedattore;
      } else {
        if (nuovo[articoloId] === nomeRedattore) delete nuovo[articoloId];
      }
      return nuovo;
    });
  }

  const articoliPerGiorno = GIORNI_WEEKEND.map(g => ({ ...g, articoli: articoli.filter(a => a.giorno === g.id) }))
  
  // Articoli critici ancora liberi — ordinati da giovedì a domenica
  const ordineGiorni = GIORNI_WEEKEND.map(g => g.id)
  const articoliCriticiLiberi = articoli
    .filter(a => a.critico && a.stato === 'libero')
    .sort((a, b) => ordineGiorni.indexOf(a.giorno) - ordineGiorni.indexOf(b.giorno))

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: isMobile ? '0' : '20px' }}>
      <div style={{ background: '#f5f5f7', borderRadius: isMobile ? '0' : '15px', width: isMobile ? '100vw' : '900px', height: isMobile ? '100vh' : '700px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', justifyContent: 'space-between', alignItems: 'center', padding: isMobile ? '60px 20px 15px' : '20px 55px 20px 30px', background: 'white', borderBottom: '1px solid #e0e0e0', borderRadius: isMobile ? '0' : '15px 15px 0 0', position: 'relative', gap: isMobile ? '10px' : 0 }}>
          {!isMobile && <div style={{ width: '90px' }}></div>}
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: isMobile ? '19px' : '20px', fontWeight: 'bold' }}>{weekend.nome_gp}</div>
            <div style={{ fontSize: '13px', color: '#666' }}>{formattaIntervalloData(weekend)}</div>
          </div>
          {isAdmin ? (
            <button onClick={() => setShowAdminView(true)} style={{ padding: isMobile ? '10px 18px' : '6px 12px', background: '#FF9500', color: 'white', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap' }}>Tabella Admin</button>
          ) : (
            !isMobile && <div style={{ width: '90px' }}></div>
          )}
          <button onClick={onClose} aria-label="Chiudi" style={{ position: 'absolute', top: isMobile ? '65px' : '18px', right: '15px', background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
        </div>
        <div style={{ padding: '15px 30px', textAlign: 'center', background: 'white' }}>
          <div style={{ fontSize: '16px', marginBottom: '5px', fontWeight: 'bold' }}>👤 Ciao {nomeRedattore}</div>
          <div style={{ fontSize: '14px', color: '#666' }}>Seleziona gli articoli di cui ti occuperai:</div>
        </div>
        <div style={{ flex: 1, overflow: 'auto', padding: '30px' }}>
          {/* Avviso articoli critici mancanti */}
          {articoliCriticiLiberi.length > 0 && (
            <div style={{ marginBottom: '20px', border: '2px solid #FF3B30', borderRadius: '10px', overflow: 'hidden' }}>
              <button 
                onClick={() => setShowArticoliCritici(!showArticoliCritici)}
                style={{ 
                  width: '100%', 
                  padding: '15px', 
                  background: '#FF3B3015', 
                  border: 'none', 
                  cursor: 'pointer', 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center',
                  fontSize: '16px', 
                  fontWeight: 'bold',
                  color: '#FF3B30'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '24px' }}>⚠️</span>
                  <span>Articoli critici ancora liberi ({articoliCriticiLiberi.length})</span>
                </div>
                <span>{showArticoliCritici ? '▲' : '▼'}</span>
              </button>
              {showArticoliCritici && (
                <div style={{ padding: '15px', background: 'white' }}>
                  <div style={{ fontSize: '13px', color: '#666', marginBottom: '10px' }}>
                    Questi articoli sono importanti e devono essere assegnati:
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {articoliCriticiLiberi.map(articolo => {
                      const isSelected = articoliSelezionati.has(articolo.id)
                      const selezionatoDaAltro = selezioniCollaborative && selezioniCollaborative[articolo.id] && selezioniCollaborative[articolo.id] !== nomeRedattore
                      const altroNome = selezioniCollaborative && selezioniCollaborative[articolo.id]
                      const canSelect = !selezionatoDaAltro
                      let bottoneTesto = 'Seleziona', bottoneColore = '#FF3B30'
                      if (isSelected) {
                        bottoneTesto = '✓ Selezionato'
                      } else if (selezionatoDaAltro) {
                        bottoneTesto = `👁 ${altroNome}`
                        bottoneColore = '#007AFF'
                      }
                      return (
                        <div key={articolo.id} style={{ padding: '10px 12px', background: '#f8f8f8', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontSize: '14px', fontWeight: 'bold' }}>{articolo.titolo}</div>
                            <div style={{ fontSize: '12px', color: '#666' }}>
                              {CATEGORIE.find(c => c.id === articolo.categoria)?.nome || articolo.categoria} • {GIORNI_WEEKEND.find(g => g.id === articolo.giorno)?.nome || articolo.giorno}
                            </div>
                          </div>
                          <button
                            onClick={() => toggleArticolo(articolo.id, articolo)}
                            disabled={!canSelect}
                            style={{ padding: '6px 12px', background: bottoneColore, color: 'white', border: 'none', borderRadius: '6px', cursor: canSelect ? 'pointer' : 'not-allowed', fontSize: '12px', fontWeight: 'bold', opacity: canSelect ? 1 : 0.7 }}
                          >
                            {bottoneTesto}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {articoliPerGiorno.map(giorno => (
              <GiornoAccordion
                key={giorno.id}
                giorno={giorno}
                articoli={giorno.articoli}
                isExpanded={expandedDays.has(giorno.id)}
                articoliSelezionati={articoliSelezionati}
                nomeRedattore={nomeRedattore}
                onToggle={() => toggleGiorno(giorno.id)}
                onToggleArticolo={toggleArticolo}
                selezioniCollaborative={selezioniCollaborative}
              />
            ))}
          </div>
        </div>
        <div style={{ padding: '20px 30px', background: 'white', borderTop: '1px solid #e0e0e0', borderRadius: '0 0 15px 15px' }}>
          <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '15px', textAlign: 'center' }}>✅ Hai selezionato {articoliSelezionati.size} articoli</div>
          <div style={{ display: 'flex', gap: '15px', justifyContent: 'center' }}>
            <button onClick={() => setShowTabella(true)} style={{ padding: '10px 20px', background: '#AF52DE', color: 'white', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold' }}>Mostra Tabella</button>
            <button onClick={() => salvaArticoli(true)} disabled={salvando} style={{ padding: '10px 20px', background: salvando ? '#ccc' : '#34C759', color: 'white', border: 'none', borderRadius: '10px', cursor: salvando ? 'not-allowed' : 'pointer', fontWeight: 'bold' }}>Conferma Selezione</button>
          </div>
        </div>
        {showTabella && <TabellaWeekendView weekend={weekend} articoli={articoli} onClose={() => setShowTabella(false)} isMobile={isMobile} nomeRedattore={nomeRedattore} />}
        {showAdminView && <AdminWeekendView weekend={weekend} articoli={articoli} onClose={() => setShowAdminView(false)} onRefresh={caricaArticoli} isMobile={isMobile} nomeRedattore={nomeRedattore} />}
      </div>
    </div>
  )
}

function GiornoAccordion({ giorno, articoli, isExpanded, articoliSelezionati, nomeRedattore, onToggle, onToggleArticolo, selezioniCollaborative }) {
  const articoliPerCategoria = {}
  CATEGORIE.forEach(cat => {
    const arts = articoli.filter(a => a.categoria === cat.id)
    if (arts.length > 0) articoliPerCategoria[cat.id] = { categoria: cat, articoli: arts }
  })

  return (
    <div style={{ 
      border: isExpanded ? `3px solid ${giorno.colore.replace('0.3', '1')}` : 'none',
      borderRadius: '10px',
      transition: 'border 0.2s ease'
    }}>
      <button onClick={onToggle} style={{ width: '100%', padding: '15px', background: giorno.colore, border: 'none', borderRadius: '10px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '16px', fontWeight: 'bold' }}>
        <span>{giorno.emoji} {giorno.nome.toUpperCase()}</span>
        <span>{isExpanded ? '▲' : '▼'}</span>
      </button>
      {isExpanded && (
        <div style={{ marginTop: '10px', padding: '15px', background: 'white', borderRadius: '10px' }}>
          {Object.entries(articoliPerCategoria).map(([catId, { categoria, articoli: arts }]) => (
            <div key={catId} style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '14px', fontWeight: '600', color: '#666', marginBottom: '10px' }}>{categoria.nome}</div>
              {arts.map(articolo => (
                <ArticoloCheckbox
                  key={articolo.id}
                  articolo={articolo}
                  isSelected={articoliSelezionati.has(articolo.id)}
                  nomeRedattore={nomeRedattore}
                  onToggle={() => onToggleArticolo(articolo.id, articolo)}
                  selezioniCollaborative={selezioniCollaborative}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function ArticoloCheckbox({ articolo, isSelected, nomeRedattore, onToggle, selezioniCollaborative }) {
  const isLibero = articolo.stato === 'libero';
  const isMio = articolo.assegnato_a === nomeRedattore;
  // Se un altro utente lo sta selezionando, non posso selezionarlo
  const selezionatoDaAltro = selezioniCollaborative && selezioniCollaborative[articolo.id] && selezioniCollaborative[articolo.id] !== nomeRedattore;
  const altroNome = selezioniCollaborative && selezioniCollaborative[articolo.id];
  const canSelect = (isLibero || isMio) && !selezionatoDaAltro;

  let statoText = '👤 libero', statoColor = '#666', bgColor = 'transparent', checkIcon = '☐', checkColor = '#ccc';

  if (isSelected) {
    statoText = '✓ TU'; statoColor = '#34C759'; bgColor = '#34C7591A'; checkIcon = '☑'; checkColor = '#34C759';
  } else if (articolo.assegnato_a && articolo.assegnato_a !== nomeRedattore) {
    statoText = `⚠️ ${articolo.assegnato_a}`; statoColor = '#FF3B30'; bgColor = '#FFEBEE'; checkIcon = '☒'; checkColor = '#FF3B30';
  } else if (selezionatoDaAltro) {
    statoText = `👁 ${altroNome}`; statoColor = '#007AFF'; bgColor = '#EAF4FF'; checkIcon = '👁'; checkColor = '#007AFF';
  }

  return (
    <button onClick={onToggle} disabled={!canSelect} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', background: bgColor, border: 'none', borderRadius: '8px', cursor: canSelect ? 'pointer' : 'not-allowed', marginBottom: '8px', opacity: canSelect ? 1 : 0.6 }}>
      <span style={{ fontSize: '18px', color: checkColor }}>{checkIcon}</span>
      <span style={{ flex: 1, textAlign: 'left', fontSize: '14px', color: canSelect ? '#000' : '#666' }}>
        {articolo.critico && <img src={AlertSVG} alt="Articolo critico" title="Articolo critico" style={{ width: '14px', height: '14px', marginRight: '6px', verticalAlign: 'middle' }} />}
        {renderTextWithBold(articolo.titolo, articolo.range_grassetto)}
      </span>
      <span style={{ fontSize: '12px', color: statoColor, fontWeight: 'bold' }}>{statoText}</span>
    </button>
  );
}

function TabellaWeekendView({ weekend, articoli, onClose, isMobile, nomeRedattore }) {
  const [zoom, setZoom] = useState(1)
  const redattoriOrdinati = [...(weekend.redattori || [])].sort()
  const articoliPerGiorno = GIORNI_WEEKEND.map(g => ({ giorno: g, articoli: articoli.filter(a => a.giorno === g.id) }))

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 20000 }}>
      <div style={{ background: 'white', borderRadius: '15px', width: '90vw', height: '90vh', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 30px', borderBottom: '1px solid #e0e0e0', position: 'relative' }}>
          <div style={{ width: '90px' }}></div>
          <div style={{ fontSize: '20px', fontWeight: 'bold' }}>Tabella {weekend.nome_gp}</div>
          <div style={{ width: '90px' }}></div>
          <button onClick={onClose} aria-label="Chiudi" style={{ position: 'absolute', top: '18px', right: '20px', background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '15px', padding: '12px', background: '#f5f5f7', borderBottom: '1px solid #e0e0e0' }}>
          <span style={{ fontSize: '13px', color: '#666', fontWeight: 'bold' }}>🔍 Zoom: {Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom(Math.max(0.5, zoom - 0.25))} disabled={zoom <= 0.5} style={{ padding: '6px 12px', background: zoom > 0.5 ? '#007AFF' : '#ccc', color: 'white', border: 'none', borderRadius: '6px', cursor: zoom > 0.5 ? 'pointer' : 'not-allowed', fontWeight: 'bold' }}>−</button>
          <button onClick={() => setZoom(1)} style={{ padding: '6px 16px', background: '#34C759', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>100%</button>
          <button onClick={() => setZoom(Math.min(2.5, zoom + 0.25))} disabled={zoom >= 2.5} style={{ padding: '6px 12px', background: zoom < 2.5 ? '#007AFF' : '#ccc', color: 'white', border: 'none', borderRadius: '6px', cursor: zoom < 2.5 ? 'pointer' : 'not-allowed', fontWeight: 'bold' }}>+</button>
        </div>
        <div style={{ flex: 1, overflow: 'auto', padding: '20px' }}>
          <table style={{ borderCollapse: 'collapse', width: 'auto', transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
            <thead>
              <tr>
                <th style={{ border: '1px solid black', padding: '10px', background: '#ddd', fontWeight: 'bold', fontSize: '12px', minWidth: '110px', width: '140px' }}>GIORNO</th>
                {redattoriOrdinati.map(r => {
                  const isMia = r === nomeRedattore
                  return (
                    <th key={r} style={{ border: isMia ? '3px solid #D4AF37' : '1px solid black', padding: '10px', background: '#f0f0f0', fontWeight: 'bold', fontSize: '12px', minWidth: '160px', width: '180px' }}>{r}</th>
                  )
                })}
                <th style={{ border: '1px solid black', padding: '10px', background: '#FFE5CC', fontWeight: 'bold', fontSize: '12px', minWidth: '160px', width: '180px' }}>Liberi</th>
              </tr>
            </thead>
            <tbody>
              {articoliPerGiorno.map(({ giorno, articoli: arts }) => {
                const liberi = arts.filter(a => a.stato === 'libero')
                return (
                  <tr key={giorno.id}>
                    <td style={{ border: '1px solid black', padding: '10px', background: giorno.colore, fontWeight: 'bold', fontSize: '11px', textAlign: 'center', verticalAlign: 'top' }}>
                      <div style={{ fontSize: '16px', marginBottom: '5px' }}>{giorno.emoji}</div>
                      <div>{giorno.nome.toUpperCase()}</div>
                    </td>
                    {redattoriOrdinati.map(r => {
                      const articoliRedattore = arts.filter(a => a.assegnato_a === r)
                      const isMia = r === nomeRedattore
                      return (
                        <td key={r} style={{ border: isMia ? '3px solid #D4AF37' : '1px solid #ccc', padding: '8px 8px', background: giorno.colore.replace('0.3', '0.15'), fontSize: '13px', verticalAlign: 'top', minWidth: '160px', width: '180px', minHeight: '32px', height: '120px', overflow: 'auto' }}>
                          {articoliRedattore.map(a => (
                            <div key={a.id} style={{ display: 'flex', alignItems: 'center', marginBottom: '10px', gap: '10px', minHeight: '22px' }}>
                              <span style={{ color: '#111', fontSize: '30px', lineHeight: 1, marginRight: '0.5ch', display: 'inline-block', verticalAlign: 'middle' }}>•</span>
                              <span style={{ flex: 1, wordBreak: 'break-word', fontSize: isMobile ? '12px' : '14px', lineHeight: 1.3 }}>{renderTextWithBold(a.titolo, a.range_grassetto)}</span>
                            </div>
                          ))}
                        </td>
                      )
                    })}
                    <td style={{ border: '1px solid #ccc', padding: '8px 8px', background: giorno.colore.replace('0.3', '0.3'), fontSize: '13px', verticalAlign: 'top', minWidth: '160px', width: '180px', minHeight: '32px', height: '120px', overflow: 'auto' }}>
                      {liberi.map(a => (
                        <div key={a.id} style={{ display: 'flex', alignItems: 'center', marginBottom: '10px', gap: '10px', minHeight: '22px' }}>
                          <span style={{ color: '#111', fontSize: '30px', lineHeight: 1, marginRight: '0.5ch', display: 'inline-block', verticalAlign: 'middle' }}>•</span>
                          <span style={{ flex: 1, wordBreak: 'break-word', fontSize: isMobile ? '12px' : '14px', lineHeight: 1.3 }}>{renderTextWithBold(a.titolo, a.range_grassetto)}</span>
                        </div>
                      ))}
                    </td>
                  </tr>
                )
              })}
              <tr>
                <td style={{ border: '1px solid black', padding: '10px', background: '#ddd', fontWeight: 'bold', fontSize: '12px', textAlign: 'center' }}>TOT</td>
                {redattoriOrdinati.map(r => {
                  const tot = articoli.filter(a => a.assegnato_a === r).length
                  const isMia = r === nomeRedattore
                  return (<td key={r} style={{ border: isMia ? '3px solid #D4AF37' : '1px solid black', padding: '10px', background: '#f0f0f0', fontWeight: 'bold', fontSize: '12px', textAlign: 'center' }}>{tot}</td>)
                })}
                <td style={{ border: '1px solid black', padding: '10px', background: '#FFE5CC', fontWeight: 'bold', fontSize: '12px', textAlign: 'center' }}>{articoli.filter(a => a.stato === 'libero').length}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}


// ===== ADMIN WEEKEND VIEW =====

function AdminWeekendView({ weekend, articoli, onClose, onRefresh, isMobile, nomeRedattore }) {
  const [selectedTab, setSelectedTab] = useState('riepilogo')
  const [showModifica, setShowModifica] = useState(false)
  const [showExport, setShowExport] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [showGrassetto, setShowGrassetto] = useState(false)

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 20000, padding: isMobile ? '0' : '20px' }}>
      <div style={{ background: 'white', borderRadius: isMobile ? '0' : '15px', width: isMobile ? '100vw' : '1200px', height: isMobile ? '100vh' : '800px', display: 'flex', flexDirection: 'column' }}>
        {/* HEADER - IDENTICO a selezione articoli */}
        <div style={{ 
          display: 'flex', 
          flexDirection: isMobile ? 'column' : 'row',
          justifyContent: 'space-between', 
          alignItems: 'center', 
          padding: isMobile ? '60px 20px 15px' : '20px 55px 20px 30px', 
          background: 'white', 
          borderBottom: '1px solid #e0e0e0',
          borderRadius: isMobile ? '0' : '15px 15px 0 0',
          position: 'relative',
          gap: isMobile ? '10px' : 0
        }}>
          {!isMobile && <div style={{ width: '90px' }}></div>}
          
          {/* Titolo centrato */}
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: isMobile ? '19px' : '20px', fontWeight: 'bold' }}>{weekend.nome_gp}</div>
            <div style={{ fontSize: '13px', color: '#666' }}>{formattaIntervalloData(weekend)}</div>
          </div>
          
          {/* Bottone Menu */}
          <div style={{ position: 'relative' }}>
            <button 
              onClick={() => setShowMenu(!showMenu)} 
              style={{ 
                padding: isMobile ? '10px 18px' : '8px 16px', 
                background: '#007AFF', 
                color: 'white', 
                border: 'none', 
                borderRadius: '10px', 
                cursor: 'pointer', 
                fontSize: '14px', 
                fontWeight: '600',
                whiteSpace: 'nowrap'
              }}
            >
              Menu
            </button>
            {showMenu && (
              <div style={{ position: 'absolute', right: 0, top: '100%', marginTop: '5px', background: 'white', border: '1px solid #ddd', borderRadius: '10px', boxShadow: '0 4px 10px rgba(0,0,0,0.2)', zIndex: 1000, minWidth: isMobile ? '180px' : '220px', overflow: 'hidden' }}>
                <button 
                  onClick={() => { setShowExport(true); setShowMenu(false) }} 
                  style={{ width: '100%', padding: '14px 20px', background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '15px', fontWeight: '500', minHeight: '48px', display: 'block' }}
                >
                  Esporta JPEG
                </button>
                <button 
                  onClick={() => { setShowGrassetto(true); setShowMenu(false) }} 
                  style={{ width: '100%', padding: '14px 20px', background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '15px', fontWeight: '500', minHeight: '48px', display: 'block', borderTop: '1px solid #eee' }}
                >
                  Aggiorna Grassetto
                </button>
                <button 
                  onClick={() => { setShowModifica(true); setShowMenu(false) }} 
                  style={{ width: '100%', padding: '14px 20px', background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', fontSize: '15px', fontWeight: '500', minHeight: '48px', display: 'block', borderTop: '1px solid #eee' }}
                >
                  Modifica Tabella
                </button>
              </div>
            )}
          </div>
          <button onClick={onClose} aria-label="Chiudi" style={{ position: 'absolute', top: isMobile ? '65px' : '28px', right: '15px', background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
        </div>

        {/* TAB BAR - MIGLIORAMENTO 1: Rimozione tab Log */}
        <div style={{ 
          display: 'flex', 
          borderBottom: '1px solid #e0e0e0', 
          padding: isMobile ? '0 5px' : '0 30px', 
          overflowX: 'hidden', // Impedisce lo scroll laterale ora che sono spalmati
          justifyContent: isMobile ? 'center' : 'flex-start'
        }}>
          {[
            { id: 'riepilogo', label: 'Riepilogo', icon: '' },
            { id: 'tabella', label: 'Tabella', icon: '' },
            { id: 'nonAssegnati', label: isMobile ? 'Non Ass.' : 'Non Assegnati', icon: '' }
          ].map(tab => (
            <button 
              key={tab.id} 
              onClick={() => setSelectedTab(tab.id)} 
              style={{ 
                flex: 1, // Spalma i tasti in parti uguali (33% ciascuno)
                textAlign: 'center', // Centra il testo nel nuovo spazio largo
                padding: isMobile ? '12px 5px' : '12px', 
                background: selectedTab === tab.id ? '#007AFF1A' : 'transparent', 
                border: 'none', 
                borderBottom: selectedTab === tab.id ? '2px solid #007AFF' : '2px solid transparent', 
                color: selectedTab === tab.id ? '#007AFF' : '#666', 
                cursor: 'pointer', 
                fontSize: isMobile ? '13px' : '14px', 
                fontWeight: '600', 
                whiteSpace: 'nowrap' 
              }}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        {/* CONTENT */}
        <div style={{ flex: 1, overflow: 'auto' }}>
          {selectedTab === 'riepilogo' && <AdminRiepilogoTab weekend={weekend} articoli={articoli} isMobile={isMobile} />}
          {selectedTab === 'tabella' && <AdminTabellaTab weekend={weekend} articoli={articoli} isMobile={isMobile} nomeRedattore={nomeRedattore} />}
          {selectedTab === 'nonAssegnati' && <AdminNonAssegnatiTab weekend={weekend} articoli={articoli} isMobile={isMobile} />}
        </div>

        {/* MODALS */}
        {showModifica && <ModificaTabellaModal weekend={weekend} articoli={articoli} onClose={() => { setShowModifica(false); onRefresh() }} />}
        {showExport && <ExportJPEGModal weekend={weekend} articoli={articoli} onClose={() => setShowExport(false)} />}
      </div>
    </div>
  )
}

// MIGLIORAMENTO 3: Riepilogo con giorni invece di pallini
function AdminRiepilogoTab({ weekend, articoli, isMobile }) {
  const totale = articoli.length
  const assegnati = articoli.filter(a => a.stato === 'assegnato').length
  const percentuale = totale > 0 ? Math.round((assegnati / totale) * 100) : 0
  
  const articoliPerGiorno = GIORNI_WEEKEND.map(g => {
    const arts = articoli.filter(a => a.giorno === g.id)
    const ass = arts.filter(a => a.stato === 'assegnato').length
    return { giorno: g, totale: arts.length, assegnati: ass, percentuale: arts.length > 0 ? Math.round((ass / arts.length) * 100) : 0 }
  })

  return (
    <div style={{ padding: isMobile ? '15px' : '30px' }}>
      <div style={{ marginBottom: isMobile ? '20px' : '30px' }}>
        <div style={{ fontSize: isMobile ? '16px' : '18px', fontWeight: 'bold', marginBottom: '15px' }}>📊 STATO ASSEGNAZIONI</div>
        <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? '15px' : '20px' }}>
          <div style={{ flex: 1, padding: isMobile ? '15px' : '20px', background: percentuale > 70 ? '#34C7591A' : '#FF95001A', borderRadius: '15px', textAlign: 'center' }}>
            <div style={{ fontSize: isMobile ? '13px' : '14px', color: '#666', marginBottom: '5px' }}>Completamento</div>
            <div style={{ fontSize: isMobile ? '28px' : '36px', fontWeight: 'bold', color: percentuale > 70 ? '#34C759' : '#FF9500' }}>{percentuale}%</div>
          </div>
          <div style={{ flex: 1, padding: isMobile ? '15px' : '20px', background: '#007AFF1A', borderRadius: '15px', textAlign: 'center' }}>
            <div style={{ fontSize: isMobile ? '13px' : '14px', color: '#666', marginBottom: '5px' }}>Articoli Assegnati</div>
            <div style={{ fontSize: isMobile ? '28px' : '36px', fontWeight: 'bold', color: '#007AFF' }}>{assegnati}/{totale}</div>
          </div>
          <div style={{ flex: 1, padding: isMobile ? '15px' : '20px', background: '#AF52DE1A', borderRadius: '15px', textAlign: 'center' }}>
            <div style={{ fontSize: isMobile ? '13px' : '14px', color: '#666', marginBottom: '5px' }}>Redattori</div>
            <div style={{ fontSize: isMobile ? '28px' : '36px', fontWeight: 'bold', color: '#AF52DE' }}>{weekend.redattori?.length || 0}</div>
          </div>
        </div>
      </div>

      <div style={{ marginBottom: isMobile ? '20px' : '30px' }}>
        <div style={{ fontSize: isMobile ? '16px' : '18px', fontWeight: 'bold', marginBottom: '15px' }}>PROGRESSI PER GIORNO</div>
        {articoliPerGiorno.map(({ giorno, totale, assegnati, percentuale }) => (
          <div key={giorno.id} style={{ marginBottom: isMobile ? '12px' : '15px', padding: isMobile ? '12px' : '15px', background: 'white', borderRadius: '10px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: isMobile ? '13px' : '14px' }}>
              <span style={{ fontWeight: '600' }}>{giorno.emoji} {giorno.nome}</span>
              <span style={{ color: '#666' }}>{assegnati}/{totale} ({percentuale}%)</span>
            </div>
            <div style={{ height: isMobile ? '6px' : '8px', background: '#eee', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ width: `${percentuale}%`, height: '100%', background: giorno.colore.replace('0.3', '1') }}></div>
            </div>
          </div>
        ))}
      </div>

      <div>
        <div style={{ fontSize: isMobile ? '16px' : '18px', fontWeight: 'bold', marginBottom: '15px' }}>👥 REDATTORI</div>
        {weekend.redattori?.sort().map(r => {
          const articoliRedattore = articoli.filter(a => a.assegnato_a === r)
          return (
            <div key={r} style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', justifyContent: 'space-between', alignItems: isMobile ? 'flex-start' : 'center', padding: isMobile ? '12px' : '15px', background: 'white', borderRadius: '10px', marginBottom: '10px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)', gap: isMobile ? '10px' : '0' }}>
              <div>
                <div style={{ fontSize: isMobile ? '15px' : '16px', fontWeight: '600' }}>{r}</div>
                <div style={{ fontSize: isMobile ? '11px' : '12px', color: '#666' }}>{articoliRedattore.length} articoli confermati</div>
              </div>
              {/* MIGLIORAMENTO 3: Giorni invece di pallini */}
              <div style={{ display: 'flex', gap: isMobile ? '8px' : '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                {GIORNI_WEEKEND.map(g => {
                  const count = articoliRedattore.filter(a => a.giorno === g.id).length
                  return count > 0 ? (
                    <div key={g.id} style={{ padding: isMobile ? '3px 8px' : '4px 10px', background: g.colore, borderRadius: '6px', fontSize: isMobile ? '11px' : '12px', fontWeight: '600' }}>
                      {g.emoji} {count}
                    </div>
                  ) : null
                })}
                {articoliRedattore.length > 0 ? <span style={{ color: '#34C759', fontSize: isMobile ? '16px' : '18px' }}>✓</span> : <span style={{ color: '#FF9500', fontSize: isMobile ? '11px' : '12px' }}>Non confermato</span>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function AdminTabellaTab({ weekend, articoli, isMobile, nomeRedattore }) {
  const [zoom, setZoom] = useState(1)
  const redattoriOrdinati = [...(weekend.redattori || [])].sort()
  const articoliPerGiorno = GIORNI_WEEKEND.map(g => ({ giorno: g, articoli: articoli.filter(a => a.giorno === g.id) }))

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '15px', padding: '15px', borderBottom: '1px solid #e0e0e0' }}>
        <span style={{ fontSize: '13px', color: '#666', fontWeight: 'bold' }}>🔍 Zoom: {Math.round(zoom * 100)}%</span>
        <button onClick={() => setZoom(Math.max(0.5, zoom - 0.25))} disabled={zoom <= 0.5} style={{ padding: '6px 12px', background: zoom > 0.5 ? '#007AFF' : '#ccc', color: 'white', border: 'none', borderRadius: '6px', cursor: zoom > 0.5 ? 'pointer' : 'not-allowed', fontWeight: 'bold' }}>−</button>
        <button onClick={() => setZoom(1)} style={{ padding: '6px 16px', background: '#34C759', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>100%</button>
        <button onClick={() => setZoom(Math.min(2.5, zoom + 0.25))} disabled={zoom >= 2.5} style={{ padding: '6px 12px', background: zoom < 2.5 ? '#007AFF' : '#ccc', color: 'white', border: 'none', borderRadius: '6px', cursor: zoom < 2.5 ? 'pointer' : 'not-allowed', fontWeight: 'bold' }}>+</button>
      </div>
      <div style={{ overflowX: isMobile ? 'auto' : 'visible', WebkitOverflowScrolling: 'touch' }}>
          <table style={{ borderCollapse: 'collapse', width: 'auto', transform: `scale(${zoom})`, transformOrigin: 'top left', minWidth: isMobile ? '800px' : 'auto' }}>
          <thead>
            <tr>
              <th style={{ border: '1px solid black', padding: '10px', background: '#ddd', fontWeight: 'bold', fontSize: '12px', width: '120px' }}>GIORNO</th>
              {redattoriOrdinati.map(r => {
                const isMia = r === nomeRedattore
                return (
                  <th key={r} style={{ border: isMia ? '3px solid #D4AF37' : '1px solid black', padding: '10px', background: '#f0f0f0', fontWeight: 'bold', fontSize: '11px', width: '120px' }}>{r}</th>
                )
              })}
              <th style={{ border: '1px solid black', padding: '10px', background: '#FFE5CC', fontWeight: 'bold', fontSize: '12px', width: '120px' }}>Liberi</th>
            </tr>
          </thead>
          <tbody>
            {articoliPerGiorno.map(({ giorno, articoli: arts }) => {
              const liberi = arts.filter(a => a.stato === 'libero')
              return (
                <tr key={giorno.id}>
                  <td style={{ border: '1px solid black', padding: '10px', background: giorno.colore, fontWeight: 'bold', fontSize: '11px', textAlign: 'center', verticalAlign: 'top' }}>
                    <div style={{ fontSize: '16px', marginBottom: '5px' }}>{giorno.emoji}</div>
                    <div>{giorno.nome.toUpperCase()}</div>
                  </td>
                  {redattoriOrdinati.map(r => {
                    const articoliRedattore = arts.filter(a => a.assegnato_a === r)
                    const isMia = r === nomeRedattore
                    return (
                      <td key={r} style={{ border: isMia ? '3px solid #D4AF37' : '1px solid #ccc', padding: '8px', background: giorno.colore.replace('0.3', '0.15'), fontSize: '9px', verticalAlign: 'top', height: '120px', overflow: 'auto' }}>
                        {articoliRedattore.map(a => (
                          <div key={a.id} style={{ marginBottom: '4px' }}>{renderTextWithBold(a.titolo, a.range_grassetto)}</div>
                        ))}
                      </td>
                    )
                  })}
                  <td style={{ border: '1px solid #ccc', padding: '8px', background: giorno.colore.replace('0.3', '0.3'), fontSize: '9px', verticalAlign: 'top', height: '120px', overflow: 'auto' }}>
                    {liberi.map(a => (
                      <div key={a.id} style={{ marginBottom: '4px' }}>{renderTextWithBold(a.titolo, a.range_grassetto)}</div>
                    ))}
                  </td>
                </tr>
              )
            })}
            <tr>
              <td style={{ border: '1px solid black', padding: '10px', background: '#ddd', fontWeight: 'bold', fontSize: '12px', textAlign: 'center' }}>TOT</td>
              {redattoriOrdinati.map(r => {
                const tot = articoli.filter(a => a.assegnato_a === r).length
                const isMia = r === nomeRedattore
                return (<td key={r} style={{ border: isMia ? '3px solid #D4AF37' : '1px solid black', padding: '10px', background: '#f0f0f0', fontWeight: 'bold', fontSize: '12px', textAlign: 'center' }}>{tot}</td>)
              })}
              <td style={{ border: '1px solid black', padding: '10px', background: '#FFE5CC', fontWeight: 'bold', fontSize: '12px', textAlign: 'center' }}>{articoli.filter(a => a.stato === 'libero').length}</td>
            </tr>
          </tbody>
        </table>
      </div>
   {isMobile && (
          <div style={{ fontSize: '11px', color: '#666', fontStyle: 'italic', marginTop: '10px', textAlign: 'center' }}>
            ← Scorri orizzontalmente per vedere tutti i redattori →
          </div>
        )}
      </div>
  )
}

// MIGLIORAMENTO 4: Non assegnati con accordion per giorno
function AdminNonAssegnatiTab({ weekend, articoli, isMobile }) {
  const [expandedDays, setExpandedDays] = useState(new Set())
  const nonAssegnati = articoli.filter(a => a.stato === 'libero')
  const perGiorno = GIORNI_WEEKEND.map(g => ({ giorno: g, articoli: nonAssegnati.filter(a => a.giorno === g.id) }))

  function toggleGiorno(giornoId) {
    const newSet = new Set(expandedDays)
    if (newSet.has(giornoId)) newSet.delete(giornoId)
    else newSet.add(giornoId)
    setExpandedDays(newSet)
  }

  return (
    <div style={{ padding: '30px' }}>
      <div style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '15px' }}>ARTICOLI NON ASSEGNATI ({nonAssegnati.length})</div>
      {nonAssegnati.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px', color: '#666' }}>
          <div style={{ fontSize: '48px', marginBottom: '15px' }}>✅</div>
          <div style={{ fontSize: '18px', fontWeight: '600' }}>Tutti gli articoli sono stati assegnati!</div>
        </div>
      ) : (
        perGiorno.map(({ giorno, articoli: arts }) => (
          arts.length > 0 && (
            <div key={giorno.id} style={{ 
              marginBottom: '15px',
              border: expandedDays.has(giorno.id) ? `3px solid ${giorno.colore.replace('0.3', '1')}` : 'none',
              borderRadius: '10px',
              transition: 'border 0.2s ease'
            }}>
              <button onClick={() => toggleGiorno(giorno.id)} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 15px', background: giorno.colore, border: 'none', borderRadius: '10px', cursor: 'pointer', fontSize: '16px', fontWeight: '600' }}>
                <span>{giorno.emoji} {giorno.nome} ({arts.length})</span>
                <span>{expandedDays.has(giorno.id) ? '▲' : '▼'}</span>
              </button>
              {expandedDays.has(giorno.id) && (
                <div style={{ marginTop: '10px', paddingLeft: '15px' }}>
                  {arts.map(a => (
                    <div key={a.id} style={{ padding: '10px 15px', background: 'white', borderRadius: '8px', marginBottom: '8px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)' }}>
                      <div style={{ fontSize: '14px' }}>{renderTextWithBold(a.titolo, a.range_grassetto)}</div>
                      <div style={{ fontSize: '12px', color: '#666', marginTop: '5px' }}>
                        {CATEGORIE.find(c => c.id === a.categoria)?.nome}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        ))
      )}
    </div>
  )
}


// ===== MODIFICA TABELLA MODAL =====

function ModificaTabellaModal({ weekend, articoli, onClose }) {
  const [selectedSection, setSelectedSection] = useState('redattori')
  
  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 30000 }}>
      <div style={{ background: 'white', borderRadius: '15px', width: '900px', height: '700px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 30px', borderBottom: '1px solid #e0e0e0' }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold' }}>Modifica Tabella</div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
        </div>

        <div style={{ display: 'flex', gap: '10px', padding: '15px 30px', borderBottom: '1px solid #e0e0e0' }}>
          {[
            { id: 'redattori', label: 'Redattori' },
            { id: 'articoli', label: 'Articoli' }
          ].map(sec => (
            <button key={sec.id} onClick={() => setSelectedSection(sec.id)} style={{ flex: 1, padding: '10px', background: selectedSection === sec.id ? '#007AFF' : '#f0f0f0', color: selectedSection === sec.id ? 'white' : '#333', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' }}>
              {sec.label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, overflow: 'auto' }}>
          {selectedSection === 'redattori' && <ModificaRedattoriSection weekend={weekend} articoli={articoli} onUpdate={onClose} />}
          {selectedSection === 'articoli' && <ModificaArticoliSection weekend={weekend} articoli={articoli} onUpdate={onClose} />}
        </div>
      </div>
    </div>
  )
}

function ModificaRedattoriSection({ weekend, articoli, onUpdate }) {
  const [redattori, setRedattori] = useState(new Set(weekend.redattori || []))
  const [nuovoRedattore, setNuovoRedattore] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(null)

  async function salvaRedattori() {
    setSalvando(true)
    const { error } = await supabase.from('disponibilita_weekend').update({ redattori: Array.from(redattori).sort() }).eq('id', weekend.id)
    if (error) console.error('Errore:', error)
    else alert('✅ Redattori aggiornati!')
    setSalvando(false)
    onUpdate()
  }

  async function eliminaRedattore(r) {
    setSalvando(true)
    await supabase.from('articoli').update({ stato: 'libero', assegnato_a: null }).eq('weekend_id', weekend.id).eq('assegnato_a', r)
    const newSet = new Set(redattori)
    newSet.delete(r)
    setRedattori(newSet)
    await supabase.from('disponibilita_weekend').update({ redattori: Array.from(newSet).sort() }).eq('id', weekend.id)
    setSalvando(false)
    setDeleteConfirm(null)
    alert('✅ Redattore eliminato!')
    onUpdate()
  }

  return (
    <div style={{ padding: '30px' }}>
      <div style={{ marginBottom: '25px', padding: '20px', background: '#34C7591A', borderRadius: '10px' }}>
        <div style={{ fontSize: '16px', fontWeight: '600', marginBottom: '10px' }}>Aggiungi Redattore</div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <input type="text" placeholder="Nome redattore..." value={nuovoRedattore} onChange={e => setNuovoRedattore(e.target.value)} onKeyPress={e => { if (e.key === 'Enter' && nuovoRedattore.trim() && !redattori.has(nuovoRedattore.trim())) { setRedattori(new Set([...redattori, nuovoRedattore.trim()])); setNuovoRedattore('') }}} style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '14px' }} />
          <button onClick={() => { if (nuovoRedattore.trim() && !redattori.has(nuovoRedattore.trim())) { setRedattori(new Set([...redattori, nuovoRedattore.trim()])); setNuovoRedattore('') }}} style={{ padding: '10px 20px', background: '#34C759', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>+ Aggiungi</button>
        </div>
      </div>

      <div style={{ marginBottom: '25px' }}>
        <div style={{ fontSize: '16px', fontWeight: '600', marginBottom: '10px' }}>Redattori ({redattori.size})</div>
        {Array.from(redattori).sort().map(r => {
          const count = articoli.filter(a => a.assegnato_a === r).length
          return (
            <div key={r} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 15px', background: 'white', borderRadius: '8px', marginBottom: '8px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)' }}>
              <div>
                <div style={{ fontSize: '14px', fontWeight: '600' }}>{r}</div>
                {count > 0 && <div style={{ fontSize: '12px', color: '#666' }}>{count} articoli assegnati</div>}
              </div>
              <button onClick={() => setDeleteConfirm(r)} style={{ background: 'none', border: 'none', color: '#FF3B30', cursor: 'pointer', fontSize: '18px' }}>✕</button>
            </div>
          )
        })}
      </div>

      <button onClick={salvaRedattori} disabled={salvando} style={{ width: '100%', padding: '12px', background: salvando ? '#ccc' : '#34C759', color: 'white', border: 'none', borderRadius: '10px', cursor: salvando ? 'not-allowed' : 'pointer', fontWeight: 'bold', fontSize: '16px' }}>
        {salvando ? 'Salvataggio...' : 'Salva Redattori'}
      </button>

      {deleteConfirm && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 40000 }}>
          <div style={{ background: 'white', padding: '30px', borderRadius: '15px', maxWidth: '400px' }}>
            <div style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '15px' }}>Elimina Redattore</div>
            <div style={{ marginBottom: '20px', color: '#666' }}>
              Vuoi eliminare '{deleteConfirm}'?<br/><br/>
              {articoli.filter(a => a.assegnato_a === deleteConfirm).length} articoli verranno rilasciati.
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button onClick={() => setDeleteConfirm(null)} style={{ padding: '10px 20px', background: '#f0f0f0', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Annulla</button>
              <button onClick={() => eliminaRedattore(deleteConfirm)} style={{ padding: '10px 20px', background: '#FF3B30', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Elimina</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ModificaArticoliSection({ weekend, articoli, onUpdate }) {
  const [articoliLocali, setArticoliLocali] = useState(articoli)
  const [giorno, setGiorno] = useState('giovedi')
  const [categoria, setCategoria] = useState('live')
  const [titolo, setTitolo] = useState('')
  const [rangeGrassetto, setRangeGrassetto] = useState([])
  const [salvando, setSalvando] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [editArticolo, setEditArticolo] = useState(null)

  async function aggiungiArticolo() {
    if (!titolo.trim()) return
    setSalvando(true)
    
    // Aggiungi articolo al weekend
    const { error: errorArticolo } = await supabase.from('articoli').insert({ weekend_id: weekend.id, titolo: titolo.trim(), categoria, giorno, stato: 'libero', range_grassetto: rangeGrassetto, critico: false })
    
    if (!errorArticolo && weekend.categoria_id) {
      // Sincronizza al template della categoria
      try {
        const { data: templates } = await supabase
          .from('template_articoli')
          .select('*')
          .eq('categoria_id', weekend.categoria_id)
          .order('nome')
          .limit(1)
        
        if (templates && templates.length > 0) {
          const template = templates[0]
          const articoliTemplate = template.articoli || []
          
          // Aggiungi al template (duplicati inclusi)
          const articoliAggiornati = [...articoliTemplate, { titolo: titolo.trim(), categoria, giorno, range_grassetto: rangeGrassetto, critico: false }]
          await supabase.from('template_articoli').update({ articoli: articoliAggiornati }).eq('id', template.id)
        }
      } catch (err) {
        console.error('Errore sincronizzazione template:', err)
      }
    }
    
    if (errorArticolo) console.error('Errore:', errorArticolo)
    else { 
      // Aggiorna localmente senza chiudere la modale
      setArticoliLocali([...articoliLocali, { weekend_id: weekend.id, titolo: titolo.trim(), categoria, giorno, stato: 'libero', range_grassetto: rangeGrassetto, id: Date.now() }])
      alert('✅ Articolo aggiunto!')
      setTitolo('')
      setRangeGrassetto([])
      // Ricarica per tutti gli utenti
      onUpdate()
    }
    setSalvando(false)
  }

  async function modificaArticolo() {
    if (!editArticolo || !titolo.trim()) return
    setSalvando(true)
    
    // Modifica articolo nel weekend
    const { error: errorArticolo } = await supabase.from('articoli').update({ titolo: titolo.trim(), categoria, giorno, range_grassetto: rangeGrassetto }).eq('id', editArticolo.id)
    
    if (!errorArticolo && weekend.categoria_id) {
      // Sincronizza al template della categoria
      try {
        const { data: templates } = await supabase
          .from('template_articoli')
          .select('*')
          .eq('categoria_id', weekend.categoria_id)
          .order('nome')
          .limit(1)
        
        if (templates && templates.length > 0) {
          const template = templates[0]
          const articoliTemplate = template.articoli || []
          
          // Trova e aggiorna l'articolo nel template
          const indexArticolo = articoliTemplate.findIndex(a => 
            a.titolo === editArticolo.titolo && 
            a.categoria === editArticolo.categoria && 
            a.giorno === editArticolo.giorno
          )
          
          if (indexArticolo !== -1) {
            // Aggiorna l'articolo esistente nel template
            articoliTemplate[indexArticolo] = { titolo: titolo.trim(), categoria, giorno, range_grassetto: rangeGrassetto }
            await supabase.from('template_articoli').update({ articoli: articoliTemplate }).eq('id', template.id)
          } else {
            // Se non trovato, aggiungi il nuovo e rimuovi il vecchio
            const articoliAggiornati = articoliTemplate.filter(a => !(
              a.titolo === editArticolo.titolo && 
              a.categoria === editArticolo.categoria && 
              a.giorno === editArticolo.giorno
            ))
            articoliAggiornati.push({ titolo: titolo.trim(), categoria, giorno, range_grassetto: rangeGrassetto })
            await supabase.from('template_articoli').update({ articoli: articoliAggiornati }).eq('id', template.id)
          }
        }
      } catch (err) {
        console.error('Errore sincronizzazione template:', err)
      }
    }
    
    if (errorArticolo) console.error('Errore:', errorArticolo)
    else { 
      // Aggiorna localmente senza chiudere la modale
      const newArticoli = [...articoliLocali]
      const idx = newArticoli.findIndex(a => a.id === editArticolo.id)
      if (idx !== -1) {
        newArticoli[idx] = { ...newArticoli[idx], titolo: titolo.trim(), categoria, giorno, range_grassetto: rangeGrassetto }
        setArticoliLocali(newArticoli)
      }
      alert('✅ Articolo modificato!')
      setEditArticolo(null)
      setTitolo('')
      setRangeGrassetto([])
      // Ricarica per tutti gli utenti
      onUpdate()
    }
    setSalvando(false)
  }

  async function eliminaArticolo(id) {
    setSalvando(true)
    
    // Elimina articolo dal weekend
    const { error: errorElimina } = await supabase.from('articoli').delete().eq('id', id)
    
    if (!errorElimina && weekend.categoria_id && deleteConfirm) {
      // Sincronizza al template della categoria (rimuovi UNO con lo stesso titolo+categoria+giorno)
      try {
        const { data: templates } = await supabase
          .from('template_articoli')
          .select('*')
          .eq('categoria_id', weekend.categoria_id)
          .order('nome')
          .limit(1)
        
        if (templates && templates.length > 0) {
          const template = templates[0]
          const articoliTemplate = template.articoli || []
          
          // Trova il primo articolo con lo stesso titolo, categoria e giorno e rimuovilo
          let trovato = false
          const articoliAggiornati = articoliTemplate.filter(a => {
            if (!trovato && a.titolo === deleteConfirm.titolo && a.categoria === deleteConfirm.categoria && a.giorno === deleteConfirm.giorno) {
              trovato = true
              return false // Rimuovi solo il primo
            }
            return true
          })
          
          await supabase.from('template_articoli').update({ articoli: articoliAggiornati }).eq('id', template.id)
        }
      } catch (err) {
        console.error('Errore sincronizzazione template:', err)
      }
    }
    
    if (errorElimina) console.error('Errore:', errorElimina)
    else {
      // Aggiorna localmente senza chiudere la modale
      setArticoliLocali(articoliLocali.filter(a => a.id !== id))
      alert('✅ Articolo eliminato!')
      // Ricarica per tutti gli utenti
      onUpdate()
    }
    setSalvando(false)
    setDeleteConfirm(null)
  }

  function iniziaModifica(a) {
    setEditArticolo(a)
    setTitolo(a.titolo)
    setCategoria(a.categoria)
    setGiorno(a.giorno)
    setRangeGrassetto(a.range_grassetto || [])
  }

  return (
    <div style={{ padding: '30px' }}>
      <div style={{ marginBottom: '25px', padding: '20px', background: '#34C7591A', borderRadius: '10px' }}>
        <div style={{ fontSize: '16px', fontWeight: '600', marginBottom: '15px' }}>{editArticolo ? 'Modifica Articolo' : 'Aggiungi Articolo'}</div>
        
        {/* MIGLIORAMENTO 5: Menu dropdown più grandi e puliti */}
        <div style={{ display: 'flex', gap: '15px', marginBottom: '20px' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '13px', fontWeight: '600', marginBottom: '8px', color: '#666' }}>Giorno</div>
            <select value={giorno} onChange={e => setGiorno(e.target.value)} style={{ width: '100%', padding: '12px 15px', borderRadius: '10px', border: '2px solid #ddd', fontSize: '15px', fontWeight: '500', cursor: 'pointer', background: 'white' }}>
              {GIORNI_WEEKEND.map(g => <option key={g.id} value={g.id}>{g.emoji} {g.nome}</option>)}
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '13px', fontWeight: '600', marginBottom: '8px', color: '#666' }}>Categoria</div>
            <select value={categoria} onChange={e => setCategoria(e.target.value)} style={{ width: '100%', padding: '12px 15px', borderRadius: '10px', border: '2px solid #ddd', fontSize: '15px', fontWeight: '500', cursor: 'pointer', background: 'white' }}>
              {CATEGORIE.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </div>
        </div>

        <RichTextEditor text={titolo} rangeGrassetto={rangeGrassetto} onChange={setTitolo} onRangesChange={setRangeGrassetto} />

        <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
          {editArticolo && (
            <button onClick={() => { setEditArticolo(null); setTitolo(''); setRangeGrassetto([]) }} style={{ padding: '10px 20px', background: '#f0f0f0', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Annulla</button>
          )}
          <button onClick={editArticolo ? modificaArticolo : aggiungiArticolo} disabled={!titolo.trim() || salvando} style={{ flex: 1, padding: '10px 20px', background: (!titolo.trim() || salvando) ? '#ccc' : '#34C759', color: 'white', border: 'none', borderRadius: '8px', cursor: (!titolo.trim() || salvando) ? 'not-allowed' : 'pointer', fontWeight: 'bold' }}>
            {salvando ? 'Salvataggio...' : editArticolo ? '✓ Salva Modifiche' : '+ Aggiungi Articolo'}
          </button>
        </div>
      </div>

      <div>
        <div style={{ fontSize: '16px', fontWeight: '600', marginBottom: '10px' }}>Articoli per Giorno</div>
        {GIORNI_WEEKEND.map(g => {
          const arts = articoliLocali.filter(a => a.giorno === g.id)
          return arts.length > 0 ? (
            <div key={g.id} style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '14px', fontWeight: '600', marginBottom: '10px', padding: '10px', background: g.colore, borderRadius: '8px' }}>
                {g.emoji} {g.nome} ({arts.length})
              </div>
              {arts.map(a => (
                <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 15px', background: 'white', borderRadius: '8px', marginBottom: '8px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '14px' }}>{renderTextWithBold(a.titolo, a.range_grassetto)}</div>
                    <div style={{ fontSize: '11px', color: '#666', marginTop: '3px' }}>
                      {CATEGORIE.find(c => c.id === a.categoria)?.nome} {a.assegnato_a && `• ${a.assegnato_a}`}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button onClick={() => iniziaModifica(a)} style={{ background: 'none', border: 'none', color: '#007AFF', cursor: 'pointer', fontSize: '16px' }}></button>
                    <button onClick={() => setDeleteConfirm(a)} style={{ background: 'none', border: 'none', color: '#FF3B30', cursor: 'pointer', fontSize: '16px' }}>✕</button>
                  </div>
                </div>
              ))}
            </div>
          ) : null
        })}
      </div>

      {deleteConfirm && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 40000 }}>
          <div style={{ background: 'white', padding: '30px', borderRadius: '15px', maxWidth: '400px' }}>
            <div style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '15px' }}>Elimina Articolo</div>
            <div style={{ marginBottom: '20px', color: '#666' }}>Sei sicuro di voler eliminare questo articolo?</div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button onClick={() => setDeleteConfirm(null)} style={{ padding: '10px 20px', background: '#f0f0f0', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Annulla</button>
              <button onClick={() => eliminaArticolo(deleteConfirm.id)} style={{ padding: '10px 20px', background: '#FF3B30', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>Elimina</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ===== RICH TEXT EDITOR =====

function RichTextEditor({ text, rangeGrassetto, onChange, onRangesChange }) {
  const words = getWordsFromText(text)

  function toggleWord(word) {
    let newRanges = [...rangeGrassetto]
    let index = 0
    
    while ((index = text.indexOf(word, index)) !== -1) {
      const start = index
      const end = index + word.length
      const existingIndex = newRanges.findIndex(r => r.start === start && r.end === end)
      
      if (existingIndex !== -1) {
        newRanges.splice(existingIndex, 1)
      } else {
        newRanges.push({ start, end })
      }
      
      index = end
    }
    
    newRanges.sort((a, b) => a.start - b.start)
    onRangesChange(newRanges)
  }

  function isWordBold(word) {
    const index = text.indexOf(word)
    if (index === -1) return false
    return rangeGrassetto.some(r => r.start === index && r.end === index + word.length)
  }

  return (
    <div>
      <div style={{ fontSize: '12px', fontWeight: '600', marginBottom: '5px' }}>Titolo Articolo</div>
      <textarea value={text} onChange={e => onChange(e.target.value)} placeholder="Scrivi il titolo..." style={{ width: '100%', minHeight: '80px', padding: '10px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '14px', fontFamily: 'inherit', resize: 'vertical' }} />
      
      {text && (
        <>
          <div style={{ fontSize: '12px', fontWeight: '600', marginTop: '10px', marginBottom: '5px' }}>👁️ Anteprima:</div>
          <div style={{ padding: '10px', background: '#007AFF1A', borderRadius: '8px', fontSize: '14px', marginBottom: '10px' }}>
            {renderTextWithBold(text, rangeGrassetto)}
          </div>
          
          <div style={{ fontSize: '12px', fontWeight: '600', marginBottom: '8px' }}>
            🔤 Clicca per mettere in grassetto:
            {rangeGrassetto.length > 0 && (
              <button onClick={() => onRangesChange([])} style={{ marginLeft: '10px', padding: '4px 8px', background: '#FF3B301A', color: '#FF3B30', border: 'none', borderRadius: '6px', fontSize: '11px', cursor: 'pointer' }}>
                ✕ Rimuovi tutto
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {words.map(word => (
              <button key={word} onClick={() => toggleWord(word)} style={{ padding: '6px 12px', background: isWordBold(word) ? '#007AFF' : '#f0f0f0', color: isWordBold(word) ? 'white' : '#333', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: isWordBold(word) ? 'bold' : 'normal' }}>
                {isWordBold(word) ? '✓' : '○'} {word}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}


// ===== MIGLIORAMENTO 6: EXPORT JPEG VERO CON DIMENSIONI DINAMICHE =====

// ===== AGGIORNA GRASSETTO DA TEMPLATE =====

function AggiornaGrassettoModal({ weekend, articoli, onClose }) {
  const [templates, setTemplates] = useState([])
  const [templateSelezionato, setTemplateSelezionato] = useState(null)
  const [loading, setLoading] = useState(true)
  const [aggiornando, setAggiornando] = useState(false)

  useEffect(() => {
    caricaTemplates()
  }, [])

  async function caricaTemplates() {
    setLoading(true)
    const { data } = await supabase
      .from('template_articoli')
      .select('*')
      .order('nome')
    setTemplates(data || [])
    setLoading(false)
  }

  async function aggiornaGrassetto() {
    if (!templateSelezionato) {
      alert('Seleziona un template')
      return
    }

    if (!confirm('Vuoi aggiornare il grassetto di tutti gli articoli usando questo template?\n\nGli articoli verranno matchati per titolo.')) {
      return
    }

    setAggiornando(true)

    const template = templates.find(t => t.id === parseInt(templateSelezionato))
    if (!template || !template.articoli) {
      alert('Template non valido')
      setAggiornando(false)
      return
    }

    let aggiornati = 0

    // Per ogni articolo del weekend
    for (const articolo of articoli) {
      // Trova articolo corrispondente nel template (match per titolo)
      const articoloTemplate = template.articoli.find(a => a.titolo === articolo.titolo)
      
      if (articoloTemplate && articoloTemplate.range_grassetto) {
        // Aggiorna il range_grassetto
        const { error } = await supabase
          .from('articoli')
          .update({ range_grassetto: articoloTemplate.range_grassetto })
          .eq('id', articolo.id)
        
        if (!error) aggiornati++
      }
    }

    setAggiornando(false)
    alert(`✅ Aggiornati ${aggiornati} articoli su ${articoli.length}`)
    onClose()
  }

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 30000 }}>
      <div style={{ background: 'white', borderRadius: '15px', width: '600px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 30px', borderBottom: '1px solid #e0e0e0' }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold' }}>🔤 Aggiorna Grassetto</div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
        </div>

        <div style={{ padding: '30px' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>Caricamento template...</div>
          ) : (
            <>
              <div style={{ marginBottom: '20px', padding: '15px', background: '#007AFF1A', borderRadius: '10px' }}>
                <div style={{ fontSize: '14px', color: '#007AFF', fontWeight: '600' }}>ℹ️ Come funziona</div>
                <div style={{ fontSize: '13px', color: '#666', marginTop: '8px' }}>
                  Gli articoli verranno matchati per titolo. Se un articolo del weekend ha lo stesso titolo di un articolo nel template, il grassetto verrà copiato dal template.
                </div>
              </div>

              <div style={{ marginBottom: '25px' }}>
                <div style={{ fontSize: '14px', fontWeight: '600', marginBottom: '8px' }}>Seleziona Template</div>
                <select
                  value={templateSelezionato || ''}
                  onChange={e => setTemplateSelezionato(e.target.value)}
                  style={{ 
                    width: '100%', 
                    padding: '12px', 
                    borderRadius: '8px', 
                    border: '1px solid #ddd', 
                    fontSize: '16px',
                    background: 'white',
                    cursor: 'pointer'
                  }}
                >
                  <option value="">-- Scegli template --</option>
                  {templates.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.nome} ({t.articoli?.length || 0} articoli)
                    </option>
                  ))}
                </select>
              </div>

              {templateSelezionato && (
                <div style={{ padding: '15px', background: '#34C7591A', borderRadius: '10px', fontSize: '14px', color: '#34C759', fontWeight: '600' }}>
                  ✓ Pronto per aggiornare {articoli.length} articoli
                </div>
              )}
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: '15px', justifyContent: 'flex-end', padding: '20px 30px', borderTop: '1px solid #e0e0e0' }}>
          <button onClick={onClose} style={{ padding: '10px 20px', background: '#f0f0f0', border: 'none', borderRadius: '10px', cursor: 'pointer' }}>Annulla</button>
          <button 
            onClick={aggiornaGrassetto} 
            disabled={!templateSelezionato || aggiornando || loading} 
            style={{ 
              padding: '10px 20px', 
              background: (!templateSelezionato || aggiornando || loading) ? '#ccc' : '#34C759', 
              color: 'white', 
              border: 'none', 
              borderRadius: '10px', 
              cursor: (!templateSelezionato || aggiornando || loading) ? 'not-allowed' : 'pointer', 
              fontWeight: 'bold' 
            }}
          >
            {aggiornando ? 'Aggiornamento...' : '✓ Aggiorna Grassetto'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ===== EXPORT JPEG MODAL =====

function ExportJPEGModal({ weekend, articoli, onClose }) {
  const [generando, setGenerando] = useState(false)

  async function generaJPEG() {
    setGenerando(true)
    
    try {
      const element = document.getElementById('export-table-hidden')
      if (!element) {
        alert('Errore: elemento non trovato')
        setGenerando(false)
        return
      }

      // Su mobile: crea una versione desktop-style per export
      const isMobile = window.innerWidth <= 768
      let exportElement = element
      let originalStyle = null
      
      if (isMobile) {
        // Clona l'elemento e crea una versione desktop-style
        exportElement = element.cloneNode(true)
        
        // Rimuovi stili mobile e applica stili desktop
        exportElement.style.cssText = `
          position: fixed !important;
          top: 0 !important;
          left: 0 !important;
          width: auto !important;
          height: auto !important;
          background: white !important;
          padding: 40px !important;
          z-index: 99999 !important;
          transform: none !important;
          visibility: visible !important;
          display: block !important;
          min-width: 1200px !important;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
          font-size: 14px !important;
          line-height: 1.4 !important;
          box-sizing: border-box !important;
        `
        
        // Riorganizza header su mobile
        const headerElements = exportElement.querySelectorAll('div[style*="text-align: center"]')
        const titleElement = Array.from(headerElements).find(el => 
          el.style.fontSize === '42px' || el.textContent.includes('Gran Premio')
        )
        const dateElement = Array.from(headerElements).find(el => 
          el.style.fontSize === '18px' || el.textContent.match(/\d{1,2}\s+\w+\s+\d{4}/)
        )
        
        // Trova le info weekend (footer)
        const footerElements = exportElement.querySelectorAll('div')
        const infoWeekendElement = Array.from(footerElements).find(el => 
          el.textContent.includes('Redattori:') || 
          el.textContent.includes('Articoli:') ||
          el.style.marginTop === '6px'
        )
        
        if (titleElement && dateElement) {
          // Crea header unificato con titolo, data e info weekend
          const unifiedHeader = document.createElement('div')
          unifiedHeader.style.cssText = `
            text-align: center !important;
            margin-bottom: 15px !important;
            font-size: 20px !important;
            font-weight: bold !important;
            color: #000 !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 8px !important;
            flex-wrap: nowrap !important;
          `
          
          // Riga 1: Titolo | Data
          const titleRow = document.createElement('div')
          titleRow.style.cssText = `
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 15px !important;
            font-size: 24px !important;
          `
          titleRow.innerHTML = `
            <span>${titleElement.textContent.trim()}</span>
            <span style="font-size: 18px; font-weight: normal;">|</span>
            <span style="font-size: 18px; font-weight: normal;">${dateElement.textContent.trim()}</span>
          `
          
          // Riga 2: Info weekend
          let infoText = ''
          if (infoWeekendElement) {
            infoText = infoWeekendElement.textContent.trim()
          }
          
          const infoRow = document.createElement('div')
          infoRow.style.cssText = `
            font-size: 14px !important;
            font-weight: normal !important;
            color: #666 !important;
            text-align: center !important;
          `
          infoRow.textContent = infoText
          
          unifiedHeader.appendChild(titleRow)
          unifiedHeader.appendChild(infoRow)
          
          // Sostituisci gli header originali nel clone
          if (titleElement.parentNode) {
            titleElement.parentNode.replaceChild(unifiedHeader, titleElement)
          }
          if (dateElement.parentNode && dateElement.parentNode !== unifiedHeader.parentNode) {
            dateElement.parentNode.removeChild(dateElement)
          }
          
          // Rimuovi il footer originale se esiste
          if (infoWeekendElement && infoWeekendElement.parentNode) {
            infoWeekendElement.parentNode.removeChild(infoWeekendElement)
          }
        }
        
        // Forza stili desktop su tutti gli elementi del clone
        const allElements = exportElement.querySelectorAll('*')
        allElements.forEach(el => {
          // Salta header per mantenere stili originali
          if (el.closest('div[style*="text-align: center"]') || 
              el.closest('div[style*="marginBottom:"]')) {
            return
          }
          
          el.style.setProperty('font-family', '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', 'important')
          el.style.setProperty('line-height', '1.4', 'important')
          el.style.setProperty('box-sizing', 'border-box', 'important')
        })
        
        // Aggiungi il clone temporaneamente al DOM
        exportElement.id = 'export-table-temp'
        document.body.appendChild(exportElement)
        
        // Forza il reflow
        await new Promise(resolve => setTimeout(resolve, 300))
      } else {
        // Desktop: rendi visibile l'elemento originale (COMPRIME IL CODICE DESKTOP)
        originalStyle = element.style.cssText
        element.style.cssText = `
          position: fixed !important;
          top: 0 !important;
          left: 0 !important;
          width: auto !important;
          height: auto !important;
          background: white !important;
          padding: 40px !important;
          z-index: 99999 !important;
          transform: none !important;
          visibility: visible !important;
          display: block !important;
          min-width: 800px !important;
        `
        
        await new Promise(resolve => setTimeout(resolve, 300))
      }
      
      // Scorri fino all'inizio
      window.scrollTo(0, 0)
      
      if (isMobile) {
        // MOBILE: Calcola dimensioni reali del contenuto
        const contentWidth = exportElement.scrollWidth
        const contentHeight = exportElement.scrollHeight
        
        // Usa dimensioni del contenuto, ma assicura che siano abbastanza grandi
        const canvasWidth = Math.max(contentWidth, 2365)
        const canvasHeight = Math.max(contentHeight, 1452)
        
        // Genera canvas con dimensioni del contenuto completo
        const canvas = await html2canvas(exportElement, {
          scale: 2,
          backgroundColor: '#ffffff',
          logging: false,
          useCORS: true,
          allowTaint: true,
          width: canvasWidth,
          height: canvasHeight,
          windowWidth: canvasWidth,
          windowHeight: canvasHeight,
          scrollX: 0,
          scrollY: 0,
          x: 0,
          y: 0
        })
        
        // Rimuovi clone temporaneo
        if (exportElement.parentNode) {
          document.body.removeChild(exportElement)
        }
        
        // Se il canvas è più grande di 4730x2904, ridimensiona l'immagine
        if (canvas.width > 4730 || canvas.height > 2904) {
          // Crea un nuovo canvas con le dimensioni esatte 4730x2904
          const resizedCanvas = document.createElement('canvas')
          resizedCanvas.width = 4730
          resizedCanvas.height = 2904
          const ctx = resizedCanvas.getContext('2d')
          
          // Disegna l'immagine originale ridimensionata
          const img = new Image()
          img.onload = function() {
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(0, 0, 4730, 2904)
            
            // Calcola scaling per mantenere aspect ratio
            const scale = Math.min(4730 / img.width, 2904 / img.height)
            const scaledWidth = img.width * scale
            const scaledHeight = img.height * scale
            const x = (4730 - scaledWidth) / 2
            const y = (2904 - scaledHeight) / 2
            
            ctx.drawImage(img, x, y, scaledWidth, scaledHeight)
            
            // Converti in JPEG
            const finalDataUrl = resizedCanvas.toDataURL('image/jpeg', 0.95)
            
            // Download con dimensioni corrette
            const link = document.createElement('a')
            const timestamp = new Date().toISOString().split('T')[0].replace(/-/g, '') + '_' + 
                              new Date().toTimeString().split(' ')[0].replace(/:/g, '')
            link.download = `${weekend.nome_gp.replace(/\s+/g, '_')}_Tabella_${timestamp}.jpg`
            link.href = finalDataUrl
            link.click()
            
            alert('✅ Tabella esportata con successo!')
            onClose()
          }
          img.src = canvas.toDataURL('image/jpeg', 0.95)
          return // Esci per evitare doppio download
        } else {
          // Canvas già delle dimensioni giuste
          const dataUrl = canvas.toDataURL('image/jpeg', 0.95)
          const link = document.createElement('a')
          const timestamp = new Date().toISOString().split('T')[0].replace(/-/g, '') + '_' + 
                            new Date().toTimeString().split(' ')[0].replace(/:/g, '')
          link.download = `${weekend.nome_gp.replace(/\s+/g, '_')}_Tabella_${timestamp}.jpg`
          link.href = dataUrl
          link.click()
          
          alert('✅ Tabella esportata con successo!')
          onClose()
        }
      } else {
        // DESKTOP: Forza dimensioni esatte 4730x2904
        const canvas = await html2canvas(element, {
          scale: 2,
          backgroundColor: '#ffffff',
          logging: false,
          useCORS: true,
          width: 2365, // 4730/2 per scale 2
          height: 1452, // 2904/2 per scale 2
          windowWidth: 2365,
          windowHeight: 1452
        })
        
        // Ripristina stile originale
        element.style.cssText = originalStyle
        
        // Converti in JPEG
        const dataUrl = canvas.toDataURL('image/jpeg', 0.95)
        
        // Download
        const link = document.createElement('a')
        const timestamp = new Date().toISOString().split('T')[0].replace(/-/g, '') + '_' + 
                          new Date().toTimeString().split(' ')[0].replace(/:/g, '')
        link.download = `${weekend.nome_gp.replace(/\s+/g, '_')}_Tabella_${timestamp}.jpg`
        link.href = dataUrl
        link.click()
        
        alert('✅ Tabella esportata con successo!')
        onClose()
      }
    } catch (error) {
      console.error('Errore export:', error)
      alert('❌ Errore durante l\'esportazione: ' + error.message)
    }
    
    setGenerando(false)
  }

  const redattoriOrdinati = [...(weekend.redattori || [])].sort()
  const articoliPerGiorno = GIORNI_WEEKEND.map(g => ({ giorno: g, articoli: articoli.filter(a => a.giorno === g.id) }))
  
  // Calcola altezza celle basata sul contenuto
  const calcolaAltezzaCella = (articoliCella) => {
    const baseHeight = 80
    const lineHeight = 16
    const lines = articoliCella.reduce((sum, a) => sum + Math.ceil(a.titolo.length / 30), 0)
    return Math.max(baseHeight, lines * lineHeight + 20)
  }

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 30000 }}>
      <div style={{ background: 'white', borderRadius: '15px', width: '500px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '30px', textAlign: 'center' }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '20px' }}>Esporta Tabella JPEG</div>
          <div style={{ fontSize: '16px', color: '#666', marginBottom: '10px' }}>Crea un'immagine JPEG della tabella weekend</div>
          <div style={{ fontSize: '20px', fontWeight: '600', marginTop: '20px' }}>{weekend.nome_gp}</div>
          <div style={{ fontSize: '14px', color: '#666', marginTop: '5px' }}>{formattaIntervalloData(weekend)}</div>
          
          {generando && (
            <div style={{ marginTop: '30px', padding: '20px', background: '#f5f5f7', borderRadius: '10px' }}>
              <div>⏳ Generazione in corso...</div>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: '15px', justifyContent: 'flex-end', padding: '20px 30px', borderTop: '1px solid #e0e0e0' }}>
          <button onClick={onClose} style={{ padding: '10px 20px', background: '#f0f0f0', border: 'none', borderRadius: '10px', cursor: 'pointer' }}>Annulla</button>
          <button onClick={generaJPEG} disabled={generando} style={{ padding: '10px 20px', background: generando ? '#ccc' : '#34C759', color: 'white', border: 'none', borderRadius: '10px', cursor: generando ? 'not-allowed' : 'pointer', fontWeight: 'bold' }}>
            {generando ? 'Generazione...' : 'Genera e Salva JPEG'}
          </button>
        </div>
      </div>

      {/* TABELLA NASCOSTA PER EXPORT - DIMENSIONI DINAMICHE */}
      <div style={{ position: 'fixed', top: '-20000px', left: '-20000px' }}>
        <div id="export-table-hidden" style={{ background: 'white', padding: '40px', width: 'fit-content' }}>
          {/* HEADER */}
          <div style={{ textAlign: 'center', marginBottom: '30px' }}>
            <div style={{ fontSize: '42px', fontWeight: 'bold', marginBottom: '10px', color: '#000' }}>{weekend.nome_gp}</div>
            <div style={{ fontSize: '20px', fontWeight: '600', color: '#666', marginBottom: '8px' }}>DISPONIBILITÀ WEEKEND REDATTORI</div>
            <div style={{ fontSize: '16px', color: '#999' }}>{formattaIntervalloData(weekend)}</div>
          </div>

          {/* TABELLA */}
          <table style={{ borderCollapse: 'collapse', width: 'auto', margin: '0 auto' }}>
            <thead>
              <tr>
                <th style={{ border: '1px solid #000', padding: '12px', background: '#ddd', fontWeight: 'bold', fontSize: '14px', minWidth: '100px', textAlign: 'center' }}>GIORNO</th>
                {redattoriOrdinati.map(r => (
                  <th key={r} style={{ border: '1px solid #000', padding: '12px', background: '#f0f0f0', fontWeight: 'bold', fontSize: '13px', minWidth: '140px', textAlign: 'center' }}>{r}</th>
                ))}
                <th style={{ border: '1px solid #000', padding: '12px', background: '#FFE5CC', fontWeight: 'bold', fontSize: '14px', minWidth: '140px', textAlign: 'center' }}>Liberi</th>
              </tr>
            </thead>
            <tbody>
              {articoliPerGiorno.map(({ giorno, articoli: arts }) => {
                const liberi = arts.filter(a => a.stato === 'libero')
                const maxArticoliPerCella = Math.max(
                  ...redattoriOrdinati.map(r => arts.filter(a => a.assegnato_a === r).length),
                  liberi.length,
                  1
                )
                const altezzaCella = calcolaAltezzaCella([...arts])
                
                return (
                  <tr key={giorno.id}>
                    <td style={{ border: '1px solid #000', padding: '12px', background: giorno.colore, fontWeight: 'bold', fontSize: '13px', textAlign: 'center', verticalAlign: 'middle', minHeight: `${altezzaCella}px` }}>
                      <div style={{ fontSize: '24px', marginBottom: '6px' }}>{giorno.emoji}</div>
                      <div style={{ fontSize: '12px', fontWeight: 'bold' }}>{giorno.nome.toUpperCase()}</div>
                    </td>
                    {redattoriOrdinati.map(r => {
                      const articoliRedattore = arts.filter(a => a.assegnato_a === r)
                      return (
                        <td key={r} style={{ border: '1px solid #ccc', padding: '10px', background: giorno.colore.replace('0.3', '0.1'), fontSize: '11px', verticalAlign: 'top', minHeight: `${altezzaCella}px`, lineHeight: '1.4' }}>
                          {articoliRedattore.map((a, idx) => (
                            <div key={a.id} style={{ marginBottom: idx < articoliRedattore.length - 1 ? '6px' : '0' }}>
                              {renderTextWithBold(a.titolo, a.range_grassetto)}
                            </div>
                          ))}
                        </td>
                      )
                    })}
                    <td style={{ border: '1px solid #ccc', padding: '10px', background: giorno.colore.replace('0.3', '0.25'), fontSize: '11px', verticalAlign: 'top', minHeight: `${altezzaCella}px`, lineHeight: '1.4' }}>
                      {liberi.map((a, idx) => (
                        <div key={a.id} style={{ marginBottom: idx < liberi.length - 1 ? '6px' : '0' }}>
                          {renderTextWithBold(a.titolo, a.range_grassetto)}
                        </div>
                      ))}
                    </td>
                  </tr>
                )
              })}
              
              {/* RIGA TOTALI */}
              <tr>
                <td style={{ border: '1px solid #000', padding: '12px', background: '#ddd', fontWeight: 'bold', fontSize: '14px', textAlign: 'center' }}>TOT</td>
                {redattoriOrdinati.map(r => {
                  const tot = articoli.filter(a => a.assegnato_a === r).length
                  return (
                    <td key={r} style={{ border: '1px solid #000', padding: '12px', background: '#f0f0f0', fontWeight: 'bold', fontSize: '14px', textAlign: 'center' }}>{tot}</td>
                  )
                })}
                <td style={{ border: '1px solid #000', padding: '12px', background: '#FFE5CC', fontWeight: 'bold', fontSize: '14px', textAlign: 'center' }}>
                  {articoli.filter(a => a.stato === 'libero').length}
                </td>
              </tr>
            </tbody>
          </table>

          {/* FOOTER */}
          <div style={{ textAlign: 'center', marginTop: '25px', fontSize: '11px', color: '#999' }}>
            Generato: {new Date().toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' })} at {new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
      </div>
    </div>
  )
}
function NotificheModal({ notifiche, onClose, onSegnaLetta, onSegnaTutteLette }) {
  return (
    <div style={{ 
      position: 'fixed', 
      top: 0, 
      left: 0, 
      right: 0, 
      bottom: 0, 
      background: 'rgba(0,0,0,0.5)', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center', 
      zIndex: 10000 
    }}>
      <div style={{ 
        background: 'white', 
        borderRadius: '15px', 
        width: '600px', 
        maxHeight: '90vh', 
        display: 'flex', 
        flexDirection: 'column' 
      }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          padding: '20px 30px', 
          borderBottom: '1px solid #e0e0e0' 
        }}>
          <div style={{ fontSize: '20px', fontWeight: 'bold' }}>🔔 Notifiche</div>
          <button 
            onClick={onClose} 
            style={{ 
              background: 'none', 
              border: 'none', 
              fontSize: '24px', 
              cursor: 'pointer', 
              color: '#FF3B30' 
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '20px 30px' }}>
          {notifiche.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#999' }}>
              Nessuna notifica
            </div>
          ) : (
            notifiche.map(n => (
              <div 
                key={n.id} 
                onClick={() => !n.letta && onSegnaLetta(n.id)} 
                style={{ 
                  padding: '15px', 
                  background: n.letta ? '#f5f5f7' : '#007AFF15', 
                  borderRadius: '10px', 
                  marginBottom: '10px', 
                  cursor: n.letta ? 'default' : 'pointer', 
                  borderLeft: `4px solid ${n.letta ? '#ccc' : '#007AFF'}` 
                }}
              >
                <div style={{ 
                  fontSize: '14px', 
                  fontWeight: n.letta ? 'normal' : 'bold', 
                  marginBottom: '5px' 
                }}>
                  {n.messaggio}
                </div>
                <div style={{ fontSize: '11px', color: '#666' }}>
                  {new Date(n.created_at).toLocaleString('it-IT')}
                </div>
              </div>
            ))
          )}
        </div>

        <div style={{ 
          padding: '20px 30px', 
          borderTop: '1px solid #e0e0e0', 
          display: 'flex', 
          gap: '10px' 
        }}>
          <button 
            onClick={onSegnaTutteLette} 
            style={{ 
              flex: 1, 
              padding: '12px 30px', 
              background: '#007AFF', 
              color: 'white', 
              border: 'none', 
              borderRadius: '8px', 
              cursor: 'pointer', 
              fontWeight: 'bold' 
            }}
          >
            Segna tutte come lette
          </button>
        </div>
      </div>
    </div>
  )
}
