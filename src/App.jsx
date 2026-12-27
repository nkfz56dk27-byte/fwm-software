import React, { useState, useEffect, useRef } from 'react';
import VersusModal from './VersusModal';
import Statistiche from './Statistiche';
import pronosticoCampionato from './pronosticoCampionato.js';
import PannelloFonti from './PannelloFonti.jsx'
import GestioneRSSModal from './GestioneRSSModal.jsx'
import MonitorUrlModal from './MonitorUrlModal';
// ...existing code...
// Cancella IndexedDB OneSignal solo al primo avvio (controllo con localStorage)
// Cancellazione IndexedDB OneSignal solo se versione app cambia o mai fatta
let oneSignalReadyPromise = null;
const APP_VERSION = window?.APP_VERSION || '1.0.0';
if (typeof window !== 'undefined' && window.indexedDB) {
  const cleanedVersion = localStorage.getItem('onesignal_db_cleaned_version');
  if (cleanedVersion !== APP_VERSION) {
    oneSignalReadyPromise = new Promise((resolve) => {
      try {
        const req = window.indexedDB.deleteDatabase('OneSignalSDKDB');
        req.onsuccess = function() {
          if (process.env.NODE_ENV !== 'production') {
            console.log('[OneSignal] IndexedDB cancellato con successo');
          }
          localStorage.setItem('onesignal_db_cleaned_version', APP_VERSION);
          resolve();
        };
        req.onerror = function(e) {
          if (process.env.NODE_ENV !== 'production') {
            console.warn('[OneSignal] Errore cancellazione IndexedDB:', e);
          }
          localStorage.setItem('onesignal_db_cleaned_version', APP_VERSION);
          resolve(); // Prosegui comunque
        };
        req.onblocked = function() {
          if (process.env.NODE_ENV !== 'production') {
            console.warn('[OneSignal] Cancellazione IndexedDB bloccata');
          }
          localStorage.setItem('onesignal_db_cleaned_version', APP_VERSION);
          resolve(); // Prosegui comunque
        };
      } catch (e) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn('[OneSignal] Errore generale cancellazione IndexedDB:', e);
        }
        localStorage.setItem('onesignal_db_cleaned_version', APP_VERSION);
        resolve();
      }
    });
  } else {
    oneSignalReadyPromise = Promise.resolve();
  }
} else {
  oneSignalReadyPromise = Promise.resolve();
}
import { supabase } from './supabaseClient'
import CoppaSVG from "./assets/coppa.svg"
import StatistichePNG from "./assets/Statistiche.png"
import StatisticheSVG from "./assets/Statistiche.svg"
import PenaltypointSVG from "./assets/Penalitypoint.svg"
import ClassificaHTML from "./assets/ClassificaHTML.svg"
import FotoSVG from "./assets/foto.svg"
import DisponibilitàSVG from "./assets/disponibilità.svg"
import PressPNG from "./assets/press.png"
import CestinoSVG from "./assets/cestino.svg"
import CheckSVG from "./assets/check.svg"
import VidaPNG from "./assets/vida.png"
import InformazioniPNG from "./assets/inormazioni.png"
import RitaglioImmagine from './RitaglioImmagine'
import Novita from './Novita.jsx'
import VidaMenu from './VidaMenu'
import CalendarioAccrediti from './CalendarioAccrediti'
import DisponibilitaWeekend from './DisponibilitaWeekend.jsx'
import DisponibilitaGenerale from './DisponibilitaGenerale.jsx'
import DisponibilitaMenu from './DisponibilitaMenu.jsx'
import GestioneCategorie from './GestioneCategorie.jsx'
import GestioneTemplateArticoli from './GestioneTemplateArticoli.jsx'
import ProssimoEvento from './ProssimoEvento.jsx'
import EventiMobileMenu from './EventiMobileMenu.jsx'
import GuidaFunzioni from './GuidaFunzioni.jsx'
import OrdinaTabellaClassifica from './OrdinaTabellaClassifica.jsx'
import { initializeOneSignal } from './src/onesignal.js'
import NotificationPrompt from './NotificationPrompt.jsx'
import { ascolaNotificheRealtime, sendPushNotification, registraDispositivoNotifiche, getDeviceId } from './pushNotificationService'
import GestioneDispositiviNotifiche from './GestioneDispositiviNotifiche.jsx'
import { ToastNotification } from './ToastNotification.jsx'
// import { getFirebaseToken, setupForegroundMessaging } from './firebaseMessaging'

import './App.css'

// ───────── PUNTI QUALIFICA / POLE ─────────
// Formula E (dal 2026): punti ai primi 8 della qualifica 4-3-2-2-1-1-1-1, più 1 punto bonus per la pole
// (totale 5 al 1º). Il bonus pole NON va dato se il pilota non completa un giro cronometrato in ogni duello
// (quarti, semifinale, finale), salvo concessione degli steward → flag `pole_bonus_negato` sulla gara.
// Con la tabella attiva, `punti_pole_valore` della classifica è il valore del bonus pole.
// Se la classifica ha `punti_qualifica` (array) si assegnano punti a più piloti;
// altrimenti vale il vecchio sistema: solo la pole, con `punti_pole_valore`.
const PUNTI_QUALIFICA_FE = [4, 3, 2, 2, 1, 1, 1, 1]
const PUNTI_POLE_BONUS_FE = 1
const getTabellaQualifica = (classifica) =>
  Array.isArray(classifica?.punti_qualifica) && classifica.punti_qualifica.length > 0
    ? classifica.punti_qualifica.map(n => Number(n) || 0)
    : null
// Ordine di qualifica salvato nella gara (retrocompatibile: le gare vecchie hanno solo pole_id)
const getOrdineQualifica = (gara) => {
  if (Array.isArray(gara?.qualifica_ids) && gara.qualifica_ids.length > 0) return gara.qualifica_ids.map(String)
  if (gara?.pole_id) return [String(gara.pole_id)]
  return []
}
// Posizione in qualifica (1-based) o null
const getPosQualifica = (gara, pilotaId) => {
  const idx = getOrdineQualifica(gara).indexOf(String(pilotaId))
  return idx >= 0 ? idx + 1 : null
}
// Punti qualifica/pole di un pilota in una gara (0 se non a punti)
const calcolaPuntiQualifica = (gara, pilotaId, classifica) => {
  if (!classifica?.punti_pole_attivo || gara?.tipo_gara === 'f2sprint') return 0
  const pos = getPosQualifica(gara, pilotaId)
  if (!pos) return 0
  const tab = getTabellaQualifica(classifica)
  if (tab) {
    let punti = tab[pos - 1] || 0
    if (pos === 1 && !gara?.pole_bonus_negato) punti += Number(classifica.punti_pole_valore) || 0
    return punti
  }
  return pos === 1 ? (classifica.punti_pole_valore || 3) : 0
}

function App() {
    // DEBUG: Bottone per forzare il popup OneSignal se non appare
    const showDebugOneSignalButton = process.env.NODE_ENV !== 'production' || window.location.hostname.includes('localhost');

    // Inizializza OneSignal solo dopo la cancellazione di IndexedDB
    useEffect(() => {
      oneSignalReadyPromise.then(() => {
        if (typeof initializeOneSignal === 'function') {
          initializeOneSignal();
        }
      });
    }, []);

    // Bottone per abilitare notifiche dopo login
    async function abilitaNotifichePush() {
      if (window.OneSignal && typeof window.OneSignal.showSlidedownPrompt === 'function') {
        window.OneSignal.showSlidedownPrompt();
        // Listener per accettazione OneSignal
        window.OneSignal.on && window.OneSignal.on('subscriptionChange', async function(isSubscribed) {
          if (isSubscribed) {
            // Mostra prompt nativo solo dopo accettazione OneSignal
            if ('Notification' in window && Notification.permission === 'default') {
              try {
                const perm = await Notification.requestPermission();
                if (perm === 'granted' && user && user.username) {
                  registraDispositivoNotifiche(user.username)
                }
              } catch (e) {
                console.error('Errore richiesta permesso nativo:', e);
              }
            } else if (Notification.permission === 'granted' && user && user.username) {
              registraDispositivoNotifiche(user.username)
            }
          }
        });
      }
    }
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(false)
  const [mustChangePassword, setMustChangePassword] = useState(false)
  const [showGestione, setShowGestione] = useState(false)
  const [showDispositiviNotifiche, setShowDispositiviNotifiche] = useState(false)
  const [showClassificheMainMenu, setShowClassificheMainMenu] = useState(false)
  const [showClassificheMenu, setShowClassificheMenu] = useState(false)
  const [showClassifica, setShowClassifica] = useState(false)
  const [classificaId, setClassificaId] = useState(null)
  const [showNuovaPagina, setShowNuovaPagina] = useState(false)
  const [showStatistiche, setShowStatistiche] = useState(false)
  const [showOrdinaTabellaClassifica, setShowOrdinaTabellaClassifica] = useState(false)
  const [showPannelloFonti, setShowPannelloFonti] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [showRitaglioImmagine, setShowRitaglioImmagine] = useState(false)
  const [showCalendario, setShowCalendario] = useState(false)
  const [showDisponibilita, setShowDisponibilita] = useState(null) // null o { categoria }
  const [showDisponibilitaGenerale, setShowDisponibilitaGenerale] = useState(false)
  const [showDisponibilitaMenu, setShowDisponibilitaMenu] = useState(false) // sottomenu Weekend / Generale
  const [notificheNonLetteCalendario, setNotificheNonLetteCalendario] = useState(0)
  const [notificheNonLetteDisponibilita, setNotificheNonLetteDisponibilita] = useState(0)
  const [mostraAvvisoArticoliCritici, setMostraAvvisoArticoliCritici] = useState(false)
  const [showVidaMenu, setShowVidaMenu] = useState(false) // NUOVO STATO PER MENU VIDA
  const [showEventiMobile, setShowEventiMobile] = useState(false) // NUOVO STATO PER MENU EVENTI MOBILE
  const [showNotificationPrompt, setShowNotificationPrompt] = useState(false) // Stato per mostrare il prompt notifiche
  const [notificheUnsubscribe, setNotificheUnsubscribe] = useState(null) // Funzione per stoppare l'ascolto notifiche
  const [campionati, setCampionati] = useState([]) // Stato per i campionati F1
  const notificheRefreshInFlightRef = useRef(false)
  const notificheLastRefreshAtRef = useRef(0)

  // Carica campionati quando si aprono le statistiche
  useEffect(() => {
    if (showStatistiche) {
      const caricaCampionati = async () => {
        try {
          const { data, error } = await supabase.from('classifiche').select('*')
          if (!error && data) {
            setCampionati(data)
          }
        } catch (err) {
          console.error('Errore caricamento campionati:', err)
        }
      }
      caricaCampionati()
    }
  }, [showStatistiche])

  const [toastNotification, setToastNotification] = useState(null) // Toast fallback per notifiche
  const [showNuovaSchermata, setShowNuovaSchermata] = useState(false) // Stato per la nuova schermata
  const [showProfileSheet, setShowProfileSheet] = useState(false) // Foglio profilo tab bar mobile (persistente su tutte le schermate)
  
  // Detect mobile
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768)
  
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768
      setIsMobile(mobile)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Effect per ascoltare le notifiche realtime quando l'utente è loggato
  useEffect(() => {
    if (!user) {
      // Se l'utente si disconnette, stoppa l'ascolto
      if (notificheUnsubscribe) {
        notificheUnsubscribe()
        setNotificheUnsubscribe(null)
      }
      return
    }

    // Avvia l'ascolto delle notifiche realtime
    const unsubscribe = ascolaNotificheRealtime(user.username, (notifica) => {
      // Mostra il toast fallback in-app
      setToastNotification(notifica)
    })

    setNotificheUnsubscribe(() => unsubscribe)
    // RIMOSSO: Ascolto notifiche push in foreground (FCM) - ora gestite solo da OneSignal

    // Cleanup: stoppa l'ascolto quando il componente si smonta
    return () => {
      if (unsubscribe) {
        unsubscribe()
      }
    }
  }, [user])

  async function caricaNotificheCalendario(username) {
    try {
      const { data: notifiche } = await supabase.from('notifiche_calendario').select('*').order('created_at', { ascending: false }).limit(50)

      const { data: lette } = await supabase.from('notifiche_lette').select('notifica_id').eq('username', username)

      const idsLette = new Set((lette || []).map(l => l.notifica_id))

      // Le notifiche marcate "solo_admin" (es. avanzamento stato accredito) sono riservate agli admin
      const isAdminUtente = user?.ruolo === 'admin'
      const notificheVisibili = (notifiche || []).filter(n => !n.solo_admin || isAdminUtente)

      const nonLette = notificheVisibili.filter(n => !idsLette.has(n.id))

      setNotificheNonLetteCalendario(nonLette.length)
    } catch (e) {
      // evita spam console: errore già gestito da UI badge fallback
    }
  }

  async function caricaNotificheDisponibilita(username) {
    try {

      const isAdmin = user?.ruolo === 'admin'
      
      // 1. Carica tutte le notifiche (con limite e ordinamento come Disponibilità)
      const { data: tutteNotifiche } = await supabase
        .from('notifiche_disponibilita')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50)

      
      let notificheFiltrate = tutteNotifiche || []
      
      // 2. Se NON admin: filtra per categorie
      if (!isAdmin) {
        // Carica categorie utente
        const { data: gruppiUtente } = await supabase
          .from('gruppi_redattori')
          .select('categoria_id')
          .eq('username', username)
        
        const categorieIds = (gruppiUtente || []).map(g => g.categoria_id).filter(Boolean)
        
        // Carica weekend di quelle categorie
        let queryWeekend = supabase.from('weekend').select('id')
        
        if (categorieIds.length > 0) {
          queryWeekend = queryWeekend.or(`categoria_id.in.(${categorieIds.join(',')}),categoria_id.is.null`)
        } else {
          queryWeekend = queryWeekend.is('categoria_id', null)
        }
        
        const { data: weekendConsentiti } = await queryWeekend
        const weekendIdsConsentiti = new Set((weekendConsentiti || []).map(w => w.id))
        
        // Filtra notifiche
        notificheFiltrate = notificheFiltrate.filter(n => 
          !n.weekend_id || weekendIdsConsentiti.has(n.weekend_id)
        )
      }
      
      // 3. Conta notifiche NON lette
      const { data: lette } = await supabase
        .from('notifiche_disponibilita_lette')
        .select('notifica_id')
        .eq('username', username)

      
      const idsLette = new Set((lette || []).map(l => l.notifica_id))

      const nonLette = notificheFiltrate.filter(n => !idsLette.has(n.id))

      setNotificheNonLetteDisponibilita(nonLette.length)
    } catch (e) {
      // evita spam console: errore già gestito da UI badge fallback
    }
  }

  async function refreshNotificheHome(username, options = {}) {
    const { force = false } = options
    if (!username) return

    const now = Date.now()
    if (!force) {
      if (notificheRefreshInFlightRef.current) return
      if (now - notificheLastRefreshAtRef.current < 5000) return
    }

    notificheRefreshInFlightRef.current = true
    notificheLastRefreshAtRef.current = now
    try {
      await Promise.all([
        caricaNotificheCalendario(username),
        caricaNotificheDisponibilita(username)
      ])
    } finally {
      notificheRefreshInFlightRef.current = false
    }
  }

  async function verificaAvvisoArticoliCritici() {
    try {
      // 1. Carica weekend aperti (con articoli)
      const { data: weekend } = await supabase
        .from('weekend')
        .select('id')
        .order('data_creazione', { ascending: false })
        .limit(1)

      if (!weekend || weekend.length === 0) {
        setMostraAvvisoArticoliCritici(false)
        return
      }

      const weekendId = weekend[0].id

      // 2. Verifica se almeno un articolo critico è ancora libero
      const { data: articoli } = await supabase
        .from('articoli')
        .select('*')
        .eq('weekend_id', weekendId)
        .eq('critico', true)
        .eq('stato', 'libero')

      if (!articoli || articoli.length === 0) {
        setMostraAvvisoArticoliCritici(false)
        return
      }

      setMostraAvvisoArticoliCritici(true)
    } catch (err) {
      console.error('Errore verifica avviso articoli critici:', err)
      setMostraAvvisoArticoliCritici(false)
    }
  }

  useEffect(() => {
    if (user && user.username) {
      // Caricamento iniziale
      refreshNotificheHome(user.username, { force: true })
      verificaAvvisoArticoliCritici()
      // Registra dispositivo e player_id OneSignal su push_devices
      // Forza la registrazione del dispositivo mobile e player_id OneSignal subito dopo login

      // --- REGISTRAZIONE PLAYER_ID ONESIGNAL CON POLLING ---
      let playerIdPollingInterval = null;
      let playerIdRegistrato = false;
      const tryRegister = async () => {
        // Attendi che OneSignal sia pronto (max 10s)
        let ready = false;
        for (let i = 0; i < 20; i++) {
          if (window.OneSignal && (window.OneSignal.User || window.OneSignal.getUserId || window.OneSignal.getSubscriptionId)) {
            ready = true;
            break;
          }
          await new Promise(res => setTimeout(res, 500));
        }
        if (!ready) {
          //alert('❌ OneSignal non inizializzato dopo il login!');
          return;
        }
        // Recupera playerId OneSignal
        let playerId = null;
        try {
          if (window.OneSignal && window.OneSignal.User && window.OneSignal.User.PushSubscription) {
            playerId = await window.OneSignal.User.PushSubscription.id;
          }
          if (!playerId && window.OneSignal && window.OneSignal.User && window.OneSignal.User.onesignalId) {
            playerId = await window.OneSignal.User.onesignalId;
          }
          if (!playerId && window.OneSignal && typeof window.OneSignal.getSubscriptionId === 'function') {
            playerId = await window.OneSignal.getSubscriptionId();
          }
          if (!playerId && window.OneSignal && typeof window.OneSignal.getUserId === 'function') {
            playerId = await window.OneSignal.getUserId();
          }
          if (!playerId && window.OneSignal && typeof window.OneSignal.getSubscription === 'function') {
            const subscription = await window.OneSignal.getSubscription();
            playerId = subscription?.id || null;
          }
        } catch (e) {
          // Silenzia errori qui
        }
        const deviceId = getDeviceId();
        // Controlla su Supabase se esiste già la riga
        if (playerId) {
          let existing = null;
          let checkError = null;
          try {
            const res = await supabase
              .from('push_devices')
              .select('id')
              .eq('username', user.username)
              .eq('device_id', deviceId)
              .eq('player_id', playerId)
              .limit(1);
            existing = res.data;
            checkError = res.error;
          } catch (err) {
            checkError = err;
          }
          if (checkError) {
            console.warn('[DEBUG LOGIN] Errore query push_devices:', checkError, { username: user.username, deviceId, playerId });
            // Se errore 400, non tentare la registrazione
            if (checkError.status === 400) {
              playerIdRegistrato = true;
              clearInterval(playerIdPollingInterval);
              return;
            }
          }
          if (existing && existing.length > 0) {
            // Già registrato, non fare nulla
            playerIdRegistrato = true;
            clearInterval(playerIdPollingInterval);
            return;
          }
        }
        // Se non esiste, procedi con la registrazione
        const esito = await registraDispositivoNotifiche(user.username);
        if (esito) {
          playerIdRegistrato = true;
          clearInterval(playerIdPollingInterval);
          //console.log('✅ [POLLING] player_id OneSignal registrato con successo!');
        } else {
          //console.log('⏳ [POLLING] player_id OneSignal non ancora disponibile, riprovo...');
        }
      };
      // Primo tentativo subito
      tryRegister();
      // Polling ogni 30 secondi finché non registrato
      playerIdPollingInterval = setInterval(() => {
        if (!playerIdRegistrato) tryRegister();
      }, 30000);

      // Polling notifiche ogni 30 secondi (come prima)
      const interval = setInterval(() => {
        refreshNotificheHome(user.username)
      }, 30000)
      
      // AGGIUNTA: Ascolta eventi custom da Calendario/Disponibilità
      const handleNotificheAggiornate = (event) => {
        // Forza ricaricamento immediato delle notifiche
        refreshNotificheHome(user.username)
      }
      
      window.addEventListener('notificheAggiornate', handleNotificheAggiornate)
      
      // REALTIME SUBSCRIPTION per notifiche disponibilità
      const channelDisponibilita = supabase
        .channel('home_notifiche_disponibilita')
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'notifiche_disponibilita'
        }, (payload) => {
          refreshNotificheHome(user.username)
        })
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'notifiche_disponibilita_lette'
        }, (payload) => {
          refreshNotificheHome(user.username)
        })
        .subscribe()

      // REALTIME SUBSCRIPTION per articoli (aggiorna avviso critici)
      const channelArticoli = supabase
        .channel('home_articoli_critici')
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'articoli'
        }, (payload) => {
          verificaAvvisoArticoliCritici()
        })
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'articoli_critici'
        }, (payload) => {
          verificaAvvisoArticoliCritici()
        })
        .subscribe()

      
      return () => {
        clearInterval(interval)
        supabase.removeChannel(channelDisponibilita)
        supabase.removeChannel(channelArticoli)
        window.removeEventListener('notificheAggiornate', handleNotificheAggiornate)
      }
    }
  }, [user])

 const handleLogin = async (e) => {
  e.preventDefault()
  setLoading(true)
  setLoginError('')
  console.log('[DEBUG LOGIN] Inizio handleLogin')
  try {
    console.log('[DEBUG LOGIN] Chiamata supabase.from utenti', { username, password })
    const { data, error } = await supabase.from('utenti').select('*').eq('username', username).eq('password', password).limit(1)
    console.log('[DEBUG LOGIN] Risultato query utenti:', { data, error })
    if (error || !data || data.length === 0) {
      setLoginError('Username o password non corretti')
      setLoading(false)
      console.log('[DEBUG LOGIN] Login fallito: credenziali errate')
      return
    }
    const user = data[0];
    
    // *** LOGIN SUPABASE AUTH PER SALVARE TOKEN FCM ***
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: password
      })
      
      if (authError) {
        console.warn('[DEBUG LOGIN] Errore login Supabase Auth:', authError)
        const { error: signUpError } = await supabase.auth.signUp({
          email: user.email,
          password: password
        })
        if (signUpError) {
          console.error('[DEBUG LOGIN] Errore signup Supabase Auth:', signUpError)
        } else {
          console.log('[DEBUG LOGIN] Utente creato su Supabase Auth')
        }
      } else {
        console.log('[DEBUG LOGIN] Login Supabase Auth riuscito')
      }
    } catch (authErr) {
      console.error('[DEBUG LOGIN] Errore Supabase Auth:', authErr)
    }
    
    setUser(user)
    setMustChangePassword(user.deve_cambiare_password)
    console.log('[DEBUG LOGIN] Login riuscito, user:', user)
    sessionStorage.setItem('username', username)
    sessionStorage.setItem('user', JSON.stringify(user))
    console.log('[DEBUG LOGIN] Username e user salvati in sessionStorage')
    // RIMOSSO: Inizializzazione Firebase Messaging per notifiche web
    
    // Inizializza OneSignal con polling intelligente
    // Rimosso: la registrazione OneSignal viene gestita solo all'avvio
    
    // Inizializza notifiche native
    console.log('[DEBUG LOGIN] Inizializzando notifiche native per iOS/Android...')
    const { initializeNativeNotifications, setupNotificationMessageListener } = await import('./nativeNotificationHandler')
    await initializeNativeNotifications(username)
    setupNotificationMessageListener((event) => {
      console.log('[DEBUG LOGIN] Notifica cliccata - Navigazione:', event.url)
    })
    
    const deviceId = getDeviceId()
    console.log('[DEBUG LOGIN] DeviceId:', deviceId)
    const { data: dispositivo } = await supabase
      .from('push_devices')
      .select('device_id')
      .eq('username', username)
      .eq('device_id', deviceId)
      .limit(1)
    console.log('[DEBUG LOGIN] Query push_devices:', dispositivo)
    
    if (!dispositivo || dispositivo.length === 0) {
      setShowNotificationPrompt(true)
      console.log('[DEBUG LOGIN] Prompt notifiche push mostrato')
    }
    setLoading(false)
    console.log('[DEBUG LOGIN] Fine handleLogin')
  } catch (err) {
    console.error('[DEBUG LOGIN] Errore durante il login:', err)
    setLoginError('Errore di connessione')
    setLoading(false)
  }
}

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    setPasswordError('')
    if (newPassword.length < 8) {
      setPasswordError('La password deve essere di almeno 8 caratteri')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Le password non coincidono')
      return
    }
    try {
      const { error } = await supabase.from('utenti').update({ password: newPassword, deve_cambiare_password: false }).eq('id', user.id)
      if (error) throw error
      setUser({ ...user, deve_cambiare_password: false })
      setMustChangePassword(false)
    } catch (err) {
      setPasswordError('Errore nel cambio password')
    }
  }

  const handleLogout = () => {
    setUser(null)
    setMustChangePassword(false)
    setUsername('')
    setPassword('')
    setShowGestione(false)
    setShowClassifica(false)
  }

  // Riporta l'utente alla Home da qualsiasi schermata (usato dal tab "Home" della tab bar persistente)
  function handleGoHome() {
    setShowGestione(false)
    setShowDispositiviNotifiche(false)
    setShowClassificheMainMenu(false)
    setShowClassificheMenu(false)
    setShowClassifica(false)
    setClassificaId(null)
    setShowNuovaPagina(false)
    setShowOrdinaTabellaClassifica(false)
    setShowStatistiche(false)
    setShowPannelloFonti(false)
    setShowRitaglioImmagine(false)
    setShowVidaMenu(false)
    setShowEventiMobile(false)
    setShowCalendario(false)
    setShowDisponibilita(null)
    setShowDisponibilitaGenerale(false)
    setShowDisponibilitaMenu(false)
    setShowNuovaSchermata(false)
    setShowProfileSheet(false)
  }

  // Tutta la logica di routing tra le schermate, isolata in una funzione così la tab bar
  // mobile può restare fissa "sopra" a qualsiasi schermata venga renderizzata qui sotto.
  function renderScreen() {
  if (!user) {
    return <LoginView username={username} setUsername={setUsername} password={password} setPassword={setPassword} showPassword={showPassword} setShowPassword={setShowPassword} loginError={loginError} loading={loading} handleLogin={handleLogin} />
  }

  if (mustChangePassword) {
    return <PasswordChangeView newPassword={newPassword} setNewPassword={setNewPassword} confirmPassword={confirmPassword} setConfirmPassword={setConfirmPassword} showNewPassword={showNewPassword} setShowNewPassword={setShowNewPassword} showConfirmPassword={showConfirmPassword} setShowConfirmPassword={setShowConfirmPassword} passwordError={passwordError} handlePasswordChange={handlePasswordChange} />
  }

  // ...existing code...
    if (showGestione) {
      return <GestioneUtentiView 
        onClose={() => setShowGestione(false)} 
        onOpenDispositiviNotifiche={() => setShowDispositiviNotifiche(true)} 
        currentUser={user}
        isMobile={isMobile} 
      />
    }
    // ...existing code...

  if (showDispositiviNotifiche) {
    return <GestioneDispositiviNotifiche username={user.username} onClose={() => setShowDispositiviNotifiche(false)} />
  }

  if (showClassificheMainMenu) {
    return <ClassificheMainMenuView user={user} isMobile={isMobile} onBack={() => { setShowClassificheMainMenu(false); setShowClassificheMenu(false) }} onOpenClassificheMenu={() => { setShowClassificheMainMenu(false); setShowClassificheMenu(true) }} onOpenNuovaPagina={() => { setShowClassificheMainMenu(false); setShowNuovaPagina(true) }} onOpenOrdinaTabellaClassifica={() => { setShowClassificheMainMenu(false); setShowOrdinaTabellaClassifica(true) }} onOpenStatistiche={() => { setShowClassificheMainMenu(false); setShowStatistiche(true) }} />
  }

  if (showClassificheMenu) {
    return <ClassificheMenuView user={user} isMobile={isMobile} onBack={() => { setShowClassificheMenu(false); setShowClassificheMainMenu(true) }} onOpenClassifica={(id) => { setClassificaId(id); setShowClassifica(true); setShowClassificheMenu(false) }} />
  }


  if (showPannelloFonti) {
    return <PannelloFonti onClose={() => setShowPannelloFonti(false)} />
  }
  if (showNuovaPagina) {
    return <NuovaPaginaView onClose={() => { setShowNuovaPagina(false); setShowClassificheMainMenu(true); }} isMobile={isMobile} />
  }

  if (showOrdinaTabellaClassifica) {
    return <OrdinaTabellaClassifica user={user} onClose={() => { setShowOrdinaTabellaClassifica(false); setShowClassificheMainMenu(true); }} />
  }

  if (showStatistiche) {
    return <Statistiche user={user} isMobile={isMobile} campionati={campionati} onClose={() => { setShowStatistiche(false); setShowClassificheMainMenu(true); }} />
  }

  if (showClassifica) {
    return <ClassificaView classificaId={classificaId} user={user} isMobile={isMobile} onBack={() => { setShowClassifica(false); setShowClassificheMenu(true); setClassificaId(null) }} />
  }

  // ← AGGIUNTO: Render condizionale RitaglioImmagine
  if (showRitaglioImmagine) {
    return <RitaglioImmagine user={user} onClose={() => setShowRitaglioImmagine(false)} />
  }

  // ← AGGIUNTO: Render condizionale Vida Menu
  if (showVidaMenu) {
    return <VidaMenu onClose={() => setShowVidaMenu(false)} />
  }

  // ← AGGIUNTO: Render condizionale Eventi Mobile
  if (showEventiMobile) {
    return <EventiMobileMenu user={user} onClose={() => setShowEventiMobile(false)} />
  }

  if (showCalendario) {
    return <CalendarioAccrediti utenteCorrente={user} onClose={() => setShowCalendario(false)} onNotificheChange={() => user && user.username && caricaNotificheCalendario(user.username)} />
  }

  if (showDisponibilita) {
    return <DisponibilitaWeekend categoria={showDisponibilita.categoria} utenteCorrente={user} onClose={() => setShowDisponibilita(null)} onNotificheChange={() => user && user.username && caricaNotificheDisponibilita(user.username)} />
  }

  if (showDisponibilitaGenerale) {
    return <DisponibilitaGenerale utenteCorrente={user} onClose={() => setShowDisponibilitaGenerale(false)} />
  }

  if (showDisponibilitaMenu) {
    return (
      <DisponibilitaMenu
        isMobile={isMobile}
        notificheNonLette={notificheNonLetteDisponibilita}
        onBack={() => setShowDisponibilitaMenu(false)}
        onOpenWeekend={() => setShowDisponibilita({ categoria: null })}
        onOpenGenerale={() => setShowDisponibilitaGenerale(true)}
      />
    )
  }

  if (showNuovaSchermata) {
    return <GuidaFunzioni user={user} onClose={() => setShowNuovaSchermata(false)} />
  }

  const handleSendNotification = async () => {
    await sendPushNotification({
      title: 'Test Notifica',
      body: 'Questa è una notifica inviata da OneSignal tramite API backend!',
      url: '/',
      data: { tipo: 'test' }
    });
    alert('Notifica inviata!');
  };

  return (
    <>
      {/* Bottone visibile solo dopo login e se non già granted */}
      {/* Bottone abilitazione notifiche push rimosso su richiesta */}
      {showDebugOneSignalButton && isMobile && (typeof Notification === 'undefined' || Notification.permission === 'default') && (
          <button
            className="btn-login btn-green"
          onClick={async () => {
            if (window.OneSignal && typeof window.OneSignal.showSlidedownPrompt === 'function') {
              window.OneSignal.showSlidedownPrompt();
              alert('Richiesta popup OneSignal forzata!');
            } else {
              alert('OneSignal non è pronto o il metodo non è disponibile.');
            }
          }}
        >
          <img src="/icona_notifiche.png" alt="notifiche" style={{height:'54px',width:'54px',objectFit:'contain',marginRight:'12px'}} />
          <span style={{whiteSpace: 'nowrap', fontWeight: 'bold'}}>Attiva notifiche push</span>
        </button>
      )}
      <HomeView
        user={user}
        isMobile={isMobile}
        onLogout={handleLogout}
        onOpenGestione={() => setShowGestione(true)}
        onOpenDispositiviNotifiche={() => setShowDispositiviNotifiche(true)}
        onOpenClassificheMainMenu={() => setShowClassificheMainMenu(true)}
        onOpenRitaglio={() => setShowRitaglioImmagine(true)}
        onOpenCalendario={() => setShowCalendario(true)}
        onOpenDisponibilita={(categoria) => setShowDisponibilita({ categoria })}
        onOpenDisponibilitaMenu={() => setShowDisponibilitaMenu(true)}
        onOpenVidaMenu={() => setShowVidaMenu(true)}
        onOpenEventiMobile={() => setShowEventiMobile(true)}
        notificheNonLetteCalendario={notificheNonLetteCalendario}
        notificheNonLetteDisponibilita={notificheNonLetteDisponibilita}
        mostraAvvisoArticoliCritici={mostraAvvisoArticoliCritici}
        onOpenPannelloFonti={() => setShowPannelloFonti(true)}
        onOpenNuovaSchermata={() => setShowNuovaSchermata(true)}
      />
      {/* Floating button per attivare notifiche ora gestito in Home.jsx, non qui */}
      {/* Disabilitato: NotificationPrompt non più necessario, si usa solo OneSignal */}
      {/* {showNotificationPrompt && <NotificationPrompt username={user.username} onClose={() => setShowNotificationPrompt(false)} />} */}
      {toastNotification && <ToastNotification notification={toastNotification} onClose={() => setToastNotification(null)} />}
      {/* End disabled notification */}
    </>
  )
  } // fine renderScreen()

  const mostraTabBarPersistente = isMobile && user && !mustChangePassword

  return (
    <>
      {renderScreen()}
      {user && !mustChangePassword && <Novita user={user} />}

      {/* ===== TAB BAR PERSISTENTE (mobile, stile iOS) — resta fissa su TUTTE le schermate ===== */}
      {mostraTabBarPersistente && (
        <nav className="bottom-tab-bar">
          <button className={`tab-bar-item${!showGestione && !showProfileSheet ? ' active' : ''}`} onClick={handleGoHome}>
            <span className="tab-bar-icon icon-home"></span>
            <span className="tab-bar-label">Home</span>
          </button>

          {user.ruolo === 'admin' && (
            <button className={`tab-bar-item${showGestione ? ' active' : ''}`} onClick={() => { setShowProfileSheet(false); setShowGestione(true) }}>
              <span className="tab-bar-icon icon-gestione"></span>
              <span className="tab-bar-label">Gestione</span>
            </button>
          )}

          <button className={`tab-bar-item${showProfileSheet ? ' active' : ''}`} onClick={() => setShowProfileSheet(true)}>
            <span className="tab-bar-icon icon-profilo"></span>
            <span className="tab-bar-label">Profilo</span>
          </button>
        </nav>
      )}

      {/* ===== FOGLIO PROFILO (aperto dal tab "Profilo"), disponibile ovunque ===== */}
      {mostraTabBarPersistente && showProfileSheet && (
        <div className="profile-sheet-overlay" onClick={() => setShowProfileSheet(false)}>
          <div className="profile-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="profile-sheet-user">
              <div className="profile-sheet-avatar">
                {(user.nome_completo || '?').trim().charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="profile-sheet-name">{user.nome_completo}</div>
                <div className="profile-sheet-role">{user.ruolo}</div>
              </div>
            </div>

            <button className="profile-sheet-item danger" onClick={() => { setShowProfileSheet(false); handleLogout() }}>
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"/>
              </svg>
              Esci
            </button>
          </div>
        </div>
      )}
    </>
  )
}
// ===== CLASSIFICA VIEW COMPLETA =====
function ClassificaView({ classificaId, user, isMobile, onBack }) {
  const [classifica, setClassifica] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showSetup, setShowSetup] = useState(false)
  const [showImpostazioni, setShowImpostazioni] = useState(false)
  const [showInserimentoGP, setShowInserimentoGP] = useState(false)
  const [showGrafico, setShowGrafico] = useState(false)
  const [gpSelezionato, setGpSelezionato] = useState(null)
  const [expandedGP, setExpandedGP] = useState({})

  const isAdmin = user.ruolo === 'admin'

  useEffect(() => {
    caricaClassifica()
  }, [classificaId])

  useEffect(() => {
    if (classifica) {
      document.title = `FWM - ${classifica.nome}`
    }
  }, [classifica])

  const caricaClassifica = async () => {
      // Espone la funzione globalmente per poterla richiamare dopo upload foto
      window.caricaClassifica = caricaClassifica;
    try {
      console.log('📖 Caricando classificazione con ID:', classificaId)
      // Prima cerca nella tabella standard
      let { data, error } = await supabase.from('classifiche').select('*').eq('id', classificaId)
      console.log('📖 Dati ricevuti dal database:', data)
      console.log('📖 Errore:', error)
      
      if (!error && data && data.length > 0) {
        const classifica = data[0]
        console.log('📖 Classificazione caricata:', classifica.nome)
        console.log('📖 Piloti array:', classifica.piloti)
        console.log('📖 Piloti length:', classifica.piloti?.length)
        console.log('📖 GP array:', classifica.gp)
        console.log('📖 GP length:', classifica.gp?.length)
        
        setClassifica(classifica)
        if (!classifica.piloti || classifica.piloti.length === 0) {
          console.warn('⚠️ Piloti vuoti o mancanti, mostro setup')
          setShowSetup(true)
        } else {
          console.log('✅ Classificazione completa, nascondo setup')
          setShowSetup(false)
        }
        setLoading(false)
        return
      }
      // Se non trovata, cerca nella tabella custom
      let customRes = await supabase.from('classifiche_custom').select('*').eq('id', classificaId)
      if (!customRes.error && customRes.data && customRes.data.length > 0) {
        const classifica = { ...customRes.data[0], isCustom: true }
        console.log('📖 Classificazione custom caricata:', classifica.nome)
        console.log('📖 Piloti array:', classifica.piloti)
        console.log('📖 Piloti length:', classifica.piloti?.length)
        
        setClassifica(classifica)
        if (!classifica.piloti || classifica.piloti.length === 0) {
          console.warn('⚠️ Piloti vuoti o mancanti, mostro setup')
          setShowSetup(true)
        } else {
          console.log('✅ Classificazione completa, nascondo setup')
          setShowSetup(false)
        }
        setLoading(false)
        return
      }
      setLoading(false)
    } catch (err) {
      setLoading(false)
    }
  }

  const salvaClassifica = async (nuovaClassifica) => {
    try {
      const updateObj = {
        nome: nuovaClassifica.nome,
        gp: nuovaClassifica.gp || [],
        piloti: nuovaClassifica.piloti || [],
        costruttori: nuovaClassifica.costruttori || [],
        motoristi: nuovaClassifica.motoristi || [],
        motoristi_attivo: typeof nuovaClassifica.motoristi_attivo !== 'undefined' ? !!nuovaClassifica.motoristi_attivo : false,
        numero_gp_stagione: nuovaClassifica.numero_gp_stagione || nuovaClassifica.numeroGP || null,
        numero_sprint_stagione: nuovaClassifica.numero_sprint_stagione || nuovaClassifica.numeroSprint || null,
        punti_pole_attivo: typeof nuovaClassifica.punti_pole_attivo !== 'undefined' ? !!nuovaClassifica.punti_pole_attivo : false,
        punti_pole_valore: typeof nuovaClassifica.punti_pole_valore !== 'undefined' ? Number(nuovaClassifica.punti_pole_valore) : 0,
        punti_qualifica: getTabellaQualifica(nuovaClassifica),
        giro_veloce_attivo: typeof nuovaClassifica.giro_veloce_attivo !== 'undefined' ? !!nuovaClassifica.giro_veloce_attivo : false,
        giro_veloce_valore: typeof nuovaClassifica.giro_veloce_valore !== 'undefined' ? Number(nuovaClassifica.giro_veloce_valore) : 0,
        tipo_spareggio: nuovaClassifica.tipo_spareggio || 'nessuno', // mancava: la regola di spareggio non veniva mai salvata davvero
        formato_sprint: nuovaClassifica.formato_sprint || null, // nuovo: quale tabella punti sprint usare (F2 o F3) quando lo stile è "f2f3"
      }

      console.log('💾 Salvando classificazione:', updateObj)
      
      // Determina la tabella corretta: controlla prima se esiste in classifiche_custom
      let targetTable = 'classifiche'
      const { data: customCheck } = await supabase.from('classifiche_custom').select('id').eq('id', classificaId)
      if (customCheck && customCheck.length > 0) {
        targetTable = 'classifiche_custom'
        console.log('📝 Salvataggio su tabella custom')
      } else {
        console.log('📝 Salvataggio su tabella standard')
      }
      
      const { error } = await supabase.from(targetTable).update(updateObj).eq('id', classificaId)
      if (!error) {
        console.log('✅ Classificazione salvata con successo su', targetTable)
        // Aggiorna lo stato locale con i dati salvati
        setClassifica(nuovaClassifica)
        setShowSetup(false)
        
        // Verifica che i dati siano stati salvati leggendoli dal db
        console.log('🔍 Verificando salvataggio dal database...')
        const { data: verifyData, error: verifyError } = await supabase
          .from(targetTable)
          .select('piloti, gp')
          .eq('id', classificaId)
        
        if (verifyError) {
          console.error('❌ Errore verifica salvataggio:', verifyError)
        } else if (verifyData && verifyData.length > 0) {
          console.log('✅ Dati verificati nel database - Piloti:', verifyData[0].piloti?.length, 'GP:', verifyData[0].gp?.length)
        }
      } else {
        console.error('Errore salvataggio classifica:', error)
        alert('❌ Errore durante il salvataggio della classifica')
      }
    } catch (err) {
      console.error('Errore salvataggio classifica:', err)
      alert('❌ Errore durante il salvataggio della classifica')
    }
  }

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Caricamento...</div>
  if (!classifica) return <div style={{ padding: '40px', textAlign: 'center' }}>Classifica non trovata</div>
  if (showSetup) return <SetupIniziale classifica={classifica} onSave={salvaClassifica} onBack={onBack} />
  if (showImpostazioni) return <ImpostazioniClassifica classifica={classifica} onClose={() => { setShowImpostazioni(false); caricaClassifica() }} onSave={salvaClassifica} />
  if (showInserimentoGP) return <InserimentoRisultatiGP 
    classifica={classifica} 
    gpPreselezionato={gpSelezionato} 
    onClose={() => { setShowInserimentoGP(false); setGpSelezionato(null) }} 
    onClassificaUpdate={(nuovaClassifica) => setClassifica(nuovaClassifica)}
    onSave={(nuovaClassifica) => {
      salvaClassifica(nuovaClassifica); // Salva su Supabase!
      setShowInserimentoGP(false);
      setGpSelezionato(null);
      setClassifica(nuovaClassifica);
    }} 
    
  />
  if (showGrafico) return <GraficoPronostico classifica={classifica} isMobile={isMobile} onClose={() => setShowGrafico(false)} />

  const pilotiOrdinati = classifica.piloti ? [...classifica.piloti].sort((a, b) => b.punti - a.punti) : []
  const costruttoriOrdinati = classifica.costruttori ? [...classifica.costruttori].sort((a, b) => b.punti - a.punti) : []
  const motoristiOrdinati = classifica.motoristi_attivo && classifica.motoristi ? [...classifica.motoristi].sort((a, b) => b.punti - a.punti) : []
  const gpCompletati = classifica.gp
  
    ? classifica.gp.filter(g => g.completato).sort((a, b) => a.id - b.id)
    : []
  const gpDaCompletare = classifica.gp ? classifica.gp.filter(g => !g.completato) : []
  const gpTutti = classifica.gp ? classifica.gp : []

  return (
    <div style={{ height: '100vh', overflow: 'auto', background: '#f5f5f7', padding: isMobile ? '10px' : '20px' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', paddingBottom: '40px' }}>
        {/* HEADER */}
        <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'stretch' : 'center', justifyContent: isMobile ? 'flex-start' : 'flex-end', gap: isMobile ? '10px' : '15px', marginBottom: '20px', padding: isMobile ? 'calc(env(safe-area-inset-top, 0px) + 60px) 15px 15px' : '20px', background: 'white', borderRadius: '15px', boxShadow: '0 2px 10px rgba(0,0,0,0.1)', position: 'relative' }}>
          <button className="page-back-button" onClick={onBack}>Indietro</button>
          <h1 style={{ position: isMobile ? 'static' : 'absolute', left: 0, right: 0, fontSize: isMobile ? '22px' : '34px', fontWeight: 'bold', margin: 0, textAlign: isMobile ? 'left' : 'center', order: isMobile ? -1 : 0, pointerEvents: 'none' }}>{classifica.nome}</h1>
          <div style={{ display: 'flex', gap: '10px', alignSelf: isMobile ? 'flex-end' : 'auto', alignItems: 'center', position: 'relative', zIndex: 2 }}>
            {isAdmin && (
              <button onClick={() => setShowImpostazioni(true)}
                style={{
                  width: isMobile ? '44px' : '40px',
                  height: isMobile ? '44px' : '40px',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  padding: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '50%',
                  boxShadow: 'none',
                  borderWidth: 0,
                  borderColor: 'transparent',
                  borderStyle: 'none',
                  marginBottom: 0,
                }}
              >
                <svg viewBox="0 0 24 24" fill="#000" style={{ width: isMobile ? '28px' : '30px', height: isMobile ? '28px' : '30px' }}>
                  <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>
                </svg>
              </button>
            )}
            <div style={{ position: 'relative' }}>
              <button onClick={(e) => { const menu = e.currentTarget.nextSibling; menu.style.display = menu.style.display === 'block' ? 'none' : 'block' }} style={{ width: isMobile ? '44px' : '40px', height: isMobile ? '44px' : '40px', border: 'none', background: 'transparent', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg viewBox="0 0 24 24" fill="#34C759" style={{ width: isMobile ? '38px' : '38px', height: isMobile ? '38px' : '38px' }}>
                  <circle cx="12" cy="12" r="10" fill="#34C759"/>
                  <path d="M12 7v10M7 12h10" stroke="white" strokeWidth="2" strokeLinecap="round"/>
                </svg>
              </button>
              <div style={{ display: 'none', position: 'absolute', top: '100%', right: 0, background: 'white', borderRadius: '10px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', minWidth: isMobile ? '200px' : '250px', zIndex: 1000, marginTop: '10px' }}>
                {gpDaCompletare.length === 0 ? (
                  <div style={{ padding: '15px', color: '#999' }}>Nessun GP da completare</div>
                ) : (
                  gpDaCompletare.map(gp => (
                    <div key={gp.id} onClick={() => { setGpSelezionato(gp); setShowInserimentoGP(true) }} style={{ padding: isMobile ? '12px 15px' : '15px', cursor: 'pointer', borderBottom: '1px solid #eee', minHeight: isMobile ? '44px' : 'auto' }}>
                      {gp.tipo_weekend === 'sprintF1' ? '⚡️' : gp.tipo_weekend === 'f2' ? '🏎️' : '🏆'} {gp.nome}
                    </div>
                  ))
                )}
                {isAdmin && (
                  <>
                    <div style={{ borderTop: '2px solid #eee' }}></div>
                    <div onClick={() => { setGpSelezionato(null); setShowInserimentoGP(true) }} style={{ padding: isMobile ? '12px 15px' : '15px', cursor: 'pointer', color: '#007AFF', fontWeight: 'bold', minHeight: isMobile ? '44px' : 'auto' }}>+ Aggiungi nuovo GP</div>
                  </>
                )}
              </div>
            </div>
            <button onClick={() => setShowGrafico(true)} style={{ width: isMobile ? '44px' : '40px', height: isMobile ? '44px' : '40px', border: 'none', background: 'transparent', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg viewBox="0 0 24 24" fill="#000" style={{ width: isMobile ? '28px' : '30px', height: isMobile ? '28px' : '30px' }}>
                <path d="M3 3v18h18M7 14l4-4 4 4 6-6"/>
              </svg>
            </button>
          </div>
        </div>

       {/* GP COMPLETATI */}
{gpCompletati.length > 0 && (
  <div style={{ marginBottom: '20px' }}>
    <h2 style={{ fontSize: '22px', fontWeight: 'bold', marginBottom: '15px' }}>GP già inseriti</h2>

    {gpCompletati.map(gp => (
      <div
        key={gp.id}
        style={{
          background: 'white',
          borderRadius: '10px',
          marginBottom: '10px',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
        }}
      >
        {/* Header GP cliccabile */}
        <div
          onClick={() => setExpandedGP(prev => ({ ...prev, [gp.id]: !prev[gp.id] }))}
          style={{
            padding: '15px',
            cursor: 'pointer',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <span style={{ fontWeight: '600', fontSize: '16px' }}>
            {gp.tipo_weekend === 'sprintF1' ? '⚡️' : gp.tipo_weekend === 'f2' ? '🏎️' : '🏆'} {gp.nome}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '13px' }}>
            <button
              onClick={(e) => {
                e.stopPropagation()
                setGpSelezionato(gp)
                setShowInserimentoGP(true)
              }}
              style={{
                background: '#FF3B30',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '11px',
                padding: '5px 8px',
                fontWeight: 'bold',
                whiteSpace: 'nowrap'
              }}
              title="Modifica risultati"
            >
              MODIFICA
            </button>
            <span>{expandedGP[gp.id] ? '▲' : '▼'}</span>
          </div>
        </div>

        {/* Contenuto gare espandibile */}
        {expandedGP[gp.id] &&
          gp.gare &&
          gp.gare
            .filter(g => g.completata)
            .map(gara => (
              <div
                key={gara.id}
                style={{
                  padding: '15px',
                  borderTop: gp.tipo_weekend === 'sprintF1' ? '1px solid #eee' : 'none', // solo Sprint
                  background: gp.tipo_weekend === 'sprintF1' ? '#f9f9f9' : 'white',       // solo Sprint
                }}
              >
                {/* Risultati piloti ordinati */}
                {Object.entries(gara.risultati || {})
                  .map(([pilotaId, info]) => {
                    let posizione = null;
                    let flag = null;
                    if (typeof info === 'object' && info !== null) {
                      posizione = 'posizione' in info ? Number(info.posizione) : null;
                      flag = 'flag' in info ? info.flag : null;
                    } else {
                      posizione = Number(info);
                    }
                    return { pilotaId, posizione, flag };
                  })
                  .filter(({ posizione, flag }) => posizione !== null || flag)
                  .sort((a, b) => {
                    if (a.posizione !== null && b.posizione !== null) return a.posizione - b.posizione;
                    if (a.posizione !== null) return -1;
                    if (b.posizione !== null) return 1;
                    return String(a.flag).localeCompare(String(b.flag));
                  })
                  .map(({ pilotaId, posizione, flag }) => {
                    const pilota = classifica.piloti.find(p => String(p.id) === String(pilotaId));
                    if (!pilota) return null;
                    let desc = '';
                    if (flag) {
                      desc = String(flag).toUpperCase();
                    } else if (posizione !== null) {
                      desc = `${posizione}°`;
                    }
                    // Calcola punti gara
                    let puntiPos = 0;
                    let puntiPole = 0;
                    let puntiGiroVeloce = 0;
                    // Normalizza il flag per robustezza
                    const flagNorm = (flag || '').trim().toUpperCase();
                    if (flagNorm !== 'DNS' && flagNorm !== 'DSQ' && flagNorm !== 'DNF' && posizione !== null) {
                      puntiPos = pronosticoCampionato.calcolaPuntiPosizione(posizione, gara.tipo_gara, classifica, gara);
                    }
                    // Punti pole SEMPRE se pole_id, tranne DNS
                    const posQualifica = getPosQualifica(gara, pilotaId);
                    const puntiQualifica = flagNorm !== 'DNS' ? calcolaPuntiQualifica(gara, pilotaId, classifica) : 0;
                    const isPole = puntiQualifica > 0 && posQualifica === 1;
                    const isQualificaPunti = puntiQualifica > 0 && posQualifica > 1;
                    const isGiroVeloce = classifica.giro_veloce_attivo && String(gara.giro_veloce_id) === String(pilotaId) && flagNorm !== 'DNS';
                    puntiPole = puntiQualifica;
                    if (isGiroVeloce) puntiGiroVeloce = classifica.giro_veloce_valore || 1;
                    const puntiTot = puntiPos + puntiPole + puntiGiroVeloce;
                    // Dettaglio punti
                    let dettaglio = '';
                    if (puntiTot > 0) {
                      dettaglio = `+${puntiTot} (`;
                      if (puntiPos > 0) dettaglio += puntiPos;
                      if (puntiPole > 0) dettaglio += (puntiPos > 0 ? '+' : '') + puntiPole + (posQualifica === 1 ? 'P' : 'Q');
                      if (puntiGiroVeloce > 0) dettaglio += ((puntiPos > 0 || puntiPole > 0) ? '+' : '') + puntiGiroVeloce + 'FL';
                      dettaglio += ')';
                    }
                    return (
                      <div
                        key={pilotaId}
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 0' }}
                      >
                        <span>
                          {desc} {pilota.nome}
                          {isPole && (
                            <span title="Pole Position" style={{
                              display: 'inline-block',
                              background: 'linear-gradient(90deg, #34c759 0%, #28a745 100%)',
                              color: 'white',
                              borderRadius: '8px',
                              fontWeight: 'bold',
                              fontSize: '11px',
                              padding: '2px 7px',
                              marginLeft: 6,
                              verticalAlign: 'middle',
                              letterSpacing: '1px',
                              boxShadow: '0 1px 3px rgba(52,199,89,0.15)'
                            }}>POLE</span>
                          )}
                          {isQualificaPunti && (
                            <span title={`${posQualifica}º in qualifica`} style={{
                              display: 'inline-block',
                              background: 'linear-gradient(90deg, #5ac8fa 0%, #007aff 100%)',
                              color: 'white',
                              borderRadius: '8px',
                              fontWeight: 'bold',
                              fontSize: '11px',
                              padding: '2px 7px',
                              marginLeft: 6,
                              verticalAlign: 'middle',
                              letterSpacing: '1px',
                              boxShadow: '0 1px 3px rgba(0,122,255,0.15)'
                            }}>Q{posQualifica}</span>
                          )}
                          {isGiroVeloce && (
                            <span title="Giro Veloce" style={{
                              display: 'inline-block',
                              background: 'linear-gradient(90deg, #a259ff 0%, #6e27c5 100%)',
                              color: 'white',
                              borderRadius: '8px',
                              fontWeight: 'bold',
                              fontSize: '11px',
                              padding: '2px 7px',
                              marginLeft: 6,
                              verticalAlign: 'middle',
                              letterSpacing: '1px',
                              boxShadow: '0 1px 3px rgba(162,89,255,0.15)'
                            }}>FL</span>
                          )}
                        </span>
                        <span style={{ fontWeight: 'bold', color: '#333', minWidth: 32, textAlign: 'right' }}>{dettaglio}</span>
                      </div>
                    );
                  })}
              </div>
            ))}
      </div>
    ))}
  </div>
)}

        {/* CLASSIFICA PILOTI */}
        <div style={{ marginBottom: '20px' }}>
          <h2 style={{ fontSize: '22px', fontWeight: 'bold', marginBottom: '15px' }}>Classifica Piloti</h2>
          <div style={{ background: 'white', borderRadius: '10px', padding: '15px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            {pilotiOrdinati.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#999', padding: '20px' }}>Nessun pilota inserito</div>
            ) : (
              pilotiOrdinati.map((p, i) => (
                <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '15px', padding: '12px 0', borderBottom: i < pilotiOrdinati.length - 1 ? '1px solid #eee' : 'none' }}>
                  <div style={{ fontSize: '20px', fontWeight: 'bold', minWidth: '30px' }}>{i + 1}</div>
                  <div style={{ width: '8px', height: '40px', background: p.colore || '#007AFF', borderRadius: '4px' }}></div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '600', fontSize: '16px' }}>{p.nome}</div>
                    <div style={{ fontSize: '14px', color: '#666' }}>{p.team}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{p.punti || 0}</div>
                    {i > 0 && <div style={{ fontSize: '14px', color: '#999' }}>+{pilotiOrdinati[0].punti - p.punti}</div>}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* CLASSIFICA COSTRUTTORI */}
        <div style={{ marginBottom: '20px' }}>
          <h2 style={{ fontSize: '22px', fontWeight: 'bold', marginBottom: '15px' }}>Classifica Costruttori</h2>
          <div style={{ background: 'white', borderRadius: '10px', padding: '15px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            {costruttoriOrdinati.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#999', padding: '20px' }}>Nessun costruttore inserito</div>
            ) : (
              costruttoriOrdinati.map((c, i) => (
                <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '15px', padding: '12px 0', borderBottom: i < costruttoriOrdinati.length - 1 ? '1px solid #eee' : 'none' }}>
                  <div style={{ fontSize: '20px', fontWeight: 'bold', minWidth: '30px' }}>{i + 1}</div>
                  <div style={{ width: '8px', height: '40px', background: c.colore || '#007AFF', borderRadius: '4px' }}></div>
                  <div style={{ flex: 1, fontWeight: '600', fontSize: '16px' }}>{c.nome}</div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{c.punti || 0}</div>
                    {i > 0 && <div style={{ fontSize: '14px', color: '#999' }}>+{costruttoriOrdinati[0].punti - c.punti}</div>}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* CLASSIFICA MOTORISTI */}
        {classifica.motoristi_attivo && (
          <div style={{ marginBottom: '20px' }}>
            <h2 style={{ fontSize: '22px', fontWeight: 'bold', marginBottom: '15px' }}>Classifica Motoristi</h2>
            <div style={{ background: 'white', borderRadius: '10px', padding: '15px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
              {motoristiOrdinati.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#999', padding: '20px' }}>Nessun motorista inserito</div>
              ) : (
                motoristiOrdinati.map((m, i) => (
                  <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '15px', padding: '12px 0', borderBottom: i < motoristiOrdinati.length - 1 ? '1px solid #eee' : 'none' }}>
                    <div style={{ fontSize: '20px', fontWeight: 'bold', minWidth: '30px' }}>{i + 1}</div>
                    <div style={{ width: '8px', height: '40px', background: m.colore || '#007AFF', borderRadius: '4px' }}></div>
                    <div style={{ flex: 1, fontWeight: '600', fontSize: '16px' }}>{m.nome}</div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{m.punti || 0}</div>
                      {i > 0 && <div style={{ fontSize: '14px', color: '#999' }}>+{motoristiOrdinati[0].punti - m.punti}</div>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ===== INSERIMENTO RISULTATI GP =====
function InserimentoRisultatiGP({ classifica, gpPreselezionato, onClose, onSave, onClassificaUpdate }) {
    // Stato per pannello sync Timing71
    const [showSyncPanel, setShowSyncPanel] = useState(false);
    const [timing71Sessions, setTiming71Sessions] = useState([]);
    const [syncLoading, setSyncLoading] = useState(false);
    const [syncStatus, setSyncStatus] = useState(null);
    const [syncMessage, setSyncMessage] = useState('');

    // Carica sessioni Timing71
    async function caricaSessioniTiming71() {
      setSyncLoading(true);
      try {
        const u = JSON.parse(sessionStorage.getItem('user'));
        if (!u?.id) {
          setSyncStatus('error'); setSyncMessage('❌ Utente non autenticato');
          setSyncLoading(false); return;
        }
        const ieri = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        await supabase.from('timing71_import').delete()
          .eq('user_id', u.id)
          .lt('created_at', ieri);

        const { data, error } = await supabase
          .from('timing71_import')
          .select('*')
          .eq('user_id', u.id)
          .order('created_at', { ascending: false })
          .limit(20);
        if (error) {
          setSyncStatus('error'); setSyncMessage('❌ Errore: ' + error.message);
          setSyncLoading(false); return;
        }
        setTiming71Sessions(data || []);
      } catch(e) {
        setSyncStatus('error'); setSyncMessage('❌ Errore lettura sessione');
      }
      setSyncLoading(false);
    }

    // Cancella una sessione Timing71
    async function cancellaSessioneTiming71(sessioneId) {
      try {
        const u = JSON.parse(sessionStorage.getItem('user'));
        if (!u?.id) return;
        
        const { error } = await supabase
          .from('timing71_import')
          .delete()
          .eq('id', sessioneId)
          .eq('user_id', u.id);
        
        if (error) {
          setSyncStatus('error'); setSyncMessage('❌ Errore cancellazione: ' + error.message);
          return;
        }
        
        // Rimuovi la sessione dalla lista locale
        setTiming71Sessions(prev => prev.filter(s => s.id !== sessioneId));
        setSyncStatus('success'); setSyncMessage('✅ Sessione cancellata');
      } catch(e) {
        setSyncStatus('error'); setSyncMessage('❌ Errore cancellazione sessione');
      }
    }

    // Importa solo le posizioni da una sessione Timing71, matchando per nome pilota
    function importaSoloPosizioni(sessione) {
      if (!sessione || !Array.isArray(sessione.data)) return;
      
      // Funzione per normalizzare il nome (rimuovi spazi, caratteri speciali, accenti, converti in minuscolo)
      const normalizzaNome = (nome) => {
        const mappaCaratteriSpeciali = {
          'ł': 'l', 'Ł': 'l',
          'ø': 'o', 'Ø': 'o',
          'ß': 'ss',
          'æ': 'ae', 'Æ': 'ae',
          'œ': 'oe', 'Œ': 'oe',
          'đ': 'd', 'Đ': 'd',
          'ħ': 'h', 'Ħ': 'h',
          'ı': 'i',
          'ĸ': 'k',
          'ŋ': 'n', 'Ŋ': 'n',
          'þ': 'th', 'Þ': 'th',
          'ð': 'd', 'Ð': 'd'
        };
        
        return nome.toLowerCase()
          .split('').map(c => mappaCaratteriSpeciali[c] || c).join('')
          .normalize('NFD') // Normalizza in forma decomposta (separa accenti dalle lettere)
          .replace(/[\u0300-\u036f]/g, '') // Rimuovi i diacritici (accenti)
          .replace(/[^a-z0-9]/g, '') // Rimuovi tutti i caratteri non alfanumerici
          .replace(/\s+/g, ''); // Rimuovi spazi
      };
      
      // Crea una mappa nome pilota -> posizione dalla sessione Timing71
      const posMap = {};
      sessione.data.forEach(row => {
        const nomePilota = row.Pilota || row.DRIVER || row.Driver || row.pilota || row["Nome"] || row["NOME"] || row["driver"] || '';
        const posizione = row.Posizione || row.POS || row.posizione || row["Pos"] || row["POSIZIONE"] || row["pos"] || '';
        if (nomePilota && posizione) {
          const nomeNormalizzato = normalizzaNome(nomePilota);
          posMap[nomeNormalizzato] = posizione;
        }
      });
      
      setRisultati(prev => {
        const nuovo = { ...prev };
        let matchCount = 0;
        classifica.piloti.forEach(p => {
          const nome = (p.nome || '').trim();
          const nomeNormalizzato = normalizzaNome(nome);
          
          // Prova prima il match esatto normalizzato
          if (nomeNormalizzato && posMap[nomeNormalizzato]) {
            nuovo[p.id] = posMap[nomeNormalizzato];
            matchCount++;
          } else {
            // Se non trova match esatto, prova il match sul cognome (ultima parola)
            const cognome = nome.split(' ').pop();
            const cognomeNormalizzato = normalizzaNome(cognome);
            
            // Cerca match parziale nel posMap
            for (const [key, value] of Object.entries(posMap)) {
              if (key.includes(cognomeNormalizzato) || cognomeNormalizzato.includes(key)) {
                nuovo[p.id] = value;
                matchCount++;
                break;
              }
            }
          }
        });
        console.log(`[DEBUG] Match trovati: ${matchCount}/${classifica.piloti.length}`);
        return nuovo;
      });
      setSyncStatus('success');
      setSyncMessage('✅ Posizioni aggiornate solo per i piloti già presenti');
      setShowSyncPanel(false);
    }
  const [showGaraAccorciata, setShowGaraAccorciata] = useState(false);
  const [percentualeAccorciata, setPercentualeAccorciata] = useState(null);
  const [customPiloti, setCustomPiloti] = useState(1);
  const [customPunti, setCustomPunti] = useState(['']);
  const [customMode, setCustomMode] = useState(false);
          const [giroVeloceId, setGiroVeloceId] = useState(null);
        const [poleId, setPoleId] = useState(null);
        const [qualificaIds, setQualificaIds] = useState([]); // ordine di qualifica (indice 0 = pole)
        const [poleBonusNegato, setPoleBonusNegato] = useState(false); // true = niente punto bonus pole (no giro cronometrato in ogni duello)
      const [risultati, setRisultati] = useState({});
    // Trova posizioni duplicate
    const posizioniValide = Object.values(risultati).filter(v => v && !isNaN(Number(v)));
    const posizioniDuplicate = posizioniValide.filter((val, idx, arr) => arr.indexOf(val) !== idx);
  const isDoppione = (val) => val && !isNaN(Number(val)) && posizioniValide.filter(v => v === val).length > 1;

  const [searchTerm, setSearchTerm] = useState('');
  const [pilotaSelezionato, setPilotaSelezionato] = useState(null);
  const [step, setStep] = useState(gpPreselezionato ? 1 : 0)
  const [nomeGP, setNomeGP] = useState(gpPreselezionato ? gpPreselezionato.nome : '')
  const [tipoWeekend, setTipoWeekend] = useState(gpPreselezionato ? gpPreselezionato.tipo_weekend : 'standard')
  const [gp, setGp] = useState(gpPreselezionato ? {
    ...gpPreselezionato,
    gare: gpPreselezionato.gare && gpPreselezionato.gare.length > 0 ? gpPreselezionato.gare : 
          gpPreselezionato.tipo_weekend === 'standard' ? [{ id: Date.now(), tipo_gara: 'principale', risultati: {}, completata: false }] :
          gpPreselezionato.tipo_weekend === 'sprintF1' ? [{ id: Date.now(), tipo_gara: 'sprint', risultati: {}, completata: false }, { id: Date.now() + 1, tipo_gara: 'principale', risultati: {}, completata: false }] :
          [{ id: Date.now(), tipo_gara: 'f2sprint', risultati: {}, completata: false }, { id: Date.now() + 1, tipo_gara: 'featureRace', risultati: {}, completata: false }]
  } : null)
  // Patch: open on first incomplete race
  const getFirstIncompleteGaraIdx = (gpObj) => {
    if (!gpObj || !gpObj.gare) return 0;
    const idx = gpObj.gare.findIndex(g => !g.completata);
    return idx >= 0 ? idx : 0;
  };
  const [garaCorrente, setGaraCorrente] = useState(() => getFirstIncompleteGaraIdx(gpPreselezionato ? {
    ...gpPreselezionato,
    gare: gpPreselezionato.gare && gpPreselezionato.gare.length > 0 ? gpPreselezionato.gare : 
          gpPreselezionato.tipo_weekend === 'standard' ? [{ id: Date.now(), tipo_gara: 'principale', risultati: {}, completata: false }] :
          gpPreselezionato.tipo_weekend === 'sprintF1' ? [{ id: Date.now(), tipo_gara: 'sprint', risultati: {}, completata: false }, { id: Date.now() + 1, tipo_gara: 'principale', risultati: {}, completata: false }] :
          [{ id: Date.now(), tipo_gara: 'f2sprint', risultati: {}, completata: false }, { id: Date.now() + 1, tipo_gara: 'featureRace', risultati: {}, completata: false }]
  } : null));
  // Funzione per mappare i risultati salvati nel formato adatto agli input
  function mapRisultatiInput(ris) {
    if (!ris) return {};
    const out = {};
    Object.entries(ris).forEach(([pilotaId, val]) => {
      if (val && typeof val === 'object') {
        if ('posizione' in val) out[pilotaId] = val.posizione;
        if ('flag' in val) out[`${pilotaId}_flag`] = val.flag;
      } else {
        out[pilotaId] = val;
      }
    });
    return out;
  }
// RIMOSSI BLOCCHI JSX ERRATI FUORI DAL RETURN

  useEffect(() => {
    if (gpPreselezionato && gp && gp.gare && gp.gare[garaCorrente]) {
      const garaAttuale = gp.gare[garaCorrente];
      setRisultati(mapRisultatiInput(garaAttuale.risultati));
      setPoleId(garaAttuale.pole_id || null);
      setQualificaIds(getOrdineQualifica(garaAttuale));
      setPoleBonusNegato(!!garaAttuale.pole_bonus_negato);
      setGiroVeloceId(garaAttuale.giro_veloce_id || null);
    }
  }, [gpPreselezionato, garaCorrente, gp]);

  const aggiungiGP = async () => {
    if (!nomeGP) return
    const gare = tipoWeekend === 'standard'
      ? [{ id: Date.now(), tipo_gara: 'principale', risultati: {}, completata: false }]
      : tipoWeekend === 'sprintF1'
      ? [{ id: Date.now(), tipo_gara: 'sprint', risultati: {}, completata: false }, { id: Date.now() + 1, tipo_gara: 'principale', risultati: {}, completata: false }]
      : [{ id: Date.now(), tipo_gara: 'f2sprint', risultati: {}, completata: false }, { id: Date.now() + 1, tipo_gara: 'featureRace', risultati: {}, completata: false }]
    const nuovoGP = {
      id: Date.now(),
      nome: nomeGP,
      tipo_weekend: tipoWeekend,
      completato: false,
      gare
    }
    setGp(nuovoGP)
    setGaraCorrente(0)
    setStep(1)

    // Salva subito il GP (ancora senza risultati) sulla classifica: così conta già
    // per i punti massimi rimanenti e resta visibile anche uscendo senza compilarlo
    const nuoviGPClassifica = [...(Array.isArray(classifica.gp) ? classifica.gp : []), nuovoGP]
    const targetTable = classifica.isCustom ? 'classifiche_custom' : 'classifiche'
    const { error } = await supabase.from(targetTable).update({ gp: nuoviGPClassifica }).eq('id', classifica.id)
    if (error) {
      console.error('Errore salvataggio nuovo GP (vuoto):', error)
    } else if (onClassificaUpdate) {
      onClassificaUpdate({ ...classifica, gp: nuoviGPClassifica })
    }
  }

  // Campi qualifica da salvare nella gara. Con la tabella qualifica salviamo l'ordine completo
  // e teniamo pole_id = 1º, così tutto ciò che legge pole_id (badge, spareggi) continua a funzionare.
  const campiQualifica = () => {
    if (getTabellaQualifica(classifica)) {
      const ids = qualificaIds.filter(Boolean).map(String);
      return { pole_id: ids[0] || null, qualifica_ids: ids, pole_bonus_negato: !!poleBonusNegato };
    }
    return { pole_id: poleId, qualifica_ids: poleId ? [String(poleId)] : [] };
  };

  // Salva SOLO la gara attiva (Sprint o Feature), non tutto il GP
  const salvaRisultatiGara = () => {
    const gare = [...gp.gare];
    // Prepara risultati con flag DNS/DNF/DSQ
    const risultatiConFlag = {};
        Object.keys(risultati).forEach(key => {
      if (key.endsWith('_flag')) return;
      const pilotaId = key;
      const flag = risultati[`${pilotaId}_flag`] || '';
      const posizione = risultati[pilotaId];
      const teamAlMomento = classifica.piloti.find(p => String(p.id) === String(pilotaId))?.team;
      if (flag && posizione) {
        risultatiConFlag[pilotaId] = { posizione, flag, team: teamAlMomento };
      } else if (flag) {
        risultatiConFlag[pilotaId] = { flag, team: teamAlMomento };
      } else if (posizione) {
        risultatiConFlag[pilotaId] = { posizione, team: teamAlMomento };
      }
    });
    gare[garaCorrente] = {
      ...gare[garaCorrente],
      risultati: risultatiConFlag,
      ...campiQualifica(),
      giro_veloce_id: giroVeloceId,
      completata: true
    };
    // Il GP è completato solo se tutte le gare sono completate
    const tutteCompletate = gare.every(g => g.completata);
    const gpAggiornato = { ...gp, gare, completato: tutteCompletate };
    // Aggiorna lo stato locale gp per sincronizzare
    setGp(gpAggiornato);
    // Aggiorna la lista GP nella classifica
    let nuoviGP = Array.isArray(classifica.gp) ? [...classifica.gp] : [];
    const idx = nuoviGP.findIndex(g => g.id === gpAggiornato.id);
    if (idx >= 0) {
      nuoviGP[idx] = gpAggiornato;
    } else {
      nuoviGP.push(gpAggiornato);
    }
    // Ricalcola punti piloti/costruttori
    const nuoviPiloti = classifica.piloti.map(p => ({ ...p, punti: 0 }));
    const nuoviCostruttori = classifica.costruttori.map(c => ({ ...c, punti: 0 }));
    const nuoviMotoristi = classifica.motoristi_attivo && classifica.motoristi ? classifica.motoristi.map(m => ({ ...m, punti: 0 })) : [];
    nuoviGP.forEach(gpItem => {
      gpItem.gare.forEach(gara => {
        Object.entries(gara.risultati || {}).forEach(([pilotaId, info]) => {
          const pilota = nuoviPiloti.find(p => String(p.id) === String(pilotaId));
          if (!pilota) return;
          // Normalizza il flag per robustezza
          const flagNorm = (info.flag || '').trim().toUpperCase();
          // Punti posizione SOLO se non DNS/DSQ/DNF
          let punti = 0;
          if (flagNorm !== 'DNS' && flagNorm !== 'DSQ' && flagNorm !== 'DNF') {
            const pos = info.posizione;
            if (typeof pos !== 'undefined' && gara) {
              punti += pronosticoCampionato.calcolaPuntiPosizione(pos, gara.tipo_gara, classifica, gara);
            }
          }
          // Punti pole SEMPRE se pole_id, tranne DNS
          if (flagNorm !== 'DNS') {
            punti += calcolaPuntiQualifica(gara, pilotaId, classifica);
          }
          // Punti giro veloce SEMPRE se giro_veloce_id, tranne DNS
          if (classifica.giro_veloce_attivo && String(gara.giro_veloce_id) === String(pilotaId) && flagNorm !== 'DNS') {
            punti += classifica.giro_veloce_valore || 1;
          }
          pilota.punti = (pilota.punti || 0) + punti;
                    const teamAlMomento = info.team || pilota.team;
          const costruttore = nuoviCostruttori.find(c => c.nome === teamAlMomento);
          if (costruttore) {
            costruttore.punti = (costruttore.punti || 0) + punti;
          }
          if (classifica.motoristi_attivo && costruttore) {
            const motorista = nuoviMotoristi.find(m => m.nome === costruttore.motore);
            if (motorista) {
              motorista.punti = (motorista.punti || 0) + punti;
            }
          }
        });
      });
    });
    nuoviPiloti.sort((a, b) => (b.punti || 0) - (a.punti || 0)).forEach((p, i) => {
      p.distacco = i === 0 ? 0 : (nuoviPiloti[0].punti || 0) - (p.punti || 0);
    });
    nuoviCostruttori.sort((a, b) => (b.punti || 0) - (a.punti || 0)).forEach((c, i) => {
      c.distacco = i === 0 ? 0 : (nuoviCostruttori[0].punti || 0) - (c.punti || 0);
    });
    nuoviMotoristi.sort((a, b) => (b.punti || 0) - (a.punti || 0)).forEach((m, i) => {
      m.distacco = i === 0 ? 0 : (nuoviMotoristi[0].punti || 0) - (m.punti || 0);
    });
    onSave({ ...classifica, gp: nuoviGP, piloti: nuoviPiloti, costruttori: nuoviCostruttori, motoristi: nuoviMotoristi });
    onClose();
  }

  const garaNoNDispudata = () => {
    const gare = [...gp.gare]
    gare[garaCorrente] = {
      ...gare[garaCorrente],
      risultati: {},  // Nessun risultato
      pole_id: null,
      qualifica_ids: [],
      pole_bonus_negato: false,
      giro_veloce_id: null,
      completata: true,
      non_disputata: true  // Flag per marcare come non disputata
    }
    
    const gpAggiornato = { ...gp, gare }
    
    if (garaCorrente < gp.gare.length - 1) {
      setGp(gpAggiornato)
      setGaraCorrente(garaCorrente + 1)
      setRisultati({})
      setPoleId(null)
      setQualificaIds([])
      setPoleBonusNegato(false)
      setGiroVeloceId(null)
    } else {
      const gpFinale = { ...gpAggiornato, completato: true }
      const nuoviGP = classifica.gp ? [...classifica.gp.filter(g => g.id !== gpFinale.id), gpFinale] : [gpFinale]
      
      const nuoviPiloti = [...classifica.piloti]
      const nuoviCostruttori = [...classifica.costruttori]
      const nuoviMotoristi = classifica.motoristi ? [...classifica.motoristi] : []
      
      // Non assegna alcun punto poiché la gara non è stata disputata
      
      console.log('Gara non disputata - Nessun punto assegnato')
      
      onSave({ ...classifica, gp: nuoviGP, piloti: nuoviPiloti, costruttori: nuoviCostruttori, motoristi: nuoviMotoristi })
      onClose()
    }
  }


  const garaAccorciata = () => {
    const gare = [...gp.gare]
    // Prepara risultati con flag DNS/DNF/DSQ come in salvaRisultatiGara
        const risultatiConFlag = {};
    Object.keys(risultati).forEach(key => {
      if (key.endsWith('_flag')) return;
      const pilotaId = key;
      const flag = risultati[`${pilotaId}_flag`] || '';
      const teamAlMomento = classifica.piloti.find(p => String(p.id) === String(pilotaId))?.team;
      if (flag) {
        risultatiConFlag[pilotaId] = { flag, team: teamAlMomento };
      } else if (risultati[pilotaId]) {
        risultatiConFlag[pilotaId] = { posizione: risultati[pilotaId], team: teamAlMomento };
      }
    });
    gare[garaCorrente] = {
      ...gare[garaCorrente],
      risultati: risultatiConFlag,
      ...campiQualifica(),
      giro_veloce_id: giroVeloceId,
      completata: true,
      accorciata: true,
      percentuale_accorciata: percentualeAccorciata,
      custom_punti: percentualeAccorciata === 'custom' ? customPunti : undefined
    }
    
    const gpAggiornato = { ...gp, gare }
    let gpFinale = null
    
    // Calcola e salva la classifica aggiornata dopo OGNI gara accorciata
    let nuovoGPsalvato = gpAggiornato;
    let nuoviGP = Array.isArray(classifica.gp) ? [...classifica.gp] : [];
    const idx = nuoviGP.findIndex(g => g.id === nuovoGPsalvato.id);
    if (idx >= 0) {
      nuoviGP[idx] = nuovoGPsalvato;
    } else {
      nuoviGP.push(nuovoGPsalvato);
    }
    // Ricalcola punti piloti/costruttori (come in salvaRisultatiGara)
    const nuoviPiloti = classifica.piloti.map(p => ({ ...p, punti: 0 }));
    const nuoviCostruttori = classifica.costruttori.map(c => ({ ...c, punti: 0 }));
    const nuoviMotoristi = classifica.motoristi_attivo && classifica.motoristi ? classifica.motoristi.map(m => ({ ...m, punti: 0 })) : [];
    nuoviGP.forEach(gpItem => {
      gpItem.gare.forEach(gara => {
        Object.entries(gara.risultati || {}).forEach(([pilotaId, info]) => {
          const pilota = nuoviPiloti.find(p => String(p.id) === String(pilotaId));
          if (!pilota) return;
          if (info.flag === 'DNS' || info.flag === 'DSQ' || info.flag === 'DNF') return;
          const pos = info.posizione;
          let punti = pronosticoCampionato.calcolaPuntiPosizione(pos, gara.tipo_gara, classifica, gara);
          punti += calcolaPuntiQualifica(gara, pilotaId, classifica);
          if (classifica.giro_veloce_attivo && String(gara.giro_veloce_id) === String(pilotaId)) {
            punti += classifica.giro_veloce_valore || 1;
          }
          pilota.punti = (pilota.punti || 0) + punti;
                    const teamAlMomento = info.team || pilota.team;
          const costruttore = nuoviCostruttori.find(c => c.nome === teamAlMomento);
          if (costruttore) {
            costruttore.punti = (costruttore.punti || 0) + punti;
          }
          if (classifica.motoristi_attivo && costruttore) {
            const motorista = nuoviMotoristi.find(m => m.nome === costruttore.motore);
            if (motorista) {
              motorista.punti = (motorista.punti || 0) + punti;
            }
          }
        });
      });
    });
    nuoviPiloti.sort((a, b) => (b.punti || 0) - (a.punti || 0)).forEach((p, i) => {
      p.distacco = i === 0 ? 0 : (nuoviPiloti[0].punti || 0) - (p.punti || 0);
    });
    nuoviCostruttori.sort((a, b) => (b.punti || 0) - (a.punti || 0)).forEach((c, i) => {
      c.distacco = i === 0 ? 0 : (nuoviCostruttori[0].punti || 0) - (c.punti || 0);
    });
    nuoviMotoristi.sort((a, b) => (b.punti || 0) - (a.punti || 0)).forEach((m, i) => {
      m.distacco = i === 0 ? 0 : (nuoviMotoristi[0].punti || 0) - (m.punti || 0);
    });
    onSave({ ...classifica, gp: nuoviGP, piloti: nuoviPiloti, costruttori: nuoviCostruttori, motoristi: nuoviMotoristi });
    onClose();
    // NON avanzare automaticamente alla gara successiva: lascia che l’utente decida quando farlo
  }

  if (step === 0) {
    return (
      <div style={{ padding: '40px', maxWidth: '800px', margin: '0 auto', background: 'white', borderRadius: '20px', position: 'relative' }}>
        <button onClick={onClose} aria-label="Chiudi" style={{ position: 'absolute', top: '15px', right: '15px', background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
        <h1 style={{ fontSize: '28px', marginBottom: '30px', textAlign: 'center' }}>Aggiungi nuovo GP</h1>
        
        <div style={{ marginBottom: '20px' }}>
          <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Nome GP</label>
          <input type="text" value={nomeGP} onChange={(e) => setNomeGP(e.target.value)} placeholder="es. Bahrain" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '16px' }} />
        </div>

        <div style={{ marginBottom: '30px' }}>
          <label style={{ display: 'block', marginBottom: '12px', fontWeight: '600' }}>Tipo Weekend</label>
          <div style={{ display: 'grid', gap: '10px' }}>
            <button onClick={() => setTipoWeekend('standard')} style={{ padding: '15px', background: tipoWeekend === 'standard' ? '#007AFF' : 'white', color: tipoWeekend === 'standard' ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
              <div style={{ fontWeight: 'bold' }}>🏆 Weekend Standard</div>
              <div style={{ fontSize: '14px', opacity: 0.8 }}>Solo gara principale (25-18-15...)</div>
            </button>
            <button onClick={() => setTipoWeekend('sprintF1')} style={{ padding: '15px', background: tipoWeekend === 'sprintF1' ? '#007AFF' : 'white', color: tipoWeekend === 'sprintF1' ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
              <div style={{ fontWeight: 'bold' }}>⚡️ Weekend Sprint F1</div>
              <div style={{ fontSize: '14px', opacity: 0.8 }}>Sprint sabato (8-7-6...) + GP domenica (25-18-15...)</div>
            </button>
            <button onClick={() => setTipoWeekend('f2')} style={{ padding: '15px', background: tipoWeekend === 'f2' ? '#007AFF' : 'white', color: tipoWeekend === 'f2' ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
              <div style={{ fontWeight: 'bold' }}>🏎️ Weekend Formula 2</div>
              <div style={{ fontSize: '14px', opacity: 0.8 }}>Sprint Race (15-12-10...) + Feature Race (25-18-15...)</div>
            </button>
          </div>
        </div>

        <button onClick={aggiungiGP} disabled={!nomeGP} style={{ width: '100%', padding: '15px', background: nomeGP ? '#007AFF' : '#ccc', color: 'white', border: 'none', borderRadius: '15px', fontSize: '18px', fontWeight: 'bold', cursor: nomeGP ? 'pointer' : 'not-allowed' }}>
          Avanti
        </button>
      </div>
    )
  }

  const garaAttuale = gp.gare[garaCorrente]
  const pilotiAttivi = classifica.piloti.filter(p => p.attivo).sort((a, b) => {
    // Funzione helper per estrarre il cognome completo (con particelle)
    const estraiCognomeCompleto = (pilota) => {
      if (pilota.cognome_pilota) return pilota.cognome_pilota.toLowerCase();
      const parti = pilota.nome.split(' ');
      const particelle = ['van', 'de', 'di', 'von', 'der', 'den', 'le', 'la', 'del', 'della', 'da', 'dos'];
      if (parti.length > 1 && particelle.includes(parti[parti.length - 2]?.toLowerCase())) {
        return parti.slice(-2).join(' ').toLowerCase();
      }
      return parti.pop().toLowerCase();
    };
    const cognomeA = estraiCognomeCompleto(a);
    const cognomeB = estraiCognomeCompleto(b);
    return cognomeA.localeCompare(cognomeB);
  })

  // Funzione helper per mostrare cognome + nome
  const formatNomePilota = (pilota) => {
    // Se il pilota ha i campi separati, usali direttamente
    if (pilota.nome_pilota && pilota.cognome_pilota) {
      return `${pilota.cognome_pilota} ${pilota.nome_pilota}`;
    }
    // Altrimenti usa il campo nome esistente con la logica di inversione
    const nome = pilota.nome;
    const parti = nome.split(' ');
    if (parti.length === 1) return nome;
    // Particelle comuni che fanno parte del cognome
    const particelle = ['van', 'de', 'di', 'von', 'der', 'den', 'le', 'la', 'del', 'della', 'da', 'dos'];
    // Se l'ultima parte è una particella, prende anche la penultima
    if (particelle.includes(parti[parti.length - 2]?.toLowerCase())) {
      const cognome = parti.slice(-2).join(' ');
      const nomeRestante = parti.slice(0, -2).join(' ');
      return `${cognome} ${nomeRestante}`;
    }
    const cognome = parti.pop();
    return `${cognome} ${parti.join(' ')}`;
  }

  // Calcola le posizioni già assegnate (escludendo il pilota corrente)
  const posizioniAssegnate = Object.entries(risultati)
    .filter(([key, val]) => !key.endsWith('_flag') && val)
    .map(([key, val]) => val);

  // --- TABS Sprint/Main ---
  const isSprintF1 = gp.tipo_weekend === 'sprintF1' && gp.gare.length === 2;
  const isF2 = gp.tipo_weekend === 'f2' && gp.gare.length === 2;
  const tabLabels = isF2 ? [
    { label: 'Sprint Race', idx: gp.gare.findIndex(g => g.tipo_gara === 'f2sprint') },
    { label: 'Feature Race', idx: gp.gare.findIndex(g => g.tipo_gara === 'featureRace') }
  ] : isSprintF1 ? [
    { label: 'Sprint Race', idx: gp.gare.findIndex(g => g.tipo_gara === 'sprint') },
    { label: 'Gara Principale', idx: gp.gare.findIndex(g => g.tipo_gara === 'principale') }
  ] : [];

  return (
    <div style={{ padding: '40px', maxWidth: '800px', margin: '0 auto', background: 'white', borderRadius: '20px', maxHeight: '90vh', overflow: 'auto', position: 'relative' }}>
      <button onClick={onClose} aria-label="Chiudi" style={{ position: 'absolute', top: '15px', right: '15px', background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
      <h1 style={{ fontSize: '28px', marginBottom: '10px', textAlign: 'center' }}>GP: {gp.nome}</h1>
      {tabLabels.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: '0', marginBottom: '28px', marginTop: '8px', borderBottom: '3px solid #e0eaff', width: '100%' }}>
          {tabLabels.map(tab => (
            <button
              key={tab.label}
              onClick={() => setGaraCorrente(tab.idx)}
              style={{
                background: 'none',
                border: 'none',
                borderBottom: garaCorrente === tab.idx ? '4px solid #007AFF' : '3px solid transparent',
                color: garaCorrente === tab.idx ? '#007AFF' : '#888',
                fontWeight: garaCorrente === tab.idx ? '800' : '600',
                fontSize: '1.6rem',
                padding: '10px 38px 8px 38px',
                margin: '0 8px',
                cursor: 'pointer',
                outline: 'none',
                transition: 'all 0.18s',
                borderRadius: '0',
                boxShadow: 'none',
                letterSpacing: '0.5px',
                position: 'relative',
                top: garaCorrente === tab.idx ? '1px' : '0',
                backgroundColor: 'transparent',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}
      <h2 style={{ fontSize: '20px', marginBottom: '30px', textAlign: 'center', color: '#666' }}>
        {garaAttuale.tipo_gara === 'principale' ? '🏁 Gara Principale' :
         garaAttuale.tipo_gara === 'sprint' ? '⚡️ Sprint Race' :
         garaAttuale.tipo_gara === 'featureRace' ? '🏆 Feature Race' :
         '🏎️ Sprint Race'}
      </h2>

      <div style={{ marginBottom: '30px' }}>
        <div style={{ marginBottom: '10px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button onClick={() => { setShowSyncPanel(true); caricaSessioniTiming71(); }} style={{ alignSelf: 'flex-end', background: '#16a34a', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: 600, fontSize: '14px', cursor: 'pointer', boxShadow: '0 2px 8px rgba(22, 163, 74, 0.3)', transition: 'all 0.2s ease' }}>
            Importa posizioni
          </button>
        </div>
        
        {/* BARRA DI RICERCA PILOTA */}
        <div style={{ marginBottom: 18 }}>
          <input 
            type="text"
            placeholder="🔍 Cerca pilota per nome..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '12px',
              border: '2px solid #007AFF',
              fontSize: '16px',
              outline: 'none',
              boxShadow: '0 4px 12px rgba(0,122,255,0.1)'
            }}
          />
        </div>
              {/* MODAL/PANNELLO SYNC TIMING71 */}
              {showSyncPanel && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.35)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div style={{ background: 'white', borderRadius: '16px', padding: '32px', minWidth: 340, maxWidth: 420, width: '90%', boxShadow: '0 4px 24px rgba(0,0,0,0.13)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                      <h2 style={{ margin: 0, fontSize: '20px', color: '#2563eb' }}>Sessioni Timing71</h2>
                      <button onClick={() => setShowSyncPanel(false)} style={{ background: 'none', border: 'none', color: '#FF3B30', fontSize: '22px', cursor: 'pointer', fontWeight: 700 }}>✕</button>
                    </div>
                    {syncLoading ? (
                      <div style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>Caricamento...</div>
                    ) : timing71Sessions.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '20px', color: '#6b7280' }}>
                        <p style={{ marginBottom: '8px' }}>Nessuna sessione salvata.</p>
                        <p style={{ fontSize: '13px' }}>Installa/usa l'estensione privata Timing71, poi aggiorna.</p>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: 320, overflowY: 'auto' }}>
                        {timing71Sessions.map(sessione => (
                          <div key={sessione.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 10px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #d1fae5', cursor: 'pointer', transition: 'all 0.2s' }}>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: 700, color: '#111', fontSize: '15px' }}>{sessione.session_name}</div>
                              <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>{Array.isArray(sessione.data) ? sessione.data.length : 0} piloti · {new Date(sessione.created_at).toLocaleString('it-IT')}</div>
                            </div>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                              <button onClick={() => importaSoloPosizioni(sessione)} style={{ background: '#2563eb', color: 'white', border: 'none', padding: '6px 14px', borderRadius: '20px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>Importa posizioni</button>
                              <button onClick={() => cancellaSessioneTiming71(sessione.id)} style={{ background: '#dc2626', color: 'white', border: 'none', padding: '6px 10px', borderRadius: '20px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>✕</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {syncStatus && (
                      <div style={{ marginTop: 18, padding: '10px 14px', borderRadius: '8px', fontWeight: 600, fontSize: '14px', background: syncStatus === 'success' ? '#dcfce7' : '#fee2e2', color: syncStatus === 'success' ? '#166534' : '#991b1b', border: `1px solid ${syncStatus === 'success' ? '#86efac' : '#fca5a5'}` }}>
                        {syncMessage}
                      </div>
                    )}
                  </div>
                </div>
              )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {(() => {
            // Ordina piloti: prima quelli con posizione (ordine crescente), poi solo flag o vuoti, tutti ordinati per cognome
            const pilotiOrdinati = pilotiAttivi
              .filter(p => p.nome.toLowerCase().includes(searchTerm.toLowerCase()))
              .slice(); // copia
            pilotiOrdinati.sort((a, b) => {
              const posA = risultati[a.id] ? parseInt(risultati[a.id]) : null;
              const posB = risultati[b.id] ? parseInt(risultati[b.id]) : null;
              if (posA && posB) return posA - posB;
              if (posA) return -1;
              if (posB) return 1;
              // Se nessuno ha posizione, ordina per cognome (ultima parola del nome)
              const cognomeA = a.nome.split(' ').pop().toLowerCase();
              const cognomeB = b.nome.split(' ').pop().toLowerCase();
              return cognomeA.localeCompare(cognomeB);
            });
            return pilotiOrdinati.map((pilota) => {
              const isSelezionato = pilotaSelezionato === pilota.id;
              const flag = risultati[`${pilota.id}_flag`] || '';
              const posizione = risultati[pilota.id] || '';
              const altrePosizioni = Object.entries(risultati)
                .filter(([key, val]) => !key.endsWith('_flag') && key !== String(pilota.id) && val)
                .map(([key, val]) => val);
              return (
                <div 
                  key={pilota.id} 
                  onClick={() => setPilotaSelezionato(pilota.id)}
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '15px', 
                    padding: '12px', 
                    background: isSelezionato ? 'rgba(0, 0, 0, 0.15)' : '#f8f8f8',
                    borderRadius: '12px',
                    border: isSelezionato ? '1px solid #333' : '1px solid transparent',
                    transition: 'all 0.2s ease',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ flex: 1, fontWeight: isSelezionato ? '800' : '600', color: isSelezionato ? '#000' : '#333' }}>
                    {formatNomePilota(pilota)}
                  </div>
                  <input 
                    type="number" 
                    min="1" 
                    max="20" 
                    value={posizione}
                    disabled={!!flag}
                    onFocus={() => setPilotaSelezionato(pilota.id)}
                    onChange={(e) => {
                      const raw = e.target.value;
                      // Permetti sempre di svuotare
                      if (raw === '' || raw === null) {
                        setRisultati({ ...risultati, [pilota.id]: '' });
                        return;
                      }
                      // Permetti la cancellazione e la scrittura progressiva (es: da 1 a 10)
                      const prev = risultati[pilota.id] ? String(risultati[pilota.id]) : '';
                      if (raw.length < prev.length || raw.length > prev.length) {
                        setRisultati({ ...risultati, [pilota.id]: raw });
                        return;
                      }
                      // Blocca solo se il valore è un numero valido, completo e già usato da altri (stessa lunghezza)
                      const val = Number(raw);
                      if (!isNaN(val) && raw !== '' && altrePosizioni.map(p => Number(p)).filter(n => !isNaN(n)).includes(val)) return;
                      setRisultati({ ...risultati, [pilota.id]: raw });
                    }}
                    placeholder="Pos" 
                    style={{ 
                      width: '80px', 
                      padding: '10px', 
                      borderRadius: '8px', 
                      border: '1px solid #ddd', 
                      textAlign: 'center',
                      fontWeight: 'bold',
                      background: flag ? '#eee' : 'white',
                      color: flag ? '#aaa' : '#000'
                    }} 
                  />
                  <select
                    value={flag}
                    disabled={!!posizione}
                    onChange={e => setRisultati({ ...risultati, [`${pilota.id}_flag`]: e.target.value, [pilota.id]: '' })}
                    style={{ width: '90px', padding: '10px', borderRadius: '8px', border: '1px solid #ddd', fontWeight: 'bold', background: posizione ? '#eee' : 'white', color: posizione ? '#aaa' : '#000', marginLeft: 8 }}
                  >
                    <option value="">-</option>
                    <option value="DNS">DNS</option>
                    <option value="DNF">DNF</option>
                    <option value="DSQ">DSQ</option>
                  </select>
                </div>
              );
            });
          })()}
        </div>
        {/* MESSAGGIO POSIZIONI DUPLICATE */}
        {posizioniDuplicate.length > 0 && (
          <div style={{ color: '#e11d48', fontWeight: 600, marginTop: 10, marginBottom: 0 }}>
            ⚠️ Posizioni duplicate: {[...new Set(posizioniDuplicate)].join(', ')}
          </div>
        )}
      </div>

      {classifica.punti_pole_attivo && getTabellaQualifica(classifica) && (
        !garaAttuale || garaAttuale.tipo_gara !== 'f2sprint'
      ) && (
        <div style={{ marginBottom: '20px' }}>
          <h3 style={{ marginBottom: '10px', fontWeight: '600' }}>Qualifica (piloti a punti):</h3>
          {getTabellaQualifica(classifica).map((pt, i) => {
            const scelti = qualificaIds.filter((id, j) => id && j !== i).map(String);
            const bloccato = i > 0 && !qualificaIds[i - 1];
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <span style={{ minWidth: '110px', fontWeight: '600' }}>{i + 1}º <span style={{ color: '#007AFF' }}>({i === 0 && Number(classifica.punti_pole_valore) > 0 ? `${pt}+${Number(classifica.punti_pole_valore)}` : pt} pt)</span></span>
                <select
                  value={qualificaIds[i] || ''}
                  disabled={bloccato}
                  onChange={(e) => {
                    const nuovo = [...qualificaIds];
                    while (nuovo.length <= i) nuovo.push('');
                    nuovo[i] = e.target.value;
                    // se svuoto una posizione, svuoto anche le successive (niente buchi nell'ordine)
                    if (!e.target.value) for (let k = i + 1; k < nuovo.length; k++) nuovo[k] = '';
                    setQualificaIds(nuovo);
                    setPoleId(nuovo[0] || null);
                  }}
                  style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid #ddd', opacity: bloccato ? 0.5 : 1 }}
                >
                  <option value="">Nessuno</option>
                  {pilotiAttivi.filter(p => !scelti.includes(String(p.id))).map(p => <option key={p.id} value={p.id}>{formatNomePilota(p)}</option>)}
                </select>
              </div>
            );
          })}
          {qualificaIds[0] && Number(classifica.punti_pole_valore) > 0 && (
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', marginTop: '6px', padding: '10px', background: '#f5f5f7', borderRadius: '8px', fontSize: '14px' }}>
              <input type="checkbox" checked={!poleBonusNegato} onChange={(e) => setPoleBonusNegato(!e.target.checked)} style={{ width: '18px', height: '18px', marginTop: '2px' }} />
              <span>
                Assegna il punto bonus pole (+{Number(classifica.punti_pole_valore)}) al 1º.
                <span style={{ display: 'block', opacity: 0.7 }}>Togli la spunta se non ha completato un giro cronometrato in ogni duello (quarti, semifinale, finale), salvo concessione degli steward.</span>
              </span>
            </label>
          )}
        </div>
      )}

      {classifica.punti_pole_attivo && !getTabellaQualifica(classifica) && (
        !garaAttuale || garaAttuale.tipo_gara !== 'f2sprint'
      ) && (
        <div style={{ marginBottom: '20px' }}>
          <h3 style={{ marginBottom: '10px', fontWeight: '600' }}>Pole Position:</h3>
          <select value={poleId || ''} onChange={(e) => setPoleId(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ddd' }}>
            <option value="">Nessuno</option>
            {pilotiAttivi.map(p => <option key={p.id} value={p.id}>{formatNomePilota(p)}</option>)}
          </select>
        </div>
      )}

      {classifica.giro_veloce_attivo && (
        (classifica.formato === 'f2' ? (garaAttuale.tipo_gara === 'featureRace' || garaAttuale.tipo_gara === 'f2sprint') : true)
      ) && (
        <div style={{ marginBottom: '30px' }}>
          <h3 style={{ marginBottom: '10px', fontWeight: '600' }}>Giro Veloce:</h3>
          <select value={giroVeloceId || ''} onChange={(e) => setGiroVeloceId(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ddd' }}>
            <option value="">Nessuno</option>
            {pilotiAttivi.map(p => <option key={p.id} value={p.id}>{formatNomePilota(p)}</option>)}
          </select>
        </div>
      )}

      <button onClick={garaNoNDispudata} style={{ width: '100%', padding: '15px', background: '#FF3B30', color: 'white', border: 'none', borderRadius: '15px', fontSize: '18px', fontWeight: 'bold', cursor: 'pointer', marginBottom: '10px' }}>
        Gara non disputata
      </button>

      <button onClick={() => setShowGaraAccorciata(true)} style={{ width: '100%', padding: '15px', background: '#FF9500', color: 'white', border: 'none', borderRadius: '15px', fontSize: '18px', fontWeight: 'bold', cursor: 'pointer', marginBottom: '10px' }}>
        Gara Accorciata
      </button>

      {showGaraAccorciata && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'white', borderRadius: '20px', padding: '30px', maxWidth: '400px', width: '90%' }}>
            <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '20px' }}>Seleziona percentuale di distanza</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
              <button
                onClick={() => { setPercentualeAccorciata(25); setCustomMode(false); }}
                style={{
                  padding: '15px',
                  background: percentualeAccorciata === 25 && !customMode ? '#007AFF' : 'white',
                  color: percentualeAccorciata === 25 && !customMode ? 'white' : '#000',
                  border: '2px solid #007AFF',
                  borderRadius: '10px',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  fontSize: '16px'
                }}
              >
                25% (TOP 5: 6-4-3-2-1)
              </button>
              <button
                onClick={() => { setPercentualeAccorciata(50); setCustomMode(false); }}
                style={{
                  padding: '15px',
                  background: percentualeAccorciata === 50 && !customMode ? '#007AFF' : 'white',
                  color: percentualeAccorciata === 50 && !customMode ? 'white' : '#000',
                  border: '2px solid #007AFF',
                  borderRadius: '10px',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  fontSize: '16px'
                }}
              >
                50% (TOP 9: 13-10-8-6-5-4-3-2-1)
              </button>
              <button
                onClick={() => { setPercentualeAccorciata(75); setCustomMode(false); }}
                style={{
                  padding: '15px',
                  background: percentualeAccorciata === 75 && !customMode ? '#007AFF' : 'white',
                  color: percentualeAccorciata === 75 && !customMode ? 'white' : '#000',
                  border: '2px solid #007AFF',
                  borderRadius: '10px',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  fontSize: '16px'
                }}
              >
                75% (TOP 10: 19-14-12-10-8-6-4-3-2-1)
              </button>
              <button
                onClick={() => { setCustomMode(true); setPercentualeAccorciata('custom'); if (!customPunti.length) setCustomPunti(['']); }}
                style={{
                  padding: '15px',
                  background: customMode ? '#007AFF' : 'white',
                  color: customMode ? 'white' : '#000',
                  border: '2px solid #007AFF',
                  borderRadius: '10px',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  fontSize: '16px'
                }}
              >
                Custom
              </button>
              {customMode && (
                <div style={{ marginTop: '10px', background: '#f8f8f8', borderRadius: '10px', padding: '15px' }}>
                  <label style={{ fontWeight: 'bold', marginBottom: '8px', display: 'block' }}>Numero piloti a punti:</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={customPiloti}
                    onChange={e => {
                      const n = Math.max(1, Math.min(30, Number(e.target.value)));
                      setCustomPiloti(n);
                      setCustomPunti(arr => {
                        const newArr = arr.slice(0, n);
                        while (newArr.length < n) newArr.push('');
                        return newArr;
                      });
                    }}
                    style={{ width: '60px', marginBottom: '10px', padding: '6px', borderRadius: '6px', border: '1px solid #ccc' }}
                  />
                  <div style={{ marginTop: '10px' }}>
                    <label style={{ fontWeight: 'bold', marginBottom: '8px', display: 'block' }}>Punti per posizione:</label>
                    {Array.from({ length: customPiloti }).map((_, idx) => (
                      <input
                        key={idx}
                        type="number"
                        min={0}
                        value={customPunti[idx] || ''}
                        onChange={e => {
                          const val = e.target.value;
                          setCustomPunti(arr => {
                            const newArr = arr.slice();
                            newArr[idx] = val;
                            return newArr;
                          });
                        }}
                        placeholder={`Pos ${idx + 1}`}
                        style={{ width: '60px', marginRight: '6px', marginBottom: '6px', padding: '6px', borderRadius: '6px', border: '1px solid #ccc' }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={() => setShowGaraAccorciata(false)}
                style={{
                  flex: 1,
                  padding: '12px',
                  background: '#e0e0e0',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  fontSize: '16px'
                }}
              >
                Annulla
              </button>
              <button
                onClick={() => {
                  // Aggiorna solo la percentuale accorciata e i custom_punti nella gara corrente
                  const nuoveGare = [...gp.gare];
                  nuoveGare[garaCorrente] = {
                    ...nuoveGare[garaCorrente],
                    accorciata: true,
                    percentuale_accorciata: percentualeAccorciata,
                    custom_punti: percentualeAccorciata === 'custom' ? customPunti : undefined
                  };
                  setGp({ ...gp, gare: nuoveGare });
                  setShowGaraAccorciata(false);
                }}
                style={{
                  flex: 1,
                  padding: '12px',
                  background: '#FF9500',
                  color: 'white',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  fontSize: '16px'
                }}
                disabled={customMode && customPunti.slice(0, customPiloti).some(p => p === '' || isNaN(Number(p)))}
              >
                Conferma
              </button>
            </div>
          </div>
        </div>
      )}

      <button 
        onClick={salvaRisultatiGara} 
        disabled={posizioniDuplicate.length > 0}
        style={{ 
          width: '100%', 
          padding: '15px', 
          background: posizioniDuplicate.length > 0 ? '#ccc' : '#34C759',
          color: 'white', 
          border: 'none', 
          borderRadius: '15px', 
          fontSize: '18px', 
          fontWeight: 'bold', 
          cursor: posizioniDuplicate.length > 0 ? 'not-allowed' : 'pointer',
          opacity: posizioniDuplicate.length > 0 ? 0.7 : 1,
          marginBottom: '10px'
        }}
      >
        Salva gara
      </button>
    </div>
  )
}

// ===== IMPOSTAZIONI CLASSIFICA =====
function ImpostazioniClassifica({ classifica, onClose, onSave }) {
    // Stato per feedback visivo drag attivo per ogni pilota
    const [dragActive, setDragActive] = useState({});
    // Stato per salvataggio foto pilota
    const [salvandoFotoId, setSalvandoFotoId] = useState(null);
  // Stato per la modale modifica foto piloti
  const [showModificaFotoPiloti, setShowModificaFotoPiloti] = useState(false);
  const [fotoPilotaFiles, setFotoPilotaFiles] = useState({}); // { [pilotaId]: File|null }
  const fileInputRefs = React.useRef({});
  const handleFotoPilotaChange = (pilotaId, file) => {
    setFotoPilotaFiles(prev => ({ ...prev, [pilotaId]: file }));
  };
  const handleFotoPilotaClick = (pilotaId) => {
    if (fileInputRefs.current[pilotaId]) fileInputRefs.current[pilotaId].click();
  };
  const handleFotoPilotaDrop = (pilotaId, e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFotoPilotaChange(pilotaId, e.dataTransfer.files[0]);
    }
  };
  // ...existing code...
  // ...existing code...
  const [dati, setDati] = useState(classifica)
  const [showCambiaPilota, setShowCambiaPilota] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [modificatoreRaw, setModificatoreRaw] = useState((classifica.modificatore_libero_punti || []).join(', '))
  const [ricalcolando, setRicalcolando] = useState(false)

  // Rifà da zero il conto dei punti di TUTTI i piloti/costruttori/motoristi, leggendo le
  // posizioni già salvate in ogni gara — utile dopo aver cambiato una regola di punteggio
  // (es. formato_sprint), perché i punti non si ricalcolano da soli finché non si riapre e
  // risalva ogni singolo GP: questo lo fa per TUTTI i GP in un colpo solo.
  const ricalcolaTuttiIPunti = async () => {
    if (!confirm('Ricalcolare tutti i punti della classifica dalle posizioni già salvate? Utile dopo aver cambiato una regola di punteggio.')) return
    setRicalcolando(true)
    try {
      const classificaAggiornata = { ...classifica, ...dati }
      const nuoviPiloti = (classificaAggiornata.piloti || []).map(p => ({ ...p, punti: 0 }))
      const nuoviCostruttori = (classificaAggiornata.costruttori || []).map(c => ({ ...c, punti: 0 }))
      const nuoviMotoristi = classificaAggiornata.motoristi_attivo && classificaAggiornata.motoristi
        ? classificaAggiornata.motoristi.map(m => ({ ...m, punti: 0 }))
        : []

      ;(classificaAggiornata.gp || []).forEach(gpItem => {
        (gpItem.gare || []).forEach(gara => {
          Object.entries(gara.risultati || {}).forEach(([pilotaId, info]) => {
            const pilota = nuoviPiloti.find(p => String(p.id) === String(pilotaId))
            if (!pilota) return
            const flagNorm = (info.flag || '').trim().toUpperCase()
            let punti = 0
            if (flagNorm !== 'DNS' && flagNorm !== 'DSQ' && flagNorm !== 'DNF') {
              const pos = info.posizione
              if (typeof pos !== 'undefined') {
                punti += pronosticoCampionato.calcolaPuntiPosizione(pos, gara.tipo_gara, classificaAggiornata, gara)
              }
            }
            if (flagNorm !== 'DNS') {
              punti += calcolaPuntiQualifica(gara, pilotaId, classificaAggiornata)
            }
            if (classificaAggiornata.giro_veloce_attivo && String(gara.giro_veloce_id) === String(pilotaId) && flagNorm !== 'DNS') {
              punti += classificaAggiornata.giro_veloce_valore || 1
            }
            pilota.punti = (pilota.punti || 0) + punti
                      const teamAlMomento = info.team || pilota.team;
          const costruttore = nuoviCostruttori.find(c => c.nome === teamAlMomento);
            if (costruttore) {
              costruttore.punti = (costruttore.punti || 0) + punti
              if (classificaAggiornata.motoristi_attivo) {
                const motorista = nuoviMotoristi.find(m => m.nome === costruttore.motore)
                if (motorista) motorista.punti = (motorista.punti || 0) + punti
              }
            }
          })
        })
      })

      nuoviPiloti.sort((a, b) => (b.punti || 0) - (a.punti || 0)).forEach((p, i) => {
        p.distacco = i === 0 ? 0 : (nuoviPiloti[0].punti || 0) - (p.punti || 0)
      })
      nuoviCostruttori.sort((a, b) => (b.punti || 0) - (a.punti || 0)).forEach((c, i) => {
        c.distacco = i === 0 ? 0 : (nuoviCostruttori[0].punti || 0) - (c.punti || 0)
      })
      nuoviMotoristi.sort((a, b) => (b.punti || 0) - (a.punti || 0)).forEach((m, i) => {
        m.distacco = i === 0 ? 0 : (nuoviMotoristi[0].punti || 0) - (m.punti || 0)
      })

      const table = dati.isCustom ? 'classifiche_custom' : 'classifiche'
      const { error } = await supabase.from(table).update({ piloti: nuoviPiloti, costruttori: nuoviCostruttori, motoristi: nuoviMotoristi }).eq('id', classifica.id)
      if (error) {
        alert('❌ Errore durante il ricalcolo: ' + (error.message || JSON.stringify(error)))
      } else {
        alert('✅ Punti ricalcolati per tutta la classifica!')
        onSave({ ...classificaAggiornata, piloti: nuoviPiloti, costruttori: nuoviCostruttori, motoristi: nuoviMotoristi })
      }
    } catch (err) {
      alert('❌ Errore durante il ricalcolo: ' + err.message)
    }
    setRicalcolando(false)
  }

  const salva = async () => {
    setSalvando(true)
    try {
      const updateObj = {
        usa_sync_automatica: !!dati.usa_sync_automatica,
        url_sync: dati.url_sync || null,
        punti_pole_attivo: !!dati.punti_pole_attivo,
        punti_pole_valore: Number(dati.punti_pole_valore) || 0,
        punti_qualifica: getTabellaQualifica(dati),
        giro_veloce_attivo: !!dati.giro_veloce_attivo,
        giro_veloce_valore: Number(dati.giro_veloce_valore) || 0,
        usa_sistema_fia: !!dati.usa_sistema_fia,
        usa_sprint: !!dati.usa_sprint,
        usa_modificatore_libero: !!dati.usa_modificatore_libero,
        tipo_spareggio: dati.tipo_spareggio || 'nessuno',
        formato_sprint: dati.formato_sprint || null, // mancava: per questo F3 non si salvava
        modificatore_libero_numero: Number(dati.modificatore_libero_numero) || 0,
        modificatore_libero_punti: Array.isArray(dati.modificatore_libero_punti) ? dati.modificatore_libero_punti : []
      }

      // Scegli la tabella giusta
      const table = dati.isCustom ? 'classifiche_custom' : 'classifiche';
      const { error } = await supabase.from(table).update(updateObj).eq('id', classifica.id)
      if (error) {
        console.error('Errore salvataggio impostazioni:', error)
        // Se l'errore è dovuto a colonne mancanti, riproviamo senza i campi del modificatore
        const msg = String(error.message || error.details || JSON.stringify(error))
        if (/modificatore_libero_punti|modificatore_libero_numero/.test(msg) || /column .* does not exist/.test(msg)) {
          const fallback = { ...updateObj }
          delete fallback.modificatore_libero_punti
          delete fallback.modificatore_libero_numero
          const { error: err2 } = await supabase.from(table).update(fallback).eq('id', classifica.id)
          if (!err2) {
            setSaveSuccess(true)
            setSalvando(false)
            setTimeout(() => {
              onSave({ ...classifica, ...fallback })
              onClose()
            }, 1000)
            alert('⚠️ Alcuni campi (modificatore) non sono supportati dal DB: salvati gli altri valori. Esegui la migrazione SQL per aggiungerli.')
            return
          }
        }
        alert('❌ Errore durante il salvataggio delle impostazioni: ' + msg)
        setSalvando(false)
        return
      }
      // Mostra conferma visiva, poi chiudi/aggiorna
      setSaveSuccess(true)
      setSalvando(false)
      setTimeout(() => {
        onSave({ ...classifica, ...updateObj })
        onClose()
      }, 1000)
    } catch (err) {
      console.error('Errore salvataggio impostazioni:', err)
      alert('❌ Errore durante il salvataggio delle impostazioni')
      setSalvando(false)
    }
  }

  const cancellaDati = async () => {
  if (!confirm(
    '⚠️ ATTENZIONE!\n\nQuesta azione cancellerà TUTTO:\n' +
    '- Tutti i GP inseriti\n' +
    '- Tutti i piloti e costruttori\n' +
    '- Tutti i punti e distacchi\n\n' +
    'La classifica sarà completamente vuota. Continuare?'
  )) return;

  // Reset completo
  const reset = {
    gp: [],
    piloti: [],
    costruttori: []
  };

  const { error } = await supabase
    .from('classifiche')
    .update(reset)
    .eq('id', classifica.id);

  if (!error) {
    alert('✅ Classifica completamente resettata');
    
    // Aggiorna stato locale
    onSave(reset);

    // Torna alla home delle classifiche
    navigate('/home-classifiche'); // sostituisci con la tua route reale
  } else {
    alert('❌ Errore durante il reset della classifica');
  }
};


  if (showCambiaPilota) {
    return <CambiaPilotaView 
      classifica={dati} 
      onClose={() => setShowCambiaPilota(false)} 
      onSave={(nuovaClassifica) => { 
        setDati(nuovaClassifica)
        setShowCambiaPilota(false)
      }} 
    />
  }

  return (
    <div style={{ padding: '40px', maxWidth: '800px', margin: '0 auto', background: 'white', borderRadius: '20px', maxHeight: '90vh', overflow: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px', position: 'relative' }}>
        <div style={{ width: '100px' }}></div>
        <h1 style={{ fontSize: '28px', margin: 0 }}>Impostazioni: {classifica.nome}</h1>
        <div style={{ width: '100px' }}></div>
        <button onClick={onClose} aria-label="Chiudi" style={{ position: 'absolute', top: '-10px', right: '0', background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
      </div>

      <div style={{ marginBottom: '30px', padding: '20px', background: '#f0f8ff', borderRadius: '10px' }}>
        <h3 style={{ marginBottom: '15px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '24px' }}>🔄</span> Sincronizzazione Automatica
        </h3>
        <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
          <input type="checkbox" checked={dati.usa_sync_automatica || false} onChange={(e) => setDati({ ...dati, usa_sync_automatica: e.target.checked })} style={{ width: '20px', height: '20px' }} />
          <span>Attiva sincronizzazione da URL</span>
        </label>
        {dati.usa_sync_automatica && (
          <input type="text" value={dati.url_sync || ''} onChange={(e) => setDati({ ...dati, url_sync: e.target.value })} placeholder="URL sincronizzazione" style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ddd' }} />
        )}
      </div>

      <div style={{ marginBottom: '30px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
          <input type="checkbox" checked={dati.punti_pole_attivo || false} onChange={(e) => setDati({ ...dati, punti_pole_attivo: e.target.checked })} style={{ width: '20px', height: '20px' }} />
          <span style={{ fontWeight: '600' }}>Punti Pole Position / Qualifica</span>
        </label>
        {dati.punti_pole_attivo && (() => {
          const tab = getTabellaQualifica(dati)
          const setTab = (arr) => setDati({ ...dati, punti_qualifica: arr })
          return (
            <div style={{ marginLeft: '30px' }}>
              <div style={{ display: 'grid', gap: '8px', marginBottom: '14px' }}>
                <button onClick={() => setDati({ ...dati, punti_qualifica: null, punti_pole_valore: tab ? 3 : dati.punti_pole_valore })} style={{ padding: '10px', background: !tab ? '#007AFF' : 'white', color: !tab ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
                  🏁 Solo pole (un valore fisso al 1º)
                </button>
                <button onClick={() => { if (!tab) setDati({ ...dati, punti_qualifica: PUNTI_QUALIFICA_FE, punti_pole_valore: PUNTI_POLE_BONUS_FE }) }} style={{ padding: '10px', background: tab ? '#007AFF' : 'white', color: tab ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
                  ⚡️ Qualifica a punti (più piloti, es. Formula E)
                </button>
              </div>
              {!tab ? (
                <div>
                  <label>Punti per Pole: </label>
                  <input type="number" min="1" max="10" value={dati.punti_pole_valore || 3} onChange={(e) => setDati({ ...dati, punti_pole_valore: parseInt(e.target.value) })} style={{ width: '60px', padding: '8px', borderRadius: '8px', border: '2px solid #007AFF', textAlign: 'center' }} />
                </div>
              ) : (
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                    {tab.map((pt, i) => (
                      <div key={i} style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>{i + 1}º</div>
                        <input type="number" min="0" max="25" value={pt} onChange={(e) => { const n = [...tab]; n[i] = Math.max(0, parseInt(e.target.value) || 0); setTab(n) }} style={{ width: '52px', padding: '8px', borderRadius: '8px', border: '2px solid #007AFF', textAlign: 'center' }} />
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    <button onClick={() => setTab([...tab, 1])} disabled={tab.length >= 20} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #ddd', background: 'white', cursor: 'pointer' }}>+ Posizione</button>
                    <button onClick={() => tab.length > 1 && setTab(tab.slice(0, -1))} disabled={tab.length <= 1} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #ddd', background: 'white', cursor: 'pointer' }}>− Posizione</button>
                    <button onClick={() => setDati({ ...dati, punti_qualifica: PUNTI_QUALIFICA_FE, punti_pole_valore: PUNTI_POLE_BONUS_FE })} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #007AFF', background: 'white', color: '#007AFF', cursor: 'pointer' }}>Formula E 2026 (4-3-2-2-1-1-1-1 + 1 pole)</button>
                  </div>
                  <div style={{ marginTop: '12px' }}>
                    <label>Punto bonus pole (al 1º): </label>
                    <input type="number" min="0" max="10" value={dati.punti_pole_valore ?? 0} onChange={(e) => setDati({ ...dati, punti_pole_valore: Math.max(0, parseInt(e.target.value) || 0) })} style={{ width: '60px', padding: '8px', borderRadius: '8px', border: '2px solid #007AFF', textAlign: 'center' }} />
                  </div>
                  <div style={{ fontSize: '13px', opacity: 0.7, marginTop: '10px' }}>
                    Il bonus si può togliere gara per gara (nessun giro cronometrato in ogni duello, salvo steward). Dopo aver cambiato i valori usa «Ricalcola tutti i punti» per aggiornare le gare già salvate.
                  </div>
                </div>
              )}
            </div>
          )
        })()}
      </div>

      <div style={{ marginBottom: '30px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
          <input type="checkbox" checked={dati.giro_veloce_attivo || false} onChange={(e) => setDati({ ...dati, giro_veloce_attivo: e.target.checked })} style={{ width: '20px', height: '20px' }} />
          <span style={{ fontWeight: '600' }}>Punti Giro Veloce</span>
        </label>
        {dati.giro_veloce_attivo && (
          <div style={{ marginLeft: '30px' }}>
            <label>Punti Giro Veloce: </label>
            <input type="number" min="1" max="10" value={dati.giro_veloce_valore || 1} onChange={(e) => setDati({ ...dati, giro_veloce_valore: parseInt(e.target.value) })} style={{ width: '60px', padding: '8px', borderRadius: '8px', border: '2px solid #007AFF', textAlign: 'center' }} />
          </div>
        )}
      </div>

      <div style={{ marginBottom: '30px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
          <input type="checkbox" checked={dati.usa_sistema_fia || false} onChange={(e) => setDati({ ...dati, usa_sistema_fia: e.target.checked, usa_modificatore_libero: e.target.checked ? false : dati.usa_modificatore_libero })} style={{ width: '20px', height: '20px' }} />
          <span>Usa sistema FIA</span>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
          <input type="checkbox" checked={dati.usa_sprint || false} onChange={(e) => setDati({ ...dati, usa_sprint: e.target.checked })} style={{ width: '20px', height: '20px' }} />
          <span>Usa sistema Sprint</span>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <input type="checkbox" checked={dati.usa_modificatore_libero || false} onChange={(e) => setDati({ ...dati, usa_modificatore_libero: e.target.checked, usa_sistema_fia: e.target.checked ? false : dati.usa_sistema_fia })} style={{ width: '20px', height: '20px' }} />
          <span>Modificatore libero</span>
        </label>
          {dati.usa_modificatore_libero && (
            <div style={{ marginLeft: '30px', marginTop: '12px' }}>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Numero posizioni a punti</label>
              <input type="number" min="1" max="50" value={dati.modificatore_libero_numero || 10} onChange={(e) => setDati({ ...dati, modificatore_libero_numero: Number(e.target.value) || 0 })} style={{ width: '120px', padding: '8px', borderRadius: '8px', border: '1px solid #ddd', textAlign: 'center' }} />

              <label style={{ display: 'block', marginTop: '12px', marginBottom: '8px', fontWeight: '600' }}>Punti per posizione (separatori: , ; spazio o -/–/—)</label>
            <textarea value={modificatoreRaw} onChange={(e) => {
              const text = e.target.value
              setModificatoreRaw(text)
              // accetta separatori: comma, semicolon, space, hyphen, en-dash, em-dash
              const parts = text.split(/[,;\s\-\u2013\u2014]+/).filter(p => p.trim().length > 0)
              const raw = parts.map(s => parseInt(s.trim())).filter(n => !Number.isNaN(n))
              setDati({ ...dati, modificatore_libero_punti: raw })
            }} rows={3} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '14px' }} />
            </div>
          )}
      </div>
{classifica.nome !== 'Formula 1' && classifica.nome !== 'Formula E' && (
  <div style={{ marginBottom: '30px' }}>
    <label style={{ display: 'block', marginBottom: '12px', fontWeight: '600' }}>Regola di spareggio a parità di punti</label>
    <div style={{ display: 'grid', gap: '10px' }}>
      {[
        { val: 'nessuno', label: 'Nessuna regola specifica' },
        { val: 'f1', label: '🏎️ Stile Formula 1' },
        { val: 'fe', label: '⚡️ Stile Formula E' },
        { val: 'f2f3', label: '🏁 Stile F2 / F3' },
      ].map(opt => (
        <button key={opt.val} onClick={() => setDati({ ...dati, tipo_spareggio: opt.val })} style={{ padding: '12px', background: (dati.tipo_spareggio || 'nessuno') === opt.val ? '#007AFF' : 'white', color: (dati.tipo_spareggio || 'nessuno') === opt.val ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
          {opt.label}
        </button>
      ))}
    </div>
  </div>
)}
<div style={{ marginBottom: '30px' }}>
  <button
    onClick={ricalcolaTuttiIPunti}
    disabled={ricalcolando}
    style={{ width: '100%', padding: '14px', background: '#FF9500', color: '#fff', border: 'none', borderRadius: '10px', fontWeight: 'bold', cursor: ricalcolando ? 'default' : 'pointer', opacity: ricalcolando ? 0.6 : 1 }}
  >
    {ricalcolando ? '⏳ Ricalcolo in corso...' : '🔄 Ricalcola tutti i punti (dopo un cambio di regola o di team dei piloti)'}
  </button>
</div>
{classifica.nome !== 'Formula 1' && classifica.nome !== 'Formula E' && (dati.tipo_spareggio || 'nessuno') === 'f2f3' && (
  <div style={{ marginBottom: '30px' }}>
    <label style={{ display: 'block', marginBottom: '12px', fontWeight: '600' }}>Formato punti Sprint Race</label>
    <div style={{ display: 'grid', gap: '10px' }}>
      {[
        { val: 'f2', label: 'Formula 2', sotto: "Sprint: 10-8-6-5-4-3-2-1 (fino all'8° posto)" },
        { val: 'f3', label: 'Formula 3', sotto: "Sprint: 10-9-8-7-6-5-4-3-2-1 (fino al 10° posto)" },
      ].map(opt => (
        <button key={opt.val} onClick={() => setDati({ ...dati, formato_sprint: opt.val })} style={{ padding: '12px', background: (dati.formato_sprint || 'f2') === opt.val ? '#007AFF' : 'white', color: (dati.formato_sprint || 'f2') === opt.val ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
          <div style={{ fontWeight: 'bold' }}>{opt.label}</div>
          <div style={{ fontSize: '13px', opacity: 0.8 }}>{opt.sotto}</div>
        </button>
      ))}
    </div>
  </div>
)}
      <div style={{ marginBottom: '30px' }}>
        <button onClick={() => setShowCambiaPilota(true)} style={{ width: '100%', padding: '15px', background: 'linear-gradient(135deg, #FF9500 0%, #FF6B00 100%)', color: 'white', border: 'none', borderRadius: '15px', fontSize: '18px', fontWeight: 'bold', cursor: 'pointer', marginBottom: '15px' }}>
          Cambia Pilota
        </button>
        <button onClick={() => setShowModificaFotoPiloti(true)} style={{ width: '100%', padding: '15px', background: 'linear-gradient(135deg, #34C759 0%, #28A745 100%)', color: 'white', border: 'none', borderRadius: '15px', fontSize: '18px', fontWeight: 'bold', cursor: 'pointer', marginBottom: '15px' }}>
          Modifica foto piloti
        </button>
        <button onClick={cancellaDati} style={{ width: '100%', padding: '15px', background: 'linear-gradient(135deg, #FF3B30 0%, #D70015 100%)', color: 'white', border: 'none', borderRadius: '15px', fontSize: '18px', fontWeight: 'bold', cursor: 'pointer' }}>
          Cancella Dati
        </button>
        {/* Modale Modifica Foto Piloti */}
        {showModificaFotoPiloti && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.25)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ background: 'white', borderRadius: '20px', padding: '30px', minWidth: '350px', maxWidth: '95vw', maxHeight: '90vh', overflowY: 'auto', position: 'relative' }}>
              <button onClick={() => setShowModificaFotoPiloti(false)} aria-label="Chiudi" style={{ position: 'absolute', top: '15px', right: '15px', background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
              <h2 style={{ fontSize: '24px', marginBottom: '25px' }}>Modifica foto piloti</h2>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {dati.piloti.map(p => (
                  <li key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '18px', marginBottom: '18px' }}>
                    {p.foto ? <img src={p.foto} alt="Foto" style={{ width: 38, height: 38, borderRadius: 8, objectFit: 'cover', border: '1px solid #ccc' }} /> : <span style={{ width: 38, height: 38, display: 'inline-block', background: '#eee', borderRadius: 8, border: '1px solid #ccc', textAlign: 'center', lineHeight: '38px', color: '#bbb' }}>?</span>}
                    <span style={{ fontWeight: 500 }}>{p.nome}</span>
                    <div
                      style={{
                        width: 90,
                        height: 38,
                        border: dragActive[p.id] ? '2.5px solid #34C759' : '2px dashed #007AFF',
                        borderRadius: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: fotoPilotaFiles && fotoPilotaFiles[p.id] ? 'none' : dragActive[p.id] ? '#e6ffe6' : '#f8f9fa',
                        cursor: 'pointer',
                        position: 'relative',
                        marginLeft: 'auto',
                        marginRight: 10,
                        transition: 'border-color 0.2s, background 0.2s',
                        overflow: 'hidden',
                        userSelect: 'none',
                      }}
                      onClick={() => handleFotoPilotaClick(p.id)}
                      onDragOver={e => { e.preventDefault(); e.stopPropagation(); }}
                      onDragEnter={e => { e.preventDefault(); e.stopPropagation(); setDragActive(prev => ({ ...prev, [p.id]: true })); }}
                      onDragLeave={e => { e.preventDefault(); e.stopPropagation(); setDragActive(prev => ({ ...prev, [p.id]: false })); }}
                      onDrop={e => { setDragActive(prev => ({ ...prev, [p.id]: false })); handleFotoPilotaDrop(p.id, e); }}
                      draggable={false}
                      title="Clicca o trascina qui la foto"
                    >
                      <input
                        type="file"
                        accept="image/*"
                        ref={el => fileInputRefs.current[p.id] = el}
                        style={{ display: 'none' }}
                        onChange={e => {
                          if (e.target.files && e.target.files[0]) handleFotoPilotaChange(p.id, e.target.files[0]);
                        }}
                      />
                      {fotoPilotaFiles && fotoPilotaFiles[p.id] ? (
                        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
                          <img src={URL.createObjectURL(fotoPilotaFiles[p.id])} alt="Anteprima" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px', display: 'block' }} />
                          <button
                            type="button"
                            onClick={e => { e.stopPropagation(); setFotoPilotaFiles(prev => ({ ...prev, [p.id]: undefined })); }}
                            style={{
                              position: 'absolute',
                              top: 2,
                              right: 2,
                              width: 20,
                              height: 20,
                              background: 'rgba(255,255,255,0.85)',
                              border: 'none',
                              borderRadius: '50%',
                              color: '#FF3B30',
                              fontWeight: 'bold',
                              fontSize: 15,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              boxShadow: '0 1px 4px rgba(0,0,0,0.10)'
                            }}
                            title="Rimuovi foto"
                          >
                            ×
                          </button>
                        </div>
                      ) : (
                        <span style={{ color: '#007AFF', fontWeight: 600, fontSize: '14px', textAlign: 'center', width: '100%' }}>
                          DAD/Clicca foto
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={salvandoFotoId === p.id}
                      style={{
                        padding: '7px 14px',
                        background: salvandoFotoId === p.id ? '#98c0ff' : '#34C759',
                        color: 'white',
                        border: 'none',
                        borderRadius: '8px',
                        fontWeight: 600,
                        fontSize: '14px',
                        cursor: salvandoFotoId === p.id ? 'not-allowed' : 'pointer',
                        marginLeft: 8
                      }}
                      onClick={async () => {
                        if (!fotoPilotaFiles || !fotoPilotaFiles[p.id]) {
                          alert('Seleziona una foto per questo pilota');
                          return;
                        }
                        const file = fotoPilotaFiles[p.id];
                        if (!(file instanceof File) || !file.type.startsWith('image/')) {
                          alert('Il file selezionato non è un file immagine valido.');
                          return;
                        }
                        // Accetta solo jpg, jpeg, png, webp
                        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
                        if (!allowedTypes.includes(file.type)) {
                          alert('Formato non supportato. Usa solo JPG, PNG o WEBP.');
                          return;
                        }
                        const ext = file.name.split('.').pop().toLowerCase();
                        if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
                          alert('Estensione file non supportata. Usa solo JPG, PNG o WEBP.');
                          return;
                        }
                        setSalvandoFotoId(p.id);
                        try {
                          // Path: solo caratteri validi, nessuno slash iniziale
                          const safeId = String(p.id).replace(/[^a-zA-Z0-9_-]/g, '_');
                          const fileName = `piloti/${safeId}_${Date.now()}.${ext}`;
                          console.log('[UPLOAD FOTO PILOTA] file:', file);
                          console.log('[UPLOAD FOTO PILOTA] fileName:', fileName);
                          const { data, error, status, statusText } = await supabase.storage.from('loghi-piloti').upload(fileName, file, { upsert: true });
                          console.log('[UPLOAD FOTO PILOTA] response:', { data, error, status, statusText });
                          if (error) {
                            alert('Errore upload: ' + (error.message || error.description || error) + '\nStatus: ' + status + ' ' + (statusText || ''));
                            setSalvandoFotoId(null);
                            return;
                          }
                          const { data: urlData } = supabase.storage.from('loghi-piloti').getPublicUrl(fileName);
                          const publicUrl = urlData.publicUrl;
                          // Aggiorna il campo foto del pilota nella classifica
                          const nuoviPiloti = dati.piloti.map(pil => pil.id === p.id ? { ...pil, foto: publicUrl } : pil);
                          setDati({ ...dati, piloti: nuoviPiloti });
                          setFotoPilotaFiles(prev => ({ ...prev, [p.id]: undefined }));
                          // Salva su Supabase
                          const updateObj = { piloti: nuoviPiloti };
                          if (dati.isCustom) {
                            await supabase.from('classifiche_custom').update(updateObj).eq('id', dati.id);
                          } else {
                            await supabase.from('classifiche').update(updateObj).eq('id', dati.id);
                          }
                          // Ricarica la classifica aggiornata dal DB per riflettere subito la foto ovunque
                          if (typeof window.caricaClassifica === 'function') {
                            window.caricaClassifica();
                          }
                          // Aggiorna anche lo stato locale delle impostazioni leggendo la classifica aggiornata
                          let nuovaClassificaAggiornata = null;
                          if (dati.isCustom) {
                            const { data } = await supabase.from('classifiche_custom').select('*').eq('id', dati.id);
                            if (data && data.length > 0) nuovaClassificaAggiornata = data[0];
                          } else {
                            const { data } = await supabase.from('classifiche').select('*').eq('id', dati.id);
                            if (data && data.length > 0) nuovaClassificaAggiornata = data[0];
                          }
                          if (nuovaClassificaAggiornata) {
                            setDati(nuovaClassificaAggiornata);
                          }
                          alert('Foto aggiornata!');
                        } catch (err) {
                          alert('Errore durante il salvataggio: ' + (err.message || err));
                        }
                        setSalvandoFotoId(null);
                      }}
                    >
                      {salvandoFotoId === p.id ? 'Salvando...' : 'Salva foto'}
                    </button>
                    {/* Qui andrà il bottone di salvataggio per ogni pilota, da implementare nella logica upload */}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      <button onClick={salva} disabled={salvando} style={{ width: '100%', padding: '15px', background: salvando ? '#98c0ff' : '#007AFF', color: 'white', border: 'none', borderRadius: '15px', fontSize: '18px', fontWeight: 'bold', cursor: salvando ? 'not-allowed' : 'pointer' }}>
        {salvando ? 'Salvando...' : 'Salva Impostazioni'}
      </button>
    </div>
  )
}

function PilotaCard({ pilota, classifica, etichetta, colore }) {
  if (!pilota) return null
  const teamColore = (classifica.costruttori || []).find(c => c.nome === pilota.team)?.colore || pilota.colore || '#888'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px', background: 'white', borderRadius: '12px', border: `2px solid ${colore || teamColore}`, minWidth: '200px' }}>
      <div style={{ width: '10px', height: '40px', borderRadius: '5px', background: teamColore, flexShrink: 0 }} />
      <div>
        {etichetta && <div style={{ fontSize: '11px', fontWeight: '700', color: '#888', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{etichetta}</div>}
        <div style={{ fontWeight: 'bold', fontSize: '15px' }}>{pilota.nome}</div>
        <div style={{ fontSize: '13px', color: '#666' }}>{pilota.team} · {pilota.punti || 0} pt</div>
      </div>
    </div>
  )
}

function CambiaPilotaView({ classifica, onClose, onSave }) {
  const [azione, setAzione] = useState(null) // null | 'scambio' | 'sostituzione'
  const [salvando, setSalvando] = useState(false)

  // --- SCAMBIO: due piloti già attivi si scambiano squadra ---
  const [scambioA, setScambioA] = useState('')
  const [scambioB, setScambioB] = useState('')

  // --- SOSTITUZIONE (anche a catena): elenco di passaggi ---
  const [catena, setCatena] = useState([{ uscenteId: '', entranteId: '', entranteNuovoNome: '', usaNuovoPilota: false }])

  const trovaPilota = (id) => classifica.piloti.find(p => String(p.id) === String(id))

  const aggiungiPassaggioSuccessivo = (squadraLasciataLibera) => {
    setCatena(prev => ([...prev, { squadraDaCoprire: squadraLasciataLibera, uscenteId: '', entranteId: '', entranteNuovoNome: '', usaNuovoPilota: false }]))
  }

  const aggiornaPassaggio = (index, campi) => {
    setCatena(prev => prev.map((p, i) => i === index ? { ...p, ...campi } : p))
  }

  const rimuoviPassaggiDaIndice = (index) => {
    setCatena(prev => prev.slice(0, index + 1))
  }

  const confermaScambio = async () => {
    if (!scambioA || !scambioB || scambioA === scambioB) {
      alert('Seleziona due piloti diversi')
      return
    }
    setSalvando(true)
    const nuoviPiloti = [...classifica.piloti]
    const idxA = nuoviPiloti.findIndex(p => String(p.id) === String(scambioA))
    const idxB = nuoviPiloti.findIndex(p => String(p.id) === String(scambioB))
    if (idxA === -1 || idxB === -1) { setSalvando(false); return }

    const tempTeam = nuoviPiloti[idxA].team
    const tempColore = nuoviPiloti[idxA].colore
    nuoviPiloti[idxA].team = nuoviPiloti[idxB].team
    nuoviPiloti[idxA].colore = nuoviPiloti[idxB].colore
    nuoviPiloti[idxB].team = tempTeam
    nuoviPiloti[idxB].colore = tempColore

    await salvaESalva(nuoviPiloti)
  }

  const confermaSostituzione = async () => {
    for (const passo of catena) {
      const haEntranteValido = passo.usaNuovoPilota ? !!passo.entranteNuovoNome.trim() : !!passo.entranteId
      if (!haEntranteValido) {
        alert('Completa tutti i passaggi prima di confermare')
        return
      }
    }
    if (!catena[0].uscenteId) {
      alert('Seleziona chi esce nel primo passaggio')
      return
    }

    setSalvando(true)
    let nuoviPiloti = [...classifica.piloti]

    catena.forEach((passo, i) => {
      let squadraTarget, coloreTarget

      if (i === 0) {
        const idxUscente = nuoviPiloti.findIndex(p => String(p.id) === String(passo.uscenteId))
        if (idxUscente === -1) return
        squadraTarget = nuoviPiloti[idxUscente].team
        coloreTarget = nuoviPiloti[idxUscente].colore
        nuoviPiloti[idxUscente].attivo = false
      } else {
        squadraTarget = passo.squadraDaCoprire
        coloreTarget = (classifica.costruttori || []).find(c => c.nome === squadraTarget)?.colore || '#888'
      }

      if (passo.usaNuovoPilota) {
        nuoviPiloti.push({
          id: Date.now().toString() + '_' + i,
          nome: passo.entranteNuovoNome.trim(),
          team: squadraTarget,
          colore: coloreTarget,
          punti: 0,
          distacco: 0,
          attivo: true
        })
      } else {
        const idxEntrante = nuoviPiloti.findIndex(p => String(p.id) === String(passo.entranteId))
        if (idxEntrante === -1) return
        nuoviPiloti[idxEntrante].team = squadraTarget
        nuoviPiloti[idxEntrante].colore = coloreTarget
        nuoviPiloti[idxEntrante].attivo = true
      }
    })

    await salvaESalva(nuoviPiloti)
  }

  const salvaESalva = async (nuoviPiloti) => {
    const targetTable = classifica.isCustom ? 'classifiche_custom' : 'classifiche'
    const { error } = await supabase.from(targetTable).update({ piloti: nuoviPiloti }).eq('id', classifica.id)
    setSalvando(false)
    if (error) {
      console.error('Errore salvataggio:', error)
      alert('❌ Errore durante il salvataggio')
      return
    }
    onSave({ ...classifica, piloti: nuoviPiloti })
    alert('✅ Cambio effettuato con successo!')
    onClose()
  }

  const bottoneAzione = (val, emoji, titolo, sotto) => (
    <button
      onClick={() => setAzione(val)}
      style={{
        padding: '18px', textAlign: 'left', borderRadius: '14px', cursor: 'pointer',
        background: azione === val ? '#007AFF' : 'white', color: azione === val ? 'white' : '#000',
        border: '2px solid #007AFF', width: '100%'
      }}
    >
      <div style={{ fontWeight: 'bold', fontSize: '16px' }}>{emoji} {titolo}</div>
      <div style={{ fontSize: '13px', opacity: 0.85, marginTop: '4px' }}>{sotto}</div>
    </button>
  )

  return (
    <div style={{ padding: '40px', maxWidth: '640px', margin: '0 auto', background: '#f5f5f7', borderRadius: '20px', maxHeight: '90vh', overflowY: 'auto', position: 'relative' }}>
      <button onClick={onClose} aria-label="Chiudi" style={{ position: 'absolute', top: '15px', right: '15px', background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
      <h1 style={{ fontSize: '28px', marginBottom: '25px' }}>Cambia Pilota</h1>

      <div style={{ display: 'grid', gap: '10px', marginBottom: '30px' }}>
        {bottoneAzione('scambio', '🔄', 'Scambio', 'Due piloti già attivi si scambiano squadra. Entrambi restano attivi.')}
        {bottoneAzione('sostituzione', '➡️', 'Sostituzione', 'Un pilota esce (inattivo, punti congelati), un altro prende il suo posto mantenendo i propri punti. Gestisce anche le catene (es. infortunio con effetto domino).')}
      </div>

      {azione === 'scambio' && (
        <div style={{ background: 'white', borderRadius: '16px', padding: '20px' }}>
          <div style={{ display: 'grid', gap: '16px', marginBottom: '20px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Primo pilota</label>
              <select value={scambioA} onChange={(e) => setScambioA(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ddd' }}>
                <option value="">Seleziona</option>
                {classifica.piloti.filter(p => p.attivo).map(p => <option key={p.id} value={p.id}>{p.nome} ({p.team})</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Secondo pilota</label>
              <select value={scambioB} onChange={(e) => setScambioB(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ddd' }}>
                <option value="">Seleziona</option>
                {classifica.piloti.filter(p => p.attivo).map(p => <option key={p.id} value={p.id}>{p.nome} ({p.team})</option>)}
              </select>
            </div>
          </div>

          {scambioA && scambioB && scambioA !== scambioB && (
            <div style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '12px', fontWeight: '700', color: '#888', marginBottom: '10px', textTransform: 'uppercase' }}>Anteprima</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <PilotaCard pilota={trovaPilota(scambioA)} classifica={classifica} etichetta="Prima" />
                <span style={{ fontSize: '20px' }}>→</span>
                <PilotaCard pilota={{ ...trovaPilota(scambioA), team: trovaPilota(scambioB)?.team }} classifica={classifica} etichetta="Dopo" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginTop: '10px' }}>
                <PilotaCard pilota={trovaPilota(scambioB)} classifica={classifica} etichetta="Prima" />
                <span style={{ fontSize: '20px' }}>→</span>
                <PilotaCard pilota={{ ...trovaPilota(scambioB), team: trovaPilota(scambioA)?.team }} classifica={classifica} etichetta="Dopo" />
              </div>
            </div>
          )}

          <button onClick={confermaScambio} disabled={salvando} style={{ width: '100%', padding: '15px', background: salvando ? '#ccc' : '#007AFF', color: 'white', border: 'none', borderRadius: '12px', fontSize: '16px', fontWeight: 'bold', cursor: salvando ? 'not-allowed' : 'pointer' }}>
            {salvando ? 'Salvando...' : 'Conferma scambio'}
          </button>
        </div>
      )}

      {azione === 'sostituzione' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          {catena.map((passo, i) => {
            const entrantePrecedente = passo.entranteId ? trovaPilota(passo.entranteId) : null
            const entranteGiaAttivoAltrove = entrantePrecedente && entrantePrecedente.attivo
            const squadraDaLiberare = entranteGiaAttivoAltrove ? entrantePrecedente.team : null
            const giaAggiuntoPassaggioSuccessivo = catena[i + 1] && catena[i + 1].squadraDaCoprire === squadraDaLiberare

            return (
              <div key={i} style={{ background: 'white', borderRadius: '16px', padding: '20px' }}>
                <div style={{ fontSize: '12px', fontWeight: '700', color: '#888', marginBottom: '14px', textTransform: 'uppercase' }}>
                  {i === 0 ? 'Passaggio 1' : `Passaggio ${i + 1} — copre il posto lasciato libero`}
                </div>

                {i === 0 ? (
                  <div style={{ marginBottom: '14px' }}>
                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Chi esce</label>
                    <select value={passo.uscenteId} onChange={(e) => { aggiornaPassaggio(i, { uscenteId: e.target.value }); rimuoviPassaggiDaIndice(i) }} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ddd' }}>
                      <option value="">Seleziona</option>
                      {classifica.piloti.filter(p => p.attivo).map(p => <option key={p.id} value={p.id}>{p.nome} ({p.team})</option>)}
                    </select>
                  </div>
                ) : (
                  <div style={{ marginBottom: '14px', padding: '10px 14px', background: '#FFF3E0', borderRadius: '10px', fontSize: '14px' }}>
                    Squadra da coprire: <strong>{passo.squadraDaCoprire}</strong>
                  </div>
                )}

                <div style={{ marginBottom: '14px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input type="checkbox" checked={passo.usaNuovoPilota} onChange={(e) => aggiornaPassaggio(i, { usaNuovoPilota: e.target.checked, entranteId: '' })} style={{ width: '20px', height: '20px' }} />
                    <span>Pilota nuovo (non ancora in classifica)</span>
                  </label>
                </div>

                {passo.usaNuovoPilota ? (
                  <div style={{ marginBottom: '14px' }}>
                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Nome nuovo pilota</label>
                    <input type="text" value={passo.entranteNuovoNome} onChange={(e) => aggiornaPassaggio(i, { entranteNuovoNome: e.target.value })} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ddd' }} />
                  </div>
                ) : (
                  <div style={{ marginBottom: '14px' }}>
                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Chi entra</label>
                    <select value={passo.entranteId} onChange={(e) => { aggiornaPassaggio(i, { entranteId: e.target.value }); rimuoviPassaggiDaIndice(i) }} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #ddd' }}>
                      <option value="">Seleziona</option>
                      {classifica.piloti.filter(p => String(p.id) !== String(passo.uscenteId)).map(p => <option key={p.id} value={p.id}>{p.nome} ({p.team}) {p.attivo ? '✅ attivo' : '⚠️ inattivo'}</option>)}
                    </select>
                  </div>
                )}

                {(passo.entranteId || passo.entranteNuovoNome) && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginTop: '16px' }}>
                    {i === 0 && passo.uscenteId && (
                      <>
                        <PilotaCard pilota={trovaPilota(passo.uscenteId)} classifica={classifica} etichetta="Esce" colore="#FF3B30" />
                        <span style={{ fontSize: '20px' }}>→</span>
                      </>
                    )}
                    <PilotaCard
                      pilota={passo.usaNuovoPilota ? { nome: passo.entranteNuovoNome, team: i === 0 ? trovaPilota(passo.uscenteId)?.team : passo.squadraDaCoprire, punti: 0 } : entrantePrecedente}
                      classifica={classifica}
                      etichetta="Entra"
                      colore="#34C759"
                    />
                  </div>
                )}

                {entranteGiaAttivoAltrove && !giaAggiuntoPassaggioSuccessivo && (
                  <div style={{ marginTop: '16px', padding: '14px', background: '#FFF3E0', borderRadius: '10px' }}>
                    <div style={{ fontSize: '14px', marginBottom: '10px' }}>
                      ⚠️ <strong>{entrantePrecedente.nome}</strong> lascia libera <strong>{squadraDaLiberare}</strong>. Chi la prende?
                    </div>
                    <button onClick={() => aggiungiPassaggioSuccessivo(squadraDaLiberare)} style={{ padding: '10px 16px', background: '#FF9500', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
                      + Aggiungi passaggio per coprire {squadraDaLiberare}
                    </button>
                  </div>
                )}
              </div>
            )
          })}

          <button onClick={confermaSostituzione} disabled={salvando} style={{ width: '100%', padding: '15px', background: salvando ? '#ccc' : '#007AFF', color: 'white', border: 'none', borderRadius: '12px', fontSize: '16px', fontWeight: 'bold', cursor: salvando ? 'not-allowed' : 'pointer' }}>
            {salvando ? 'Salvando...' : `Conferma tutta la catena (${catena.length} passaggio/i)`}
          </button>
        </div>
      )}
    </div>
  )
}

// ===== GRAFICO PRONOSTICO =====
function GraficoPronostico({ classifica, isMobile, onClose }) {
    // Stato per posizione drag del tasto Indietro
    const [backBtnPos, setBackBtnPos] = useState({ x: 0, y: isMobile ? 28 : 34 });
    const [dragging, setDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
    const [btnStart, setBtnStart] = useState({ x: 0, y: 0 });

    // Gestori drag mouse
    function handleMouseDown(e) {
      setDragging(true);
      setDragStart({ x: e.clientX, y: e.clientY });
      setBtnStart({ ...backBtnPos });
      e.preventDefault();
    }
    function handleMouseMove(e) {
      if (!dragging) return;
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      setBackBtnPos({ x: btnStart.x + dx, y: btnStart.y + dy });
    }
    function handleMouseUp() {
      setDragging(false);
    }

    // Gestori drag touch
    function handleTouchStart(e) {
      const touch = e.touches[0];
      setDragging(true);
      setDragStart({ x: touch.clientX, y: touch.clientY });
      setBtnStart({ ...backBtnPos });
    }
    function handleTouchMove(e) {
      if (!dragging) return;
      const touch = e.touches[0];
      const dx = touch.clientX - dragStart.x;
      const dy = touch.clientY - dragStart.y;
      setBackBtnPos({ x: btnStart.x + dx, y: btnStart.y + dy });
    }
    function handleTouchEnd() {
      setDragging(false);
    }
  const [tab, setTab] = useState(0)
  const [pilotaFissato, setPilotaFissato] = useState(null)
  const [eliminazioniAperte, setEliminazioniAperte] = useState({})
  const [showVersus, setShowVersus] = useState(false)
  
  const pilotiOrdinati = classifica.piloti ? classifica.piloti.filter(p => p.attivo).sort((a, b) => (b.punti || 0) - (a.punti || 0)) : []
  const costruttoriOrdinati = classifica.costruttori ? classifica.costruttori.sort((a, b) => (b.punti || 0) - (a.punti || 0)) : []
  const motoristiOrdinati = classifica.motoristi_attivo && classifica.motoristi ? classifica.motoristi.slice().sort((a, b) => (b.punti || 0) - (a.punti || 0)) : []
  const listaAttuale = tab === 0 ? pilotiOrdinati : tab === 1 ? costruttoriOrdinati : motoristiOrdinati

  const gpRimanenti = classifica.gp ? classifica.gp.filter(g => !g.completato).length : 0
  const sprintRimanenti = classifica.gp ? classifica.gp.filter(g => !g.completato && g.tipo_weekend === 'sprintF1').length : 0
  
  const puntiMassimiRimanentiPiloti = pronosticoCampionato.calcolaPuntiMassimiRimanenti(classifica, 'pilota')
const puntiMassimiRimanentiCostruttori = pronosticoCampionato.calcolaPuntiMassimiRimanenti(classifica, 'costruttore')
const getPuntiMaxRimanenti = (item) => {
  if (tab === 0) return puntiMassimiRimanentiPiloti
  if (tab === 1) return puntiMassimiRimanentiCostruttori
  return pronosticoCampionato.calcolaPuntiMassimiRimanenti(classifica, 'motorista', pronosticoCampionato.numPilotiAttiviPerMotore(item.nome, classifica))
}
const debugSpareggio = pilotiOrdinati.length >= 2
  ? pronosticoCampionato.chiVinceSpareggio(pilotiOrdinati[0], pilotiOrdinati[1], classifica)
  : null
const debugTipoSpareggio = pronosticoCampionato.determinaTipoSpareggio(classifica)

  // ===== Dati e scala del grafico (si adatta ai punti reali, cosi' nulla esce dal riquadro) =====
  const gpCompletatiChart = classifica.gp ? classifica.gp.filter(g => g.completato) : []
  const calcolaSerieChart = (item) => {
    const gpCompletati = gpCompletatiChart
    let puntiAccumulati = 0
    const serie = []
                  gpCompletati.forEach((gp, gpIdx) => {
                    let puntiGP = 0
                    
                    gp.gare?.forEach(gara => {
                      if (!gara.completata || gara.non_disputata) return
                      
                      if (tab === 0) {
                        // PILOTI: calcolo normale
                        const risultato = gara.risultati?.[item.id];
                        if (!risultato) return;
                        let posizione = risultato;
                        // Se risultato è oggetto con posizione, estrai la posizione
                        if (typeof risultato === 'object' && risultato !== null && typeof risultato.posizione !== 'undefined') {
                          posizione = risultato.posizione;
                        }
                        let puntiGara;
                        if (gara.accorciata) {
                          puntiGara = pronosticoCampionato.calcolaPuntiAccorciati(posizione, gara.percentuale_accorciata, gara.custom_punti);
                        } else {
                          puntiGara = pronosticoCampionato.calcolaPuntiPosizione(posizione, gara.tipo_gara, classifica, gara);
                        }
                        puntiGara += calcolaPuntiQualifica(gara, item.id, classifica);
                        if (classifica.giro_veloce_attivo && String(gara.giro_veloce_id) === String(item.id)) {
                          puntiGara += classifica.giro_veloce_valore || 1;
                        }
                        puntiGP += puntiGara;
                      } else if (tab === 1) {
                        // COSTRUTTORI: somma punti di tutti i piloti del team
                        Object.entries(gara.risultati || {}).forEach(([pilotaId, pos]) => {
                          const pilota = classifica.piloti.find(p => String(p.id) === String(pilotaId))
                          if (!pilota || pilota.team !== item.nome) return
                          let posizione = pos;
                          if (typeof pos === 'object' && pos !== null && typeof pos.posizione !== 'undefined') {
                            posizione = pos.posizione;
                          }
                          let puntiGara;
                          if (gara.accorciata) {
                            puntiGara = pronosticoCampionato.calcolaPuntiAccorciati(posizione, gara.percentuale_accorciata, gara.custom_punti);
                          } else {
                            puntiGara = pronosticoCampionato.calcolaPuntiPosizione(posizione, gara.tipo_gara, classifica, gara);
                          }
                          puntiGara += calcolaPuntiQualifica(gara, pilotaId, classifica);
                          if (classifica.giro_veloce_attivo && String(gara.giro_veloce_id) === String(pilotaId)) {
                            puntiGara += classifica.giro_veloce_valore || 1;
                          }
                          puntiGP += puntiGara;
                        })
                      } else {
                        // MOTORISTI: somma punti di tutti i piloti dei team che usano questo motore
                        Object.entries(gara.risultati || {}).forEach(([pilotaId, pos]) => {
                          const pilota = classifica.piloti.find(p => String(p.id) === String(pilotaId))
                          if (!pilota) return
                          const teamPilotaObj = (classifica.costruttori || []).find(c => c.nome === pilota.team)
                          if (!teamPilotaObj || teamPilotaObj.motore !== item.nome) return
                          let posizione = pos;
                          if (typeof pos === 'object' && pos !== null && typeof pos.posizione !== 'undefined') {
                            posizione = pos.posizione;
                          }
                          let puntiGara;
                          if (gara.accorciata) {
                            puntiGara = pronosticoCampionato.calcolaPuntiAccorciati(posizione, gara.percentuale_accorciata, gara.custom_punti);
                          } else {
                            puntiGara = pronosticoCampionato.calcolaPuntiPosizione(posizione, gara.tipo_gara, classifica, gara);
                          }
                          puntiGara += calcolaPuntiQualifica(gara, pilotaId, classifica);
                          if (classifica.giro_veloce_attivo && String(gara.giro_veloce_id) === String(pilotaId)) {
                            puntiGara += classifica.giro_veloce_valore || 1;
                          }
                          puntiGP += puntiGara;
                        })
                      }
                    })
                    
                    puntiAccumulati += puntiGP
                    serie.push(puntiAccumulati)
                  })
    return serie
  }
  const serieChart = listaAttuale.map(calcolaSerieChart)
  const maxPuntiChart = Math.max(0, ...serieChart.map(s => (s.length ? Math.max(...s) : 0)))
  const stepChart = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].find(s => Math.ceil(maxPuntiChart / s) <= 8) || 5000
  const yMaxChart = Math.max(stepChart, Math.ceil(maxPuntiChart / stepChart) * stepChart)
  const chartBase = 350            // y dello zero
  const chartAltezza = 300         // altezza utile (da y=50 a y=350)
  const pxPerPunto = chartAltezza / yMaxChart
  const lineeGriglia = Array.from({ length: yMaxChart / stepChart + 1 }, (_, i) => i * stepChart)
  // Il grafico si adatta alla larghezza disponibile: tutta la stagione entra nel riquadro.
  // Solo se i GP sono tantissimi (passo minimo) resta lo scorrimento orizzontale.
  const chartScrollRef = useRef(null)
  const [larghezzaDisp, setLarghezzaDisp] = useState(0)
  const nGpChart = gpCompletatiChart.length
  const passoFit = larghezzaDisp > 0 && nGpChart > 0 ? (larghezzaDisp - 60) / nGpChart : (isMobile ? 40 : 100)
  const passoX = Math.min(100, Math.max(12, passoFit))   // distanza orizzontale tra un GP e l'altro
  const chartWidth = Math.max(larghezzaDisp, 20 + nGpChart * passoX + 40)
  const rPunto = passoX < 30 ? 3 : 5
  const ogniLabel = Math.max(1, Math.ceil(28 / passoX))   // se i GP sono fitti, mostra un'etichetta ogni N
  useEffect(() => {
    const el = chartScrollRef.current
    if (!el) return
    const misura = () => setLarghezzaDisp(el.clientWidth)
    misura()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(misura) : null
    if (ro) ro.observe(el)
    window.addEventListener('resize', misura)
    return () => { if (ro) ro.disconnect(); window.removeEventListener('resize', misura) }
  }, [nGpChart, tab])
  // Se (raramente) resta scorrimento, apri già sull'ultimo GP
  useEffect(() => {
    const el = chartScrollRef.current
    if (!el) return
    requestAnimationFrame(() => { el.scrollLeft = el.scrollWidth })
  }, [chartWidth, tab])

  return (
    <div style={{ height: '100vh', overflow: 'auto', background: '#f5f5f7', padding: isMobile ? '10px' : '20px' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', paddingBottom: '20px' }}>
        {/* HEADER */}
        <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'stretch' : 'center', gap: isMobile ? '10px' : '15px', marginBottom: '20px', padding: isMobile ? 'calc(env(safe-area-inset-top, 0px) + 60px) 15px 15px' : '20px', background: 'white', borderRadius: '15px', boxShadow: '0 2px 10px rgba(0,0,0,0.1)', position: 'relative' }}>
          <button className="page-back-button" onClick={onClose}>Indietro</button>
          <h1 style={{ position: isMobile ? 'static' : 'absolute', left: 0, right: 0, fontSize: isMobile ? '20px' : '34px', fontWeight: 'bold', margin: 0, textAlign: isMobile ? 'left' : 'center', order: isMobile ? -1 : 0, pointerEvents: 'none' }}>Grafico Pronostico Campionato</h1>
        </div>

        {/* TAB */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', alignItems: 'center' }}>
          <button onClick={() => { setTab(0); setPilotaFissato(null) }} style={{ flex: 1, padding: '15px', background: tab === 0 ? '#007AFF' : 'white', color: tab === 0 ? 'white' : '#000', border: 'none', borderRadius: '10px', fontSize: '16px', fontWeight: 'bold', cursor: 'pointer' }}>Piloti</button>
          <button onClick={() => { setTab(1); setPilotaFissato(null) }} style={{ flex: 1, padding: '15px', background: tab === 1 ? '#007AFF' : 'white', color: tab === 1 ? 'white' : '#000', border: 'none', borderRadius: '10px', fontSize: '16px', fontWeight: 'bold', cursor: 'pointer' }}>Costruttori</button>
          {classifica.motoristi_attivo && (
            <button onClick={() => { setTab(2); setPilotaFissato(null) }} style={{ flex: 1, padding: '15px', background: tab === 2 ? '#007AFF' : 'white', color: tab === 2 ? 'white' : '#000', border: 'none', borderRadius: '10px', fontSize: '16px', fontWeight: 'bold', cursor: 'pointer' }}>Motoristi</button>
          )}
        </div>


        <div style={{ background: 'white', borderRadius: '15px', padding: '20px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', gap: '10px', flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: '22px', fontWeight: 'bold', margin: 0 }}>Andamento Punti Stagione</h2>
            <button onClick={() => setShowVersus(true)} style={{ width: 56, height: 56, background: '#007AFF', color: 'white', border: 'none', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer' }}>
              <img src="/assets/versus.svg" alt="versus" style={{ height: 48, width: 48, display: 'block', filter: 'invert(1) brightness(2)' }} />
            </button>
          </div>
          <VersusModal
            open={showVersus ? { piloti: Array.isArray(classifica?.piloti) ? classifica.piloti.filter(p => p.attivo) : [], gp: Array.isArray(classifica?.gp) ? classifica.gp : [] } : null}
            onClose={() => setShowVersus(false)}
            handleMouseMove={handleMouseMove}
            handleMouseUp={handleMouseUp}
            handleTouchMove={handleTouchMove}
            handleTouchEnd={handleTouchEnd}
            backBtnPos={backBtnPos}
          />
          {classifica.gp && classifica.gp.length > 0 ? (
            <>
            <div style={{ display: 'flex', alignItems: 'flex-start' }}>
              {/* Asse Y fisso: resta visibile anche quando il grafico e' scorso a destra */}
              <svg width="40" height="440" style={{ display: 'block', flexShrink: 0 }}>
                {lineeGriglia.map(y => (
                  <text key={y} x="4" y={chartBase + 4 - y * pxPerPunto} fontSize="12" fill="#999">{y}</text>
                ))}
              </svg>
            <div ref={chartScrollRef} style={{ flex: 1, minWidth: 0, overflowX: 'auto', WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y' }}>
              <svg width={chartWidth} height="440" style={{ display: 'block' }}>
                {/* Griglia */}
                {lineeGriglia.map(y => (
                  <g key={y}>
                    <line x1="0" y1={chartBase - y * pxPerPunto} x2={chartWidth} y2={chartBase - y * pxPerPunto} stroke="#e0e0e0" strokeWidth="1" />
                  </g>
                ))}
                
                {/* Linee piloti/costruttori/motoristi */}
                {listaAttuale.map((item, idx) => {
                  const gpCompletati = gpCompletatiChart
                  if (gpCompletati.length === 0) return null
                  
                  const punti = [{ x: 20, y: chartBase, punti: 0 }]
                  serieChart[idx].forEach((pt, gpIdx) => {
                    punti.push({ x: 20 + (gpIdx + 1) * passoX, y: chartBase - pt * pxPerPunto, punti: pt })
                  })
                  
                  // Calcola percentuale per determinare se fuori lotta
                  const puntiMax = getPuntiMaxRimanenti(item)
const distacco = idx === 0 ? 0 : ((listaAttuale[0]?.punti || 0) - (item.punti || 0))
const possibile = distacco <= puntiMax
const percentuale = possibile ? Math.min(100, Math.round((1 - distacco / puntiMax) * 100)) : 0
                  
                  const fuoriLotta = percentuale === 0 && idx > 0
                  const colore = fuoriLotta ? '#cccccc' : (item.colore || '#007AFF')
                  const isFissato = pilotaFissato && String(pilotaFissato) === String(item.id)
                  const opacity = pilotaFissato ? (isFissato ? 1 : 0.2) : (fuoriLotta ? 0.3 : 1)
                  const strokeWidth = isFissato ? 5 : 3
                  
                  return (
                    <g key={item.id}>
                      <polyline
                        points={punti.map(p => `${p.x},${p.y}`).join(' ')}
                        fill="none"
                        stroke={colore}
                        strokeWidth={strokeWidth}
                        opacity={opacity}
                      />
                      {punti.map((p, i) => (
                        <circle key={i} cx={p.x} cy={p.y} r={isFissato ? rPunto + 2 : rPunto} fill={colore} opacity={opacity}>
                          <title>{item.nome}: {p.punti} pts</title>
                        </circle>
                      ))}
                    </g>
                  )
                })}
                
                {/* Etichette GP */}
                {classifica.gp.filter(g => g.completato).map((gp, idx, arr) => (
                  ((arr.length - 1 - idx) % ogniLabel !== 0) ? null :
                  <text key={gp.id} x={20 + (idx + 1) * passoX} y="380" fontSize="10" fill="#666" textAnchor="middle" transform={`rotate(-45, ${20 + (idx + 1) * passoX}, 380)`}>
                    {gp.nome}
                  </text>
                ))}
              </svg>
            </div>
          </div>
              
              {/* Legenda */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', marginTop: '20px', padding: '15px', background: '#f9f9f9', borderRadius: '10px' }}>
                {listaAttuale.map((item, idx) => {
                  const puntiMax = getPuntiMaxRimanenti(item)
const distacco = idx === 0 ? 0 : ((listaAttuale[0]?.punti || 0) - (item.punti || 0))
const possibile = distacco <= puntiMax
const percentuale = possibile ? Math.min(100, Math.round((1 - distacco / puntiMax) * 100)) : 0
                  const fuoriLotta = percentuale === 0 && idx > 0
                  const isFissato = pilotaFissato && String(pilotaFissato) === String(item.id)
                  return (
                    <div 
                      key={item.id} 
                      onClick={() => setPilotaFissato(isFissato ? null : item.id)}
                      style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '8px', 
                        opacity: pilotaFissato ? (isFissato ? 1 : 0.4) : (fuoriLotta ? 0.5 : 1),
                        cursor: 'pointer',
                        padding: '8px',
                        background: isFissato ? '#e3f2fd' : 'transparent',
                        borderRadius: '8px',
                        border: isFissato ? '2px solid #007AFF' : '2px solid transparent'
                      }}
                    >
                      <div style={{ width: '20px', height: isFissato ? '6px' : '4px', background: item.colore || '#007AFF', borderRadius: '2px' }}></div>
                      <span style={{ fontSize: '14px', fontWeight: isFissato ? 'bold' : '500' }}>{item.nome}</span>
                      {fuoriLotta && <span style={{ fontSize: '12px', color: '#999' }}>(fuori lotta)</span>}
                      {isFissato && <span style={{ fontSize: '12px', color: '#007AFF' }}>📌</span>}
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', color: '#999', padding: '40px' }}>Nessun GP inserito ancora</div>
          )}
        </div>

        <div style={{ background: 'white', borderRadius: '15px', padding: '20px' }}>
          <h2 style={{ fontSize: '22px', fontWeight: 'bold', marginBottom: '20px' }}>Analisi Possibilità di Vittoria</h2>
          {tab === 0 ? (
            pilotiOrdinati.map((p, i) => {
              const puntiRimanenti = puntiMassimiRimanentiPiloti
              const distacco = i === 0 ? 0 : (pilotiOrdinati[0]?.punti || 0) - (p.punti || 0)
              const possibile = distacco <= puntiRimanenti
              const percentuale = possibile ? Math.min(100, Math.round((1 - distacco / puntiRimanenti) * 100)) : 0

              return (
                <div key={p.id} style={{ padding: '20px', borderBottom: i < pilotiOrdinati.length - 1 ? '1px solid #eee' : 'none', opacity: possibile ? 1 : 0.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span style={{ fontSize: '20px', fontWeight: 'bold' }}>{p.nome}</span>
                    <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#007AFF' }}>{p.punti || 0} pts</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span>Punti rimanenti:</span>
                    <span style={{ fontWeight: 'bold' }}>{puntiRimanenti}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span>Possibilità di vincere:</span>
                    <span style={{ fontWeight: 'bold', color: possibile ? '#34C759' : '#FF3B30' }}>
                      {possibile ? (i === 0 ? 'Leader' : `${percentuale}%`) : 'Fuori dalla lotta'}
                    </span>
                  </div>
                 {possibile && (
                    <div style={{ width: '100%', height: '8px', background: '#eee', borderRadius: '4px', overflow: 'hidden', marginBottom: '15px' }}>
                      <div style={{ width: `${percentuale}%`, height: '100%', background: '#34C759' }}></div>
                    </div>
                  )}

                 {(() => {
                    const risultato = pronosticoCampionato.calcolaCombinazioniVittoria(p, classifica)
                    if (risultato.stato === 'campione') {
                      return (
                        <div style={{ marginTop: '15px', padding: '15px', background: '#e8f9ee', borderRadius: '8px', borderLeft: '4px solid #34C759', fontWeight: 'bold', color: '#1d7a3e' }}>
                          🏆 Già campione matematico!
                        </div>
                      )
                    }

                    if (risultato.stato === 'ok') {
                      return (
                        <div style={{ marginTop: '15px', padding: '15px', background: '#fff8e1', borderRadius: '8px', borderLeft: '4px solid #FF9500' }}>
                          <div style={{ fontWeight: 'bold', color: '#FF9500', marginBottom: '12px' }}>
                            Combinazioni per vincere il campionato:
                          </div>
                          {risultato.scenari.map((s, idx) => (
                            <div key={idx} style={{ marginBottom: idx < risultato.scenari.length - 1 ? '14px' : 0, paddingBottom: idx < risultato.scenari.length - 1 ? '14px' : 0, borderBottom: idx < risultato.scenari.length - 1 ? '1px solid #ffe4b3' : 'none' }}>
                              <div style={{ fontWeight: '600', fontSize: '13px', color: '#333', marginBottom: '6px' }}>
                                📍 {s.gpNome} — {s.garaLabel}
                              </div>
                              <div style={{ fontSize: '13px', marginBottom: '6px', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px' }}>
                                <strong>{s.protagonista}</strong>:
                                <span style={{ fontWeight: s.posProtagonista === 1 ? 'bold' : 'normal', color: s.posProtagonista === 1 ? '#007AFF' : 'inherit' }}>
                                  {s.posProtagonista === 1 ? 'Vittoria' : `${s.posProtagonista}° o meglio`}
                                </span>
                                {s.richiedePole && (
                                  <span style={{ display: 'inline-block', background: 'linear-gradient(90deg, #34c759 0%, #28a745 100%)', color: 'white', borderRadius: '8px', fontWeight: 'bold', fontSize: '11px', padding: '2px 7px' }}>POLE</span>
                                )}
                                {s.richiedeGiroVeloce && (
                                  <span style={{ display: 'inline-block', background: 'linear-gradient(90deg, #a259ff 0%, #6e27c5 100%)', color: 'white', borderRadius: '8px', fontWeight: 'bold', fontSize: '11px', padding: '2px 7px' }}>FL</span>
                                )}
                              </div>
                              <div style={{ fontSize: '12px', color: '#666', marginBottom: '4px' }}>e contemporaneamente:</div>
                              {s.rivaliSenzaVincoli > 0 && (
                                <div style={{ fontSize: '11px', color: '#999', fontStyle: 'italic', marginBottom: '6px' }}>
                                  (+{s.rivaliSenzaVincoli} rival{s.rivaliSenzaVincoli === 1 ? 'e' : 'i'} già fuori gioco in questo scenario)
                                </div>
                              )}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                {s.richiesteRivaliVisibili.map((r, ridx) => (
                                  <div key={ridx} style={{ fontSize: '13px', display: 'flex', justifyContent: 'space-between', maxWidth: '320px' }}>
                                    <span>{r.nome}</span>
                                    <span style={{ fontWeight: '600', color: '#b26b00' }}>{r.fuoriPunti ? 'fuori dalla zona punti' : `${r.posMin}° o peggio`}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )
                    }

                    if (risultato.stato === 'ok_multigara') {
                      const mg = risultato.multiGara
                      return (
                        <div style={{ marginTop: '15px', padding: '15px', background: '#fff8e1', borderRadius: '8px', borderLeft: '4px solid #FF9500' }}>
                          <div style={{ fontWeight: 'bold', color: '#FF9500', marginBottom: '4px' }}>
                            Combinazioni per vincere il campionato:
                          </div>
                          <div style={{ fontSize: '12px', color: '#888', marginBottom: '12px' }}>
                            Su {mg.numGareCoinvolte} gare: {mg.nomiGare.join(' + ')}
                          </div>
                          <div style={{ background: 'white', borderRadius: '8px', padding: '12px 14px', border: '1px solid #ffe4b3', marginBottom: '10px' }}>
                            <div style={{ fontSize: '13px', display: 'flex', justifyContent: 'space-between' }}>
                              <span><strong>{p.nome}</strong> deve totalizzare almeno:</span>
                              <span style={{ fontWeight: 'bold', color: '#b26b00' }}>{mg.puntiTotaliRichiesti}{mg.puntiTotaliRichiesti < mg.puntiBloccoMax ? '+' : ''} punti</span>
                            </div>
                            <div style={{ fontSize: '11px', color: '#999', marginTop: '4px' }}>
                              (su {mg.puntiBloccoMax} disponibili in quell'arco)
                            </div>
                          </div>
                          {mg.caps.length > 0 && (
                            <>
                              <div style={{ fontSize: '12px', color: '#666', marginBottom: '6px' }}>e contemporaneamente:</div>
                              {mg.caps.map((c, idx) => (
                                <div key={idx} style={{ fontSize: '13px', display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: idx > 0 ? '1px solid #ffe4b3' : 'none' }}>
                                  <span>{c.nome}{c.principale ? ' ⭐' : ''}</span>
                                  <span style={{ fontWeight: '600', color: '#b26b00' }}>non più di {c.capPunti} punti</span>
                                </div>
                              ))}
                            </>
                          )}
                        </div>
                      )
                    }

                    if (risultato.stato === 'nessuno_scenario_singolo') {
                      return (
                        <div style={{ marginTop: '15px', padding: '15px', background: '#fff8e1', borderRadius: '8px', borderLeft: '4px solid #FF9500', fontSize: '13px', color: '#7a5200' }}>
                          Non ancora determinabile con le gare rimanenti attuali.
                        </div>
                      )
                    }

                    return null
                  })()}

                 {possibile && i > 0 && (() => {
                    const eliminazione = pronosticoCampionato.calcolaCombinazioniEliminazione(p, classifica)
                    if (eliminazione.gruppi.length === 0 && eliminazione.multiGaraPerRivale.length === 0) return null
                    return (
                     <div style={{ marginTop: '15px', padding: '15px', background: '#fdecea', borderRadius: '8px', borderLeft: '4px solid #FF3B30' }}>
  <div
    onClick={() => setEliminazioniAperte(prev => ({ ...prev, [p.id]: !prev[p.id] }))}
    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
  >
    <div style={{ fontWeight: 'bold', color: '#FF3B30' }}>
      Come {p.nome} può essere eliminato dalla lotta:
    </div>
    <span style={{ fontSize: '18px', color: '#FF3B30', transform: eliminazioniAperte[p.id] ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}>
      ▾
    </span>
  </div>
  {eliminazioniAperte[p.id] && (
    <>
      <div style={{ fontSize: '12px', color: '#888', marginTop: '10px', marginBottom: '14px' }}>
        Basta che si verifichi UNA di queste situazioni
      </div>
                        {eliminazione.gruppi.map((gruppo, gidx) => (
                          <div key={`g${gidx}`} style={{ marginBottom: '16px' }}>
                            {gruppo.scenari.map((s, sidx) => (
                              <div key={sidx} style={{ background: 'white', borderRadius: '8px', padding: '12px 14px', marginBottom: '8px', border: '1px solid #f5d5d0' }}>
                                <div style={{ fontSize: '12px', color: '#999', marginBottom: '8px', fontWeight: '600' }}>
                                  📍 {s.gpNome} — {s.garaLabel}
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', marginBottom: '6px' }}>
                                  <span>Se <strong>{gruppo.rivale}</strong> arriva</span>
                                  <span style={{ fontWeight: 'bold', color: '#1d7a3e', background: '#e8f9ee', padding: '2px 10px', borderRadius: '12px' }}>
                                    {s.posProtagonista === 1 ? 'Vittoria' : `${s.posProtagonista}° o meglio`}
                                    {s.richiedePole ? ' + POLE' : ''}
                                    {s.richiedeGiroVeloce ? ' + FL' : ''}
                                  </span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px' }}>
                                  <span>e <strong>{p.nome}</strong> arriva</span>
                                  <span style={{ fontWeight: 'bold', color: '#c0392b', background: '#fbe4e0', padding: '2px 10px', borderRadius: '12px' }}>
                                    {s.richiesteRivali[0].fuoriPunti ? 'fuori zona punti' : `${s.richiesteRivali[0].posMin}° o peggio`}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        ))}
                        {eliminazione.multiGaraPerRivale.map((gruppo, gidx) => {
                          const mg = gruppo.multiGara
                          return (
                            <div key={`m${gidx}`} style={{ background: 'white', borderRadius: '8px', padding: '12px 14px', marginBottom: '8px', border: '1px solid #f5d5d0' }}>
                              <div style={{ fontSize: '12px', color: '#999', marginBottom: '8px', fontWeight: '600' }}>
                                Su {mg.numGareCoinvolte} gare consecutive
                              </div>
                              <div style={{ fontSize: '13px', marginBottom: '6px' }}>
                                <strong>{gruppo.rivale}</strong> deve totalizzare almeno {mg.puntiTotaliRichiesti} punti
                              </div>
                              {mg.caps.filter(c => String(c.id) === String(p.id)).map((c, cidx) => (
                                <div key={cidx} style={{ fontSize: '13px', color: '#c0392b', fontWeight: '600' }}>
                                  {p.nome} non più di {c.capPunti} punti nello stesso arco
                                </div>
                              ))}
                            </div>
                          )
                        })}
                      </>
                    )}
                      </div>
                    )
                  })()}
                </div>
              )
            })
          ) : tab === 1 ? (
            costruttoriOrdinati.map((c, i) => {
             const puntiRimanenti = puntiMassimiRimanentiCostruttori
const distacco = i === 0 ? 0 : (costruttoriOrdinati[0]?.punti || 0) - (c.punti || 0)
const possibile = distacco <= puntiRimanenti
const percentuale = possibile ? Math.min(100, Math.round((1 - distacco / puntiRimanenti) * 100)) : 0
const risultatoCostruttore = possibile ? pronosticoCampionato.calcolaCombinazioniVittoriaCostruttore(c, classifica) : { stato: 'fuori' }
              
              return (
                <div key={c.id} style={{ padding: '20px', borderBottom: i < costruttoriOrdinati.length - 1 ? '1px solid #eee' : 'none', opacity: possibile ? 1 : 0.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span style={{ fontSize: '20px', fontWeight: 'bold' }}>{c.nome}</span>
                    <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#007AFF' }}>{c.punti || 0} pts</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span>Punti rimanenti:</span>
                    <span style={{ fontWeight: 'bold' }}>{puntiRimanenti}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span>Possibilità di vincere:</span>
                    <span style={{ fontWeight: 'bold', color: possibile ? '#34C759' : '#FF3B30' }}>
                      {possibile ? (i === 0 ? 'Leader' : `${percentuale}%`) : 'Fuori dalla lotta'}
                    </span>
                  </div>
                  {possibile && (
                    <div style={{ width: '100%', height: '8px', background: '#eee', borderRadius: '4px', overflow: 'hidden', marginBottom: '15px' }}>
                      <div style={{ width: `${percentuale}%`, height: '100%', background: '#34C759' }}></div>
                    </div>
                  )}
                  
                  {(() => {
                    if (risultatoCostruttore.stato === 'campione') {
                      return (
                        <div style={{ marginTop: '15px', padding: '15px', background: '#e8f9ee', borderRadius: '8px', borderLeft: '4px solid #34C759', fontWeight: 'bold', color: '#1d7a3e' }}>
                          🏆 Già campione matematico!
                        </div>
                      )
                    }
                    if (risultatoCostruttore.stato === 'ok_gara_singola') {
                      const cl = risultatoCostruttore.clinch
                      return (
                        <div style={{ marginTop: '15px', padding: '15px', background: '#fff8e1', borderRadius: '8px', borderLeft: '4px solid #FF9500' }}>
                          <div style={{ fontWeight: 'bold', color: '#FF9500', marginBottom: '4px' }}>
                            Combinazioni per vincere il campionato:
                          </div>
                          <div style={{ fontSize: '13px' }}>
                            📍 A <strong>{cl.gpNome}</strong>: ottenendo almeno <strong>{cl.puntiOttenuti}{cl.puntiOttenuti < cl.puntiMaxGP ? '+' : ''} punti</strong>, il titolo è matematicamente blindato.
                          </div>
                        </div>
                      )
                    }
                    if (risultatoCostruttore.stato === 'ok_multigara') {
                      const mg = risultatoCostruttore.multiGara
                      return (
                        <div style={{ marginTop: '15px', padding: '15px', background: '#fff8e1', borderRadius: '8px', borderLeft: '4px solid #FF9500' }}>
                          <div style={{ fontWeight: 'bold', color: '#FF9500', marginBottom: '4px' }}>
                            Combinazioni per vincere il campionato:
                          </div>
                          <div style={{ fontSize: '12px', color: '#888', marginBottom: '12px' }}>
                            Sulle {mg.numGP} gare rimanenti in stagione
                          </div>
                          <div style={{ background: 'white', borderRadius: '8px', padding: '12px 14px', border: '1px solid #ffe4b3', marginBottom: '10px' }}>
                            <div style={{ fontSize: '13px', display: 'flex', justifyContent: 'space-between' }}>
                              <span><strong>{c.nome}</strong> deve totalizzare almeno:</span>
                              <span style={{ fontWeight: 'bold', color: '#b26b00' }}>
                                {mg.puntiTotaliRichiesti}{mg.puntiTotaliRichiesti < mg.puntiBloccoMax ? '+' : ''} punti
                              </span>
                            </div>
                            <div style={{ fontSize: '11px', color: '#999', marginTop: '4px' }}>
                              (su {mg.puntiBloccoMax} disponibili)
                            </div>
                          </div>
                          {mg.caps.length > 0 && (
                            <>
                              <div style={{ fontSize: '12px', color: '#666', marginBottom: '6px' }}>e contemporaneamente:</div>
                              {mg.caps.map((cap, idx) => (
                                <div key={idx} style={{ fontSize: '13px', display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: idx > 0 ? '1px solid #ffe4b3' : 'none' }}>
                                  <span>{cap.nome}</span>
                                  <span style={{ fontWeight: '600', color: '#b26b00' }}>non più di {cap.capPunti} punti</span>
                                </div>
                              ))}
                            </>
                          )}
                        </div>
                      )
                    }
                    return null
                  })()}

                  {possibile && i > 0 && (() => {
                    const eliminazioni = pronosticoCampionato.calcolaEliminazioneCostruttore(c, classifica)
                    if (eliminazioni.length === 0) return null
                    return (
                      <div style={{ marginTop: '15px', padding: '15px', background: '#fdecea', borderRadius: '8px', borderLeft: '4px solid #FF3B30' }}>
                        <div
                          onClick={() => setEliminazioniAperte(prev => ({ ...prev, [`c_${c.id}`]: !prev[`c_${c.id}`] }))}
                          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                        >
                          <div style={{ fontWeight: 'bold', color: '#FF3B30' }}>
                            Come {c.nome} può essere eliminato dalla lotta:
                          </div>
                          <span style={{ fontSize: '18px', color: '#FF3B30', transform: eliminazioniAperte[`c_${c.id}`] ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}>
                            ▾
                          </span>
                        </div>
                        {eliminazioniAperte[`c_${c.id}`] && (
                          <>
                            <div style={{ fontSize: '12px', color: '#888', marginTop: '10px', marginBottom: '14px' }}>
                              Basta che si verifichi UNA di queste situazioni
                            </div>
                            {eliminazioni.map((el, idx) => (
                              <div key={idx} style={{ background: 'white', borderRadius: '8px', padding: '12px 14px', marginBottom: idx < eliminazioni.length - 1 ? '8px' : 0, border: '1px solid #f5d5d0' }}>
                                <div style={{ fontSize: '13px', marginBottom: '6px' }}>
                                  <strong>{el.rivale}</strong> deve totalizzare almeno {el.puntiRichiesti}{el.puntiRichiesti < el.puntiDisponibili ? '+' : ''} punti
                                </div>
                                {el.capBersaglio !== null && (
                                  <div style={{ fontSize: '13px', color: '#c0392b', fontWeight: '600' }}>
                                    {c.nome} non più di {el.capBersaglio} punti nello stesso arco
                                  </div>
                                )}
                              </div>
                            ))}
                          </>
                        )}
                      </div>
                    )
                  })()}
                </div>
              )
            })
          ) : (
            motoristiOrdinati.map((m, i) => {
             const puntiRimanenti = getPuntiMaxRimanenti(m)
const distacco = i === 0 ? 0 : (motoristiOrdinati[0]?.punti || 0) - (m.punti || 0)
const possibile = distacco <= puntiRimanenti
const percentuale = possibile ? Math.min(100, Math.round((1 - distacco / puntiRimanenti) * 100)) : 0
const risultatoMotorista = possibile ? pronosticoCampionato.calcolaCombinazioniVittoriaMotorista(m, classifica) : { stato: 'fuori' }

              return (
                <div key={m.id} style={{ padding: '20px', borderBottom: i < motoristiOrdinati.length - 1 ? '1px solid #eee' : 'none', opacity: possibile ? 1 : 0.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span style={{ fontSize: '20px', fontWeight: 'bold' }}>{m.nome}</span>
                    <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#007AFF' }}>{m.punti || 0} pts</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span>Punti rimanenti:</span>
                    <span style={{ fontWeight: 'bold' }}>{puntiRimanenti}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span>Possibilità di vincere:</span>
                    <span style={{ fontWeight: 'bold', color: possibile ? '#34C759' : '#FF3B30' }}>
                      {possibile ? (i === 0 ? 'Leader' : `${percentuale}%`) : 'Fuori dalla lotta'}
                    </span>
                  </div>
                  {possibile && (
                    <div style={{ width: '100%', height: '8px', background: '#eee', borderRadius: '4px', overflow: 'hidden', marginBottom: '15px' }}>
                      <div style={{ width: `${percentuale}%`, height: '100%', background: '#34C759' }}></div>
                    </div>
                  )}

                  {(() => {
                    if (risultatoMotorista.stato === 'campione') {
                      return (
                        <div style={{ marginTop: '15px', padding: '15px', background: '#e8f9ee', borderRadius: '8px', borderLeft: '4px solid #34C759', fontWeight: 'bold', color: '#1d7a3e' }}>
                          🏆 Già campione matematico!
                        </div>
                      )
                    }
                    if (risultatoMotorista.stato === 'ok_gara_singola') {
                      const cl = risultatoMotorista.clinch
                      return (
                        <div style={{ marginTop: '15px', padding: '15px', background: '#fff8e1', borderRadius: '8px', borderLeft: '4px solid #FF9500' }}>
                          <div style={{ fontWeight: 'bold', color: '#FF9500', marginBottom: '4px' }}>
                            Combinazioni per vincere il campionato:
                          </div>
                          <div style={{ fontSize: '13px' }}>
                            📍 A <strong>{cl.gpNome}</strong>: ottenendo almeno <strong>{cl.puntiOttenuti}{cl.puntiOttenuti < cl.puntiMaxGP ? '+' : ''} punti</strong>, il titolo è matematicamente blindato.
                          </div>
                        </div>
                      )
                    }
                    if (risultatoMotorista.stato === 'ok_multigara') {
                      const mg = risultatoMotorista.multiGara
                      return (
                        <div style={{ marginTop: '15px', padding: '15px', background: '#fff8e1', borderRadius: '8px', borderLeft: '4px solid #FF9500' }}>
                          <div style={{ fontWeight: 'bold', color: '#FF9500', marginBottom: '4px' }}>
                            Combinazioni per vincere il campionato:
                          </div>
                          <div style={{ fontSize: '12px', color: '#888', marginBottom: '12px' }}>
                            Sulle {mg.numGP} gare rimanenti in stagione
                          </div>
                          <div style={{ background: 'white', borderRadius: '8px', padding: '12px 14px', border: '1px solid #ffe4b3', marginBottom: '10px' }}>
                            <div style={{ fontSize: '13px', display: 'flex', justifyContent: 'space-between' }}>
                              <span><strong>{m.nome}</strong> deve totalizzare almeno:</span>
                              <span style={{ fontWeight: 'bold', color: '#b26b00' }}>
                                {mg.puntiTotaliRichiesti}{mg.puntiTotaliRichiesti < mg.puntiBloccoMax ? '+' : ''} punti
                              </span>
                            </div>
                            <div style={{ fontSize: '11px', color: '#999', marginTop: '4px' }}>
                              (su {mg.puntiBloccoMax} disponibili)
                            </div>
                          </div>
                          {mg.caps.length > 0 && (
                            <>
                              <div style={{ fontSize: '12px', color: '#666', marginBottom: '6px' }}>e contemporaneamente:</div>
                              {mg.caps.map((cap, idx) => (
                                <div key={idx} style={{ fontSize: '13px', display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: idx > 0 ? '1px solid #ffe4b3' : 'none' }}>
                                  <span>{cap.nome}</span>
                                  <span style={{ fontWeight: '600', color: '#b26b00' }}>non più di {cap.capPunti} punti</span>
                                </div>
                              ))}
                            </>
                          )}
                        </div>
                      )
                    }
                    return null
                  })()}

                  {possibile && i > 0 && (() => {
                    const eliminazioni = pronosticoCampionato.calcolaEliminazioneMotorista(m, classifica)
                    if (eliminazioni.length === 0) return null
                    return (
                      <div style={{ marginTop: '15px', padding: '15px', background: '#fdecea', borderRadius: '8px', borderLeft: '4px solid #FF3B30' }}>
                        <div
                          onClick={() => setEliminazioniAperte(prev => ({ ...prev, [`m_${m.id}`]: !prev[`m_${m.id}`] }))}
                          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                        >
                          <div style={{ fontWeight: 'bold', color: '#FF3B30' }}>
                            Come {m.nome} può essere eliminato dalla lotta:
                          </div>
                          <span style={{ fontSize: '18px', color: '#FF3B30', transform: eliminazioniAperte[`m_${m.id}`] ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}>
                            ▾
                          </span>
                        </div>
                        {eliminazioniAperte[`m_${m.id}`] && (
                          <>
                            <div style={{ fontSize: '12px', color: '#888', marginTop: '10px', marginBottom: '14px' }}>
                              Basta che si verifichi UNA di queste situazioni
                            </div>
                            {eliminazioni.map((el, idx) => (
                              <div key={idx} style={{ background: 'white', borderRadius: '8px', padding: '12px 14px', marginBottom: idx < eliminazioni.length - 1 ? '8px' : 0, border: '1px solid #f5d5d0' }}>
                                <div style={{ fontSize: '13px', marginBottom: '6px' }}>
                                  <strong>{el.rivale}</strong> deve totalizzare almeno {el.puntiRichiesti}{el.puntiRichiesti < el.puntiDisponibili ? '+' : ''} punti
                                </div>
                                {el.capBersaglio !== null && (
                                  <div style={{ fontSize: '13px', color: '#c0392b', fontWeight: '600' }}>
                                    {m.nome} non più di {el.capBersaglio} punti nello stesso arco
                                  </div>
                                )}
                              </div>
                            ))}
                          </>
                        )}
                      </div>
                    )
                  })()}
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

// ===== SETUP INIZIALE CON F2 =====
function SetupIniziale({ classifica, onSave, onBack }) {
  const [step, setStep] = useState(0)
  const [piloti, setPiloti] = useState([])
  const [costruttori, setCostruttori] = useState([])
  const [motoristiAttivo, setMotoristiAttivo] = useState(!!classifica.motoristi_attivo)
  const [motoristi, setMotoristi] = useState([])
  const [numeroGP, setNumeroGP] = useState(10)
  const [numeroSprint, setNumeroSprint] = useState(2)
  const [gp, setGp] = useState([])
  const [nomePilota, setNomePilota] = useState('')
  const [cognomePilota, setCognomePilota] = useState('')
  const [teamPilota, setTeamPilota] = useState('')
  const [motorePilota, setMotorePilota] = useState('')
  const [colorePilota, setColorePilota] = useState('#0066FF')
  const [fotoPilota, setFotoPilota] = useState(null)
  const [nomeGP, setNomeGP] = useState('')
  const [tipoWeekend, setTipoWeekend] = useState('standard')
  const [doubleHeader, setDoubleHeader] = useState(false)
const [weekendIdCorrente, setWeekendIdCorrente] = useState(null)
  const [tipoSpareggio, setTipoSpareggio] = useState('nessuno')
  const [formatoSprint, setFormatoSprint] = useState('f2') // solo per stile F2/F3: quale tabella punti sprint usare
  const fileInputRef = React.useRef();

  const aggiungiPilota = async () => {
    if (!nomePilota || !cognomePilota || !teamPilota) return
    let fotoUrl = null;
    if (fotoPilota) {
      // Upload su Supabase Storage (bucket: loghi-piloti)
      const nomeCompleto = `${nomePilota} ${cognomePilota}`;
      const fileName = `piloti/${Date.now()}_${nomeCompleto.replace(/\s+/g, '_')}`;
      const { data, error } = await supabase.storage.from('loghi-piloti').upload(fileName, fotoPilota, { upsert: true });
      if (!error) {
        const { data: urlData } = supabase.storage.from('loghi-piloti').getPublicUrl(fileName);
        fotoUrl = urlData.publicUrl;
      }
    }
    const nomeCompleto = `${nomePilota} ${cognomePilota}`;
    const teamEsistente = costruttori.find(c => c.nome === teamPilota);
    const motoreFinale = motoristiAttivo ? (teamEsistente ? (teamEsistente.motore || '') : motorePilota) : null;
    const nuovoPilota = { id: Date.now(), nome: nomeCompleto, nome_pilota: nomePilota, cognome_pilota: cognomePilota, team: teamPilota, colore: colorePilota, punti: 0, distacco: 0, attivo: true, foto: fotoUrl };
    setPiloti([...piloti, nuovoPilota]);
    if (!teamEsistente) {
      setCostruttori([...costruttori, { id: Date.now() + 1, nome: teamPilota, colore: colorePilota, punti: 0, distacco: 0, motore: motoreFinale }]);
      if (motoristiAttivo && motoreFinale && !motoristi.find(m => m.nome === motoreFinale)) {
        setMotoristi([...motoristi, { id: Date.now() + 2, nome: motoreFinale, colore: colorePilota, punti: 0, distacco: 0 }]);
      }
    }
    setNomePilota('');
    setCognomePilota('');
    setTeamPilota('');
    setMotorePilota('');
    setColorePilota('#0066FF');
    setFotoPilota(null);
  }

  const aggiungiGP = () => {
    if (!nomeGP) return
    const nuovoGP = { id: Date.now(), nome: nomeGP, tipo_weekend: tipoWeekend, completato: false, gare: [] }
    setGp([...gp, nuovoGP])
    setNomeGP('')
  }

  const confermaESalva = async () => {
    // Salva la classifica aggiornata su Supabase (standard o custom)
    const nuovaClassifica = { ...classifica, piloti, costruttori, motoristi, motoristi_attivo: motoristiAttivo, gp, numero_gp_stagione: numeroGP, numero_sprint_stagione: numeroSprint, tipo_spareggio: tipoSpareggio, formato_sprint: tipoSpareggio === 'f2f3' ? formatoSprint : null };
    if (classifica.isCustom) {
      // Aggiorna classifiche_custom
      await supabase.from('classifiche_custom').update(nuovaClassifica).eq('id', classifica.id);
    } else {
      // Aggiorna classifiche standard
      await supabase.from('classifiche').update(nuovaClassifica).eq('id', classifica.id);
    }
    onSave(nuovaClassifica);
  }

  return (
    <div style={{ padding: '40px', maxWidth: '800px', margin: '0 auto', background: 'white', borderRadius: '20px', maxHeight: '90vh', overflow: 'auto' }}>
      <div style={{ marginBottom: '30px' }}>
        <button onClick={step === 0 ? onBack : () => setStep(step - 1)} style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'none', border: 'none', color: '#007AFF', fontSize: '17px', fontWeight: 700, cursor: 'pointer', padding: 0 }}>
          ← Indietro
        </button>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '20px' }}>
          {[0, 1, 2].map(idx => <div key={idx} style={{ width: '12px', height: '12px', borderRadius: '50%', background: step === idx ? '#007AFF' : '#ddd' }} />)}
        </div>
      </div>

    {step === 0 && (
      <>
        <div>
          <h1 style={{ fontSize: '28px', marginBottom: '30px', textAlign: 'center' }}>Inserisci i piloti e i team in {classifica.nome}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '25px', padding: '15px', background: '#f8f9fa', borderRadius: '10px' }}>
            <input
              type="checkbox"
              id="motoristi-attivo"
              checked={motoristiAttivo}
              onChange={e => setMotoristiAttivo(e.target.checked)}
              style={{ width: '20px', height: '20px', cursor: 'pointer' }}
            />
            <label htmlFor="motoristi-attivo" style={{ fontWeight: '600', cursor: 'pointer' }}>
              Traccia anche la Classifica Motoristi
            </label>
          </div>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Nome</label>
              <input type="text" value={nomePilota} onChange={e => setNomePilota(e.target.value)} placeholder="es. Max" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '16px' }} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Cognome</label>
              <input type="text" value={cognomePilota} onChange={e => setCognomePilota(e.target.value)} placeholder="es. Verstappen" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '16px' }} />
            </div>
          </div>
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Team</label>
            <input type="text" value={teamPilota} onChange={e => setTeamPilota(e.target.value)} placeholder="es. Red Bull Racing" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '16px' }} />
          </div>
          {motoristiAttivo && (() => {
            const teamEsistente = costruttori.find(c => c.nome === teamPilota);
            return (
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Motorista</label>
                <input
                  type="text"
                  value={teamEsistente ? (teamEsistente.motore || '') : motorePilota}
                  onChange={e => setMotorePilota(e.target.value)}
                  disabled={!!teamEsistente}
                  placeholder="es. Mahindra Powertrain"
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '16px', background: teamEsistente ? '#f0f0f0' : 'white' }}
                />
                {teamEsistente && (
                  <div style={{ fontSize: '12px', color: '#888', marginTop: '6px' }}>
                    Motorista già assegnato al team "{teamEsistente.nome}"
                  </div>
                )}
              </div>
            )
          })()}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Colore Team</label>
            <input type="color" value={colorePilota} onChange={e => setColorePilota(e.target.value)} style={{ width: '100%', height: '50px', borderRadius: '8px', border: '1px solid #ddd', cursor: 'pointer' }} />
          </div>
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Foto Pilota (opzionale)</label>
            <div
              style={{
                width: '100%',
                height: '50px',
                border: '2px dashed #007AFF',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: fotoPilota ? 'none' : '#f8f9fa',
                cursor: 'pointer',
                position: 'relative',
                marginBottom: '10px',
                transition: 'border-color 0.2s',
                overflow: 'hidden'
              }}
              onClick={() => fileInputRef.current && fileInputRef.current.click()}
              onDragOver={e => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={e => {
                e.preventDefault();
                e.stopPropagation();
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  setFotoPilota(e.dataTransfer.files[0]);
                }
              }}
            >
              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                style={{ display: 'none' }}
                onChange={e => {
                  if (e.target.files && e.target.files[0]) setFotoPilota(e.target.files[0]);
                }}
              />
              {fotoPilota ? (
                <img src={URL.createObjectURL(fotoPilota)} alt="Anteprima" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '12px', display: 'block' }} />
              ) : (
                <span style={{ color: '#007AFF', fontWeight: 600, fontSize: '18px', textAlign: 'center', width: '100%' }}>
                  Clicca o trascina qui la foto
                </span>
              )}
            </div>
          </div>
          <button onClick={aggiungiPilota} style={{ width: '100%', padding: '15px', background: '#007AFF', color: 'white', border: 'none', borderRadius: '15px', fontSize: '18px', fontWeight: 'bold', cursor: 'pointer', marginBottom: '30px' }}>
            Aggiungi Pilota
          </button>
          <ul style={{ listStyle: 'none', padding: 0, marginTop: '10px' }}>
            {piloti.map((p, idx) => (
              <li key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                {p.foto ? <img src={p.foto} alt="Foto" style={{ width: 32, height: 32, borderRadius: 6, objectFit: 'cover', border: '1px solid #ccc' }} /> : <span style={{ width: 32, height: 32, display: 'inline-block', background: '#eee', borderRadius: 6, border: '1px solid #ccc', textAlign: 'center', lineHeight: '32px', color: '#bbb' }}>?</span>}
                <span style={{ fontWeight: 500 }}>{p.nome}</span> <span style={{ color: '#888' }}>({p.team}{(() => { const t = costruttori.find(c => c.nome === p.team); return t && t.motore ? ` – ${t.motore}` : ''; })()})</span>
              </li>
            ))}
          </ul>
        </div>


        {piloti.length > 0 && (
          <div style={{ marginBottom: '25px' }}>
            <h3 style={{ marginBottom: '15px', fontSize: '18px', borderBottom: '2px solid #f0f0f0', paddingBottom: '8px' }}>
              Piloti inseriti: {piloti.length}
            </h3>
            <div style={{ maxHeight: '300px', overflowY: 'auto', paddingRight: '5px' }}>
              {piloti.map((p) => (
                <div key={p.id} style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center', 
                  padding: '12px', 
                  background: '#f8f9fa', 
                  borderRadius: '12px', 
                  marginBottom: '10px',
                  border: '1px solid #eee'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                    <div style={{ 
                      width: '28px', 
                      height: '28px', 
                      borderRadius: '50%', 
                      background: p.colore, 
                      border: '2px solid white', 
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)' 
                    }}></div>
                    <div style={{ fontSize: '15px', color: '#333' }}>
                      <strong>{p.nome}</strong> <span style={{ opacity: 0.7, marginLeft: '5px' }}>({p.team})</span>
                    </div>
                  </div>

                  <button 
                    onClick={() => setPiloti(piloti.filter(item => item.id !== p.id))}
                    title="Rimuovi pilota"
                    style={{ 
                      background: 'none', 
                      color: 'red', 
                      border: 'none', 
                      borderRadius: '10%', 
                      width: '26px', 
                      height: '26px', 
                      cursor: 'pointer', 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      fontSize: '30px', 
                      fontWeight: 'bold',
                      transition: 'transform 0.1s active'
                    }}
                    onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.9)'}
                    onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

       <div style={{ marginBottom: '20px' }}>
  <label style={{ display: 'block', marginBottom: '12px', fontWeight: '600' }}>Regola di spareggio a parità di punti</label>
  <div style={{ display: 'grid', gap: '10px' }}>
    <button onClick={() => setTipoSpareggio('nessuno')} style={{ padding: '15px', background: tipoSpareggio === 'nessuno' ? '#007AFF' : 'white', color: tipoSpareggio === 'nessuno' ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
      <div style={{ fontWeight: 'bold' }}>Nessuna regola specifica</div>
    </button>
    <button onClick={() => setTipoSpareggio('f1')} style={{ padding: '15px', background: tipoSpareggio === 'f1' ? '#007AFF' : 'white', color: tipoSpareggio === 'f1' ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
      <div style={{ fontWeight: 'bold' }}>🏎️ Stile Formula 1</div>
      <div style={{ fontSize: '14px', opacity: 0.8 }}>Countback: più vittorie, poi più 2°, poi più 3°...</div>
    </button>
    <button onClick={() => setTipoSpareggio('fe')} style={{ padding: '15px', background: tipoSpareggio === 'fe' ? '#007AFF' : 'white', color: tipoSpareggio === 'fe' ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
      <div style={{ fontWeight: 'bold' }}>⚡️ Stile Formula E</div>
      <div style={{ fontSize: '14px', opacity: 0.8 }}>Countback come F1, poi pole position se ancora pari</div>
    </button>
    <button onClick={() => setTipoSpareggio('f2f3')} style={{ padding: '15px', background: tipoSpareggio === 'f2f3' ? '#007AFF' : 'white', color: tipoSpareggio === 'f2f3' ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
      <div style={{ fontWeight: 'bold' }}>🏁 Stile F2 / F3</div>
      <div style={{ fontSize: '14px', opacity: 0.8 }}>Priorità Feature Race, poi Sprint Race, poi countback</div>
    </button>
  </div>
</div>
{tipoSpareggio === 'f2f3' && (
  <div style={{ marginBottom: '20px' }}>
    <label style={{ display: 'block', marginBottom: '12px', fontWeight: '600' }}>Formato punti Sprint Race</label>
    <div style={{ display: 'grid', gap: '10px' }}>
      <button onClick={() => setFormatoSprint('f2')} style={{ padding: '15px', background: formatoSprint === 'f2' ? '#007AFF' : 'white', color: formatoSprint === 'f2' ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
        <div style={{ fontWeight: 'bold' }}>Formula 2</div>
        <div style={{ fontSize: '14px', opacity: 0.8 }}>Sprint: 10-8-6-5-4-3-2-1 (fino all'8° posto)</div>
      </button>
      <button onClick={() => setFormatoSprint('f3')} style={{ padding: '15px', background: formatoSprint === 'f3' ? '#007AFF' : 'white', color: formatoSprint === 'f3' ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
        <div style={{ fontWeight: 'bold' }}>Formula 3</div>
        <div style={{ fontSize: '14px', opacity: 0.8 }}>Sprint: 10-9-8-7-6-5-4-3-2-1 (fino al 10° posto)</div>
      </button>
    </div>
  </div>
)}
        <button 
          onClick={() => setStep(1)} 
          disabled={piloti.length === 0} 
          style={{ 
            width: '100%', 
            padding: '15px', 
            background: piloti.length > 0 ? '#34C759' : '#ccc', 
            color: 'white', 
            border: 'none', 
            borderRadius: '15px', 
            fontSize: '18px', 
            fontWeight: 'bold', 
            cursor: piloti.length > 0 ? 'pointer' : 'not-allowed',
            marginTop: '10px'
          }}
        >
          Avanti
        </button>
      </>
    )}
      {step === 1 && (
        <div>
          <h1 style={{ fontSize: '28px', marginBottom: '30px', textAlign: 'center' }}>Configurazione Stagione</h1>
          <div style={{ display: 'flex', gap: '20px', marginBottom: '40px', background: '#f0f0f0', padding: '30px', borderRadius: '15px' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: '12px', fontWeight: '600', textAlign: 'center' }}>Numero GP:</label>
              <input type="number" value={numeroGP || ''} onChange={(e) => setNumeroGP(e.target.value ? parseInt(e.target.value) : 0)} style={{ width: '100%', padding: '15px', borderRadius: '10px', border: 'none', fontSize: '24px', fontWeight: 'bold', textAlign: 'center' }} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: '12px', fontWeight: '600', textAlign: 'center' }}>Numero Sprint:</label>
              <input type="number" value={numeroSprint || ''} onChange={(e) => setNumeroSprint(e.target.value ? parseInt(e.target.value) : 0)} style={{ width: '100%', padding: '15px', borderRadius: '10px', border: 'none', fontSize: '24px', fontWeight: 'bold', textAlign: 'center' }} />
            </div>
          </div>
          <button onClick={() => setStep(2)} style={{ width: '100%', padding: '15px', background: '#007AFF', color: 'white', border: 'none', borderRadius: '15px', fontSize: '18px', fontWeight: 'bold', cursor: 'pointer' }}>Avanti</button>
        </div>
      )}

      {step === 2 && (
        <div>
          <h1 style={{ fontSize: '28px', marginBottom: '20px', textAlign: 'center' }}>Inserisci il calendario dei GP</h1>
          <p style={{ textAlign: 'center', color: '#FF9500', marginBottom: '30px', fontWeight: '600' }}>
            GP inseriti: {gp.length} / {numeroGP}
          </p>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Nome GP</label>
            <input 
              type="text" 
              value={nomeGP} 
              onChange={(e) => setNomeGP(e.target.value)} 
              placeholder="es. Bahrain" 
              style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '16px' }} 
            />
          </div>
<div style={{ marginBottom: '20px' }}>
  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
    <input 
      type="checkbox" 
      checked={doubleHeader} 
      onChange={(e) => setDoubleHeader(e.target.checked)} 
      style={{ width: '20px', height: '20px' }} 
    />
    <span style={{ fontWeight: '600' }}>È un Double Header (2 round separati, stesso weekend)</span>
  </label>
  <div style={{ fontSize: '13px', color: '#888', marginTop: '4px', marginLeft: '30px' }}>
    Es. Formula E: sabato e domenica come round indipendenti (pole e giro veloce separati)
  </div>
</div>
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '12px', fontWeight: '600' }}>Tipo Weekend:</label>
            <div style={{ display: 'grid', gap: '10px' }}>
              <button onClick={() => setTipoWeekend('standard')} style={{ padding: '15px', background: tipoWeekend === 'standard' ? '#007AFF' : 'white', color: tipoWeekend === 'standard' ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
                <div style={{ fontWeight: 'bold' }}>🏆 Weekend Standard</div>
              </button>
              <button onClick={() => setTipoWeekend('sprintF1')} style={{ padding: '15px', background: tipoWeekend === 'sprintF1' ? '#007AFF' : 'white', color: tipoWeekend === 'sprintF1' ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
                <div style={{ fontWeight: 'bold' }}>⚡️ Weekend Sprint F1</div>
              </button>
              <button onClick={() => setTipoWeekend('f2')} style={{ padding: '15px', background: tipoWeekend === 'f2' ? '#007AFF' : 'white', color: tipoWeekend === 'f2' ? 'white' : '#000', border: '2px solid #007AFF', borderRadius: '10px', cursor: 'pointer', textAlign: 'left' }}>
                <div style={{ fontWeight: 'bold' }}>🏎️ Weekend Formula 2</div>
              </button>
            </div>
          </div>

          <button 
            onClick={aggiungiGP} 
            disabled={gp.length >= numeroGP || !nomeGP} 
            style={{ 
              width: '100%', 
              padding: '15px', 
              background: gp.length < numeroGP && nomeGP ? '#007AFF' : '#ccc', 
              color: 'white', 
              border: 'none', 
              borderRadius: '15px', 
              fontSize: '18px', 
              fontWeight: 'bold', 
              cursor: gp.length < numeroGP && nomeGP ? 'pointer' : 'not-allowed', 
              marginBottom: '30px' 
            }}
          >
            Aggiungi GP
          </button>

          {gp.length > 0 && (
            <div style={{ marginBottom: '25px' }}>
              <h3 style={{ marginBottom: '10px', fontSize: '16px', color: '#666' }}>Calendario:</h3>
              <div style={{ maxHeight: '250px', overflowY: 'auto', paddingRight: '5px' }}>
                {gp.map((g, idx) => (
                  <div key={g.id} style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center', 
                    padding: '12px', 
                    background: '#f8f9fa', 
                    borderRadius: '10px', 
                    marginBottom: '8px',
                    border: '1px solid #eee'
                  }}>
                    <div style={{ fontSize: '15px' }}>
                      <strong style={{ color: '#007AFF', marginRight: '8px' }}>{idx + 1}.</strong> 
                      {g.nome} {g.tipo_weekend === 'sprintF1' ? '⚡️' : g.tipo_weekend === 'f2' ? '🏎️' : '🏆'}
                    </div>

                    <button 
                      onClick={() => setGp(gp.filter(item => item.id !== g.id))}
                      style={{ 
                        background: 'none', color: 'red', border: 'none', borderRadius: '10%', 
                        width: '26px', height: '26px', cursor: 'pointer', display: 'flex', 
                        alignItems: 'center', justifyContent: 'center', fontSize: '30px', fontWeight: 'bold'
                      }}
                    >✕</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button 
            onClick={confermaESalva} 
            disabled={gp.length < numeroGP} 
            style={{ 
              width: '100%', 
              padding: '15px', 
              background: gp.length === numeroGP ? '#34C759' : '#ccc', 
              color: 'white', 
              border: 'none', 
              borderRadius: '15px', 
              fontSize: '18px', 
              fontWeight: 'bold', 
              cursor: gp.length === numeroGP ? 'pointer' : 'not-allowed' 
            }}
          >
            Conferma e continua
          </button>
        </div>
      )}
    </div>
  );
}

// ===== MENU CLASSIFICHE =====
function ClassificheMenuView({ user, isMobile, onBack, onOpenClassifica }) {
    // ...existing code...
  const [classifiche, setClassifiche] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAltreClassifiche, setShowAltreClassifiche] = useState(false)
  const [modalitaElimina, setModalitaElimina] = useState(false)
  const [showNuova, setShowNuova] = useState(false)

  const isAdmin = user.ruolo === 'admin'

  useEffect(() => {
    document.title = "FWM - Classifiche"
  }, [])

  useEffect(() => { caricaClassifiche() }, [])

  const caricaClassifiche = async () => {
    try {
      // Carica sia classifiche standard che custom
      const { data: standard, error: err1 } = await supabase.from('classifiche').select('*').order('nome')
      const { data: custom, error: err2 } = await supabase.from('classifiche_custom').select('*').order('nome')
      let tutte = []
      if (!err1 && Array.isArray(standard)) tutte = tutte.concat(standard)
      if (!err2 && Array.isArray(custom)) tutte = tutte.concat(custom.map(c => ({ ...c, isCustom: true })))
      setClassifiche(tutte)
      setLoading(false)
    } catch (err) {
      setLoading(false)
    }
  }

  const eliminaClassifica = async (id) => {
    if (!confirm('Eliminare questa classifica? Questa azione non può essere annullata.')) return;
    // Recupera la classifica (standard o custom) per trovare le foto dei piloti
    let classifica = classifiche.find(c => c.id === id);
    if (!classifica) {
      // Prova a caricare da Supabase se non trovata localmente
      let { data } = await supabase.from('classifiche').select('*').eq('id', id);
      if (!data || data.length === 0) {
        let res = await supabase.from('classifiche_custom').select('*').eq('id', id);
        data = res.data && res.data.length > 0 ? res.data : null;
      }
      classifica = data && data.length > 0 ? data[0] : null;
    }
    // Cancella tutte le foto dei piloti dal bucket se presenti
    if (classifica && Array.isArray(classifica.piloti)) {
      for (const pilota of classifica.piloti) {
        if (pilota.foto && typeof pilota.foto === 'string') {
          // Estrai il path relativo dal publicUrl
          const match = pilota.foto.match(/loghi-piloti\/(.+)$/);
          if (match && match[1]) {
            await supabase.storage.from('loghi-piloti').remove([`piloti/${match[1]}`]);
          }
        }
      }
    }
    // Prova a eliminare sia da classifiche che da classifiche_custom
    const { error: errorStandard } = await supabase.from('classifiche').delete().eq('id', id);
    const { error: errorCustom } = await supabase.from('classifiche_custom').delete().eq('id', id);
    if (!errorStandard && !errorCustom) {
      setClassifiche(classifiche.filter(c => c.id !== id));
      setModalitaElimina(false);
      alert('✅ Classifica eliminata con successo!');
    } else if (!errorStandard && errorCustom) {
      setClassifiche(classifiche.filter(c => c.id !== id));
      setModalitaElimina(false);
      alert('✅ Classifica standard eliminata! (custom non trovata)');
    } else if (errorStandard && !errorCustom) {
      setClassifiche(classifiche.filter(c => c.id !== id));
      setModalitaElimina(false);
      alert('✅ Classifica custom eliminata! (standard non trovata)');
    } else {
      alert('❌ Errore durante l\'eliminazione');
    }
  }

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Caricamento...</div>

  // ...existing code...
  const formula1 = classifiche.find(c => c.nome === "Formula 1");
  const formulaE = classifiche.find(c => c.nome === "Formula E");

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: 'url(/sfondo-fwm.jpg)', backgroundSize: 'cover', backgroundPosition: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: isMobile ? '20px' : '40px' }}>
      <button className="page-back-button" onClick={onBack}>
        <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
        Indietro
      </button>
      <div style={{ position: 'absolute', top: isMobile ? 'calc(env(safe-area-inset-top, 0px) + 24px)' : '14px', left: isMobile ? '10px' : '20px', right: isMobile ? '10px' : '20px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', zIndex: 100 }}>
        {isAdmin && (
          <button
            className="classifica-header-toggle"
            onClick={() => {
              if (modalitaElimina) {
                setModalitaElimina(false);
                setShowAltreClassifiche(false);
              } else {
                setShowAltreClassifiche(true);
                setModalitaElimina(true);
              }
            }}
            style={{
              width: isMobile ? '38px' : '42px',
              height: isMobile ? '38px' : '42px',
              borderRadius: "50%",
              border: "none",
              background: modalitaElimina ? "#34C759" : "#FF3B30",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              boxShadow: modalitaElimina ? "0 4px 14px rgba(52,199,89,0.4)" : "0 4px 14px rgba(255,59,48,0.4)"
            }}
          >
            {modalitaElimina ? (
              <svg viewBox="0 0 24 24" width={isMobile ? "17" : "19"} height={isMobile ? "17" : "19"} fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7" />
              </svg>
            ) : (
              <img
                src={CestinoSVG}
                alt="Cestino"
                style={{
                  width: isMobile ? "16px" : "18px",
                  height: isMobile ? "16px" : "18px",
                  filter: "brightness(0) invert(1)"
                }}
              />
            )}
          </button>
        )}
      </div>
      <div className="classifica-select-wrap" style={{ padding: isMobile ? '0 16px' : 0 }}>
        <div className="classifica-hero-row">
          {formula1 && (
            <button className="classifica-hero-card" onClick={() => onOpenClassifica(formula1.id)}>
              Formula 1
            </button>
          )}
          {formulaE && (
            <button className="classifica-hero-card" onClick={() => onOpenClassifica(formulaE.id)}>
              Formula E
            </button>
          )}
        </div>

        <button
          className={`classifica-toggle-btn${showAltreClassifiche ? ' is-open' : ''}`}
          onClick={() => setShowAltreClassifiche(!showAltreClassifiche)}
        >
          {showAltreClassifiche ? 'Chiudi altre classifiche' : 'Altre classifiche'}
          <span className="classifica-toggle-chevron">▾</span>
        </button>

        {showAltreClassifiche && (
          <div className="classifica-list-panel">
            {classifiche.filter(c => c.nome !== "Formula 1" && c.nome !== "Formula E").map((c, idx) => (
              <button
                key={typeof c.id === 'object' ? JSON.stringify(c.id) : c.id || idx}
                className={`classifica-list-row${modalitaElimina ? ' is-disabled' : ''}`}
                onClick={() => !modalitaElimina && onOpenClassifica(c.id)}
              >
                <span className="classifica-list-name">{c.nome}</span>
                {modalitaElimina ? (
                  <span
                    className="classifica-delete-btn"
                    role="button"
                    aria-label="Elimina classifica"
                    onClick={(e) => { e.stopPropagation(); eliminaClassifica(c.id); }}
                  >
                    <img src={CestinoSVG} alt="" style={{ width: '14px', height: '14px', filter: 'brightness(0) invert(1)', opacity: 0.85 }} />
                  </span>
                ) : (
                  <span className="classifica-list-chevron">›</span>
                )}
              </button>
            ))}
            {isAdmin && !modalitaElimina && (
              <button className="classifica-add-row" onClick={() => setShowNuova(true)}>
                <span>+ Nuova classifica personalizzata</span>
              </button>
            )}
          </div>
        )}
      </div>
      {showNuova && <NuovaClassificaModal onClose={() => setShowNuova(false)} onSave={() => { caricaClassifiche(); setShowNuova(false) }} />}
    </div>
  )
}

function NuovaClassificaModal({ onClose, onSave }) {
  const [nome, setNome] = useState('')
  const handleSave = async (e) => {
    e.preventDefault()
    if (!nome.trim()) return
    const { error } = await supabase.from('classifiche_custom').insert([{ nome, piloti: [], gp: [], costruttori: [] }])
    if (!error) onSave()
  }
  return (
    <div className="modal-container">
      <div className="modal-card" style={{ width: '450px' }}>
        <div className="modal-header">
          <h2>Crea nuova classifica</h2>
          <button  onClick={onClose} style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
        </div>
        <form onSubmit={handleSave} className="modal-form">
          <div className="form-group">
            <label className="form-label">Nome classifica</label>
            <input type="text" value={nome} onChange={(e) => setNome(e.target.value)} className="form-input" placeholder="Es: Moto GP, Indycar..." required autoFocus />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-cancel" onClick={onClose}>Annulla</button>
            <button type="submit" className="btn-save">Salva</button>
          </div>
        </form>
      </div>
    </div>
  )
}

/// ===== HOME VIEW =====
function HomeView({ user, isMobile, onLogout, onOpenGestione, onOpenClassificheMainMenu, onOpenRitaglio, onOpenCalendario, onOpenDisponibilita, onOpenDisponibilitaMenu, onOpenVidaMenu, onOpenEventiMobile, notificheNonLetteCalendario, notificheNonLetteDisponibilita, mostraAvvisoArticoliCritici, onOpenPannelloFonti, onOpenNuovaSchermata }) {
  const [prossimoEvento, setProssimoEvento] = useState(null)
  
  useEffect(() => {
    if (isMobile) {
      caricaProssimoEvento()
    }
  }, [isMobile])
  
  async function caricaProssimoEvento() {
    try {
      const { data: eventi, error } = await supabase
        .from('eventi_calendario')
        .select('*')
        .order('data_inizio')
        .order('orario', { nullsFirst: false })
      
      if (!eventi || eventi.length === 0) {
        setProssimoEvento(null)
        return
      }
      
      const oggi = new Date()
      oggi.setHours(0, 0, 0, 0)
      
      const eventiFuturi = eventi.filter(evento => {
        const dataEvento = new Date(evento.data_inizio)
        return dataEvento >= oggi
      })
      
      if (eventiFuturi.length === 0) {
        setProssimoEvento(null)
        return
      }
      
      // Ordina per data e poi per orario
      const eventiOrdinati = eventiFuturi.sort((a, b) => {
        const dataA = new Date(a.data_inizio)
        const dataB = new Date(b.data_inizio)
        if (dataA.getTime() !== dataB.getTime()) {
          return dataA.getTime() - dataB.getTime()
        }
        // Se stessa data, ordina per orario
        if (!a.orario && !b.orario) return 0
        if (!a.orario) return 1
        if (!b.orario) return -1
        return a.orario.localeCompare(b.orario)
      })
      
      const prossimo = eventiOrdinati[0]
      const dataProssimo = new Date(prossimo.data_inizio)
      oggi.setHours(0, 0, 0, 0)
      dataProssimo.setHours(0, 0, 0, 0)
      const giorniMancanti = Math.floor((dataProssimo.getTime() - oggi.getTime()) / (1000 * 60 * 60 * 24))
      
      // Scansiona TUTTI gli eventi futuri per segnalare accrediti da gestire con urgenza
      // (stessa logica di ProssimoEvento.jsx: da_richiedere entro 90gg, richiesto entro 21gg)
      const accreditiUrgenti = eventiFuturi
        .map(ev => {
          const dataEv = new Date(ev.data_inizio)
          dataEv.setHours(0, 0, 0, 0)
          const giorniMancantiEv = Math.floor((dataEv.getTime() - oggi.getTime()) / (1000 * 60 * 60 * 24))
          return { ...ev, giorniMancantiEv }
        })
        .filter(ev => {
          // Il badge mobile mostra SEMPRE tutti gli accrediti da gestire,
          // indipendentemente dai giorni mancanti (soglie 90/21gg solo per le notifiche push)
          return ev.accredito_status === 'da_richiedere' || ev.accredito_status === 'richiesto'
        })
        .sort((a, b) => a.giorniMancantiEv - b.giorniMancantiEv)
      
      setProssimoEvento({
        ...prossimo,
        giorniMancanti,
        accreditiUrgenti
      })
      
    } catch (error) {
      console.error('Errore:', error)
      setProssimoEvento(null)
    }
  }
  
  useEffect(() => {
    document.title = "FWM Software - Home"
  }, [])
  
  return (
    <div className="home-container">
      <div className="home-header" style={{ display: isMobile ? 'none' : 'flex' }}>
        <div className="header-left">
          {user.ruolo === 'admin' && (
            <button className="btn-header" onClick={onOpenGestione}>
              <svg className="icon" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>
              </svg>
              Gestione
            </button>
          )}
        </div>
        <div className="header-right">
          <button className="btn-header" onClick={onLogout}>
            {user.nome_completo}
            <svg className="icon" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"/>
            </svg>
          </button>
        </div>
      </div>

      {/* PROSSIMO GP: resta in alto anche su mobile (non è nella tab bar) */}
      {isMobile && (
        <div style={{ padding: '10px 10px 0', marginTop: '15px' }}>
          <button className="btn-header" onClick={onOpenEventiMobile} style={{ position: 'relative', width: '100%' }}>
            <style>{`
              @keyframes pulseUrgenteAccreditoMobile {
                0% { opacity: 1; transform: scale(1); }
                50% { opacity: 0.6; transform: scale(1.15); }
                100% { opacity: 1; transform: scale(1); }
              }
            `}</style>
            {user.ruolo === 'admin' && prossimoEvento && prossimoEvento.accreditiUrgenti && prossimoEvento.accreditiUrgenti.length > 0 && (
              <div style={{
                position: 'absolute',
                top: '-4px',
                right: '-4px',
                background: '#FF3B30',
                color: '#FFF',
                borderRadius: '50%',
                width: '16px',
                height: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '10px',
                fontWeight: 'bold',
                animation: 'pulseUrgenteAccreditoMobile 1.3s ease-in-out infinite',
                zIndex: 2
              }}>
                {prossimoEvento.accreditiUrgenti.length}
              </div>
            )}
            {prossimoEvento ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', width: '100%', justifyContent: 'space-between' }}>
                <div style={{ fontSize: '14px', color: 'rgba(255, 255, 255, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: '12px' }}>▼</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#fff', opacity: 0.8, whiteSpace: 'nowrap' }}>
                    {prossimoEvento.giorniMancanti === 0 ? 'OGGI!' : 
                     prossimoEvento.giorniMancanti === 1 ? 'DOMANI!' : 
                     `Tra ${prossimoEvento.giorniMancanti} giorni`}
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#fff', whiteSpace: 'nowrap' }}>
                    {prossimoEvento.titolo}
                  </div>
                </div>
                <div style={{ fontSize: '14px', color: 'rgba(255, 255, 255, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: '12px' }}>▼</span>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', width: '100%', justifyContent: 'space-between' }}>
                <div style={{ fontSize: '14px', color: 'rgba(255, 255, 255, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: '12px' }}>▼</span>
                </div>
                <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#fff', whiteSpace: 'nowrap' }}>
                  📅 Eventi
                </div>
                <div style={{ fontSize: '14px', color: 'rgba(255, 255, 255, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: '12px' }}>▼</span>
                </div>
              </div>
            )}
          </button>
        </div>
      )}

      <div className="home-title" style={{ marginTop: (isMobile ? '14px' : '0px') }}>
        <h1 className="title-main">FWM Software</h1>
      </div>

      <div className="home-cards-wrapper" style={{ marginTop: isMobile ? '20px' : undefined, position: 'relative' }}>
        {!isMobile && (
          <div className="prossimo-evento-box">
            <ProssimoEvento user={user} />
          </div>
        )}
        {/* RIGA 1 - Classifiche + Ritaglio */}
        <div className="home-cards-row">
          <div className="home-card card-blue" onClick={onOpenClassificheMainMenu} style={{ cursor: 'pointer' }}>
            <div className="card-icon-wrapper">
              <img
                src={StatistichePNG}
                alt="Statistiche"
                style={{ width: "80px", height: "60px", filter: "brightness(0) invert(1)" }}
              />
            </div>
            <h3 className="card-title">CLASSIFICHE E STATISTICHE</h3>
          </div>

          <div className="home-card card-green" onClick={onOpenRitaglio} style={{ cursor: 'pointer' }}>
            <div className="card-icon-wrapper">
              <img
                src={FotoSVG}
                alt="Foto"
                style={{ width: "60px", height: "50px", filter: "brightness(0) invert(1)" }}
              />
            </div>
            <h3 className="card-title">EDITOR FOTO</h3>
            <p className="card-subtitle">Editor proprietario FWM<br />per modifica foto</p>
          </div>
        </div>

        {/* RIGA 2 - Disponibilità + Calendario */}
        <div className="home-cards-row">
          <div className="home-card card-purple" onClick={onOpenDisponibilitaMenu} style={{ cursor: 'pointer', position: 'relative' }}>
            {notificheNonLetteDisponibilita > 0 && (
              <div style={{
                position: 'absolute',
                top: '15px',
                right: '15px',
                background: '#FF3B30',
                color: 'white',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '14px',
                fontWeight: 'bold',
                boxShadow: '0 2px 8px rgba(255,59,48,0.4)',
                zIndex: 10
              }}>
                {notificheNonLetteDisponibilita}
              </div>
            )}
            {mostraAvvisoArticoliCritici && (
              <div style={{
                position: 'absolute',
                top: '15px',
                left: '15px',
                zIndex: 10
              }}>
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 2L1 21H23L12 2Z" fill="#FF3B30" stroke="#FF3B30" strokeWidth="2" strokeLinejoin="round"/>
                  <path d="M12 8V14" stroke="white" strokeWidth="2" strokeLinecap="round"/>
                  <circle cx="12" cy="17" r="1.5" fill="white"/>
                </svg>
              </div>
            )}
            <div className="card-icon-wrapper">
              <img
                src={DisponibilitàSVG}
                alt="Disponibilità"
                style={{ width: "70px", height: "60px", filter: "brightness(0) invert(1)" }}
              />
            </div>
            <h3 className="card-title">DISPONIBILITÀ</h3>
            <p className="card-subtitle">Segna la tua<br />disponibilità</p>
          </div>

          <div className="home-card card-yellow" onClick={onOpenCalendario} style={{ cursor: 'pointer', position: 'relative' }}>
            {notificheNonLetteCalendario > 0 && (
              <div style={{
                position: 'absolute',
                top: '15px',
                right: '15px',
                background: '#FF3B30',
                color: 'white',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '14px',
                fontWeight: 'bold',
                boxShadow: '0 2px 8px rgba(255,59,48,0.4)',
                zIndex: 10
              }}>
                {notificheNonLetteCalendario}
              </div>
            )}
            <div className="card-icon-wrapper">
              <img
                src={PressPNG}
                alt="Press"
                style={{ width: "58px", height: "60px", filter: "brightness(0) invert(1)" }}
              />
            </div>
            <h3 className="card-title">CALENDARIO ACCREDITI</h3>
            <p className="card-subtitle">Calendario eventi<br />e richiesta accrediti</p>
          </div>
        </div>

        {/* RIGA 3 - Card Rosse */}
        <div className="home-cards-row">
          <div 
            className="home-card card-red" 
            onClick={() => {
              console.log('Click su VIDA card');
              onOpenVidaMenu();
            }} 
            style={{ cursor: 'pointer' }}
          >
            <div className="card-icon-wrapper">
             <img src={VidaPNG} alt="Vida Logo" style={{ width: "60px", height: "60px", filter: "brightness(0) invert(1)", objectFit: "contain" }} />
            </div>
            <h3 className="card-title">PANNELLI VIDA</h3>
          </div>

          <div 
            className="home-card card-red" 
            onClick={onOpenPannelloFonti} 
            style={{ cursor: 'pointer' }}
          >
            <div className="card-icon-wrapper">
              <img src={VidaPNG} alt="Vida Logo" style={{ width: "60px", height: "60px", filter: "brightness(0) invert(1)", objectFit: "contain" }} />
            </div>
            <h3 className="card-title">PANNELLO FONTI</h3>
          </div>
        </div>
      </div>

      <div className="home-footer">
        <p className="version-text">Versione 2.0</p>
      </div>

      {/* FLOATING ACTION BUTTON in basso a destra */}
      <button
        onClick={onOpenNuovaSchermata}
        style={{
          position: 'fixed',
          bottom: isMobile ? 'calc(78px + env(safe-area-inset-bottom, 0px))' : '30px',
          right: '30px',
          width: isMobile ? '52px' : '60px',
          height: isMobile ? '52px' : '60px',
          borderRadius: '50%',
          background: 'rgba(0, 0, 0, 0.35)',
          border: '1px solid rgba(255, 255, 255, 0.25)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '28px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
          zIndex: 100,
          transition: 'transform 0.2s, box-shadow 0.2s'
        }}
        title="Apri guida funzioni"
        aria-label="Apri guida funzioni"
        onMouseEnter={(e) => {
          e.target.style.transform = 'scale(1.1)'
          e.target.style.boxShadow = '0 6px 16px rgba(0, 0, 0, 0.45)'
        }}
        onMouseLeave={(e) => {
          e.target.style.transform = 'scale(1)'
          e.target.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.35)'
        }}
      >
        <img
          src={InformazioniPNG}
          alt="Guida"
          style={{
            width: '100%',
            height: '100%',
            filter: 'brightness(0) saturate(100%) invert(89%) sepia(73%) saturate(1500%) hue-rotate(345deg) brightness(103%) contrast(104%)'
          }}
        />
      </button>
    </div>
  )
}

// ===== LOGIN =====
function LoginView({ username, setUsername, password, setPassword, showPassword, setShowPassword, loginError, loading, handleLogin }) {
  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="f1-icon">🏎️</div>
          <h1 className="login-title">FWM Software</h1>
          <p className="login-subtitle">Accedi al tuo account</p>
        </div>
        <form onSubmit={handleLogin} className="login-form">
          <div className="form-group">
            <label className="form-label"><svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>Username</label>
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="form-input" autoComplete="username" required />
          </div>
          <div className="form-group">
            <label className="form-label"><svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM9 6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9V6z"/></svg>Password</label>
            <div className="password-input-wrapper">
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} className="form-input" autoComplete="current-password" required />
              <button type="button" className="toggle-password" onClick={() => setShowPassword(!showPassword)}>{showPassword ? '👁️' : '👁️‍🗨️'}</button>
            </div>
          </div>
          {loginError && <div className="error-message">{loginError}</div>}
          <button type="submit" className="btn-login" disabled={loading}>{loading ? 'Accesso...' : 'Accedi'}</button>
        </form>
      </div>
    </div>
  )
}

function PasswordChangeView({ newPassword, setNewPassword, confirmPassword, setConfirmPassword, showNewPassword, setShowNewPassword, showConfirmPassword, setShowConfirmPassword, passwordError, handlePasswordChange }) {
  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="warning-icon">🔑</div>
          <h1 className="login-title">Cambio Password Obbligatorio</h1>
          <p className="login-subtitle">Per sicurezza, devi cambiare la password al primo accesso</p>
        </div>
        <form onSubmit={handlePasswordChange} className="login-form">
          <div className="form-group">
            <label className="form-label">Nuova Password</label>
            <div className="password-input-wrapper">
              <input type={showNewPassword ? 'text' : 'password'} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="form-input" placeholder="Minimo 8 caratteri" required />
              <button type="button" className="toggle-password" onClick={() => setShowNewPassword(!showNewPassword)}>{showNewPassword ? '👁️' : '👁️‍🗨️'}</button>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Conferma Password</label>
            <div className="password-input-wrapper">
              <input type={showConfirmPassword ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="form-input" placeholder="Ripeti la password" required />
              <button type="button" className="toggle-password" onClick={() => setShowConfirmPassword(!showConfirmPassword)}>{showConfirmPassword ? '👁️' : '👁️‍🗨️'}</button>
            </div>
          </div>
          {passwordError && <div className="error-message">{passwordError}</div>}
          <button type="submit" className="btn-login btn-green" disabled={newPassword.length < 8 || newPassword !== confirmPassword}>✅ Cambia e Continua</button>
        </form>
      </div>
    </div>
  )
}

// ==// ===== GESTIONE UTENTI =====
function GestioneUtentiView({ onClose, onOpenDispositiviNotifiche, currentUser, isMobile: isMobileProp }) {
  const [showImpostazioni, setShowImpostazioni] = useState(false);
  const [isMobile, setIsMobile] = useState(isMobileProp ?? (typeof window !== 'undefined' ? window.innerWidth <= 768 : false));
  React.useEffect(() => {
    if (isMobileProp !== undefined) { setIsMobile(isMobileProp); return; }
    function handleResize() {
      setIsMobile(window.innerWidth <= 768);
    }
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isMobileProp]);
  const [utenti, setUtenti] = useState([])
  const [loading, setLoading] = useState(true)
  const [showNuovo, setShowNuovo] = useState(false)
  const [editUtente, setEditUtente] = useState(null)
  const [permessiUtente, setPermessiUtente] = useState(null) // utente di cui si stanno modificando i permessi
  const [azioniUtente, setAzioniUtente] = useState(null) // utente di cui si sta mostrando il menu azioni

  // Elenco dei permessi speciali disponibili: per aggiungerne uno nuovo in futuro basta
  // aggiungere una riga qui, senza toccare il database (è già pronto a contenerne altri).
  const PERMESSI_DISPONIBILI = [
    { chiave: 'linee_guida', label: 'Gestire le linee guida viola (Editor Foto → Post Social)' },
      { chiave: 'note_grafiche', label: 'Scrivere note in editor foto' }
]

  const togglePermesso = async (utente, chiave) => {
    const permessiAttuali = utente.permessi_speciali || {}
    const nuoviPermessi = { ...permessiAttuali, [chiave]: !permessiAttuali[chiave] }
    const { error } = await supabase.from('utenti').update({ permessi_speciali: nuoviPermessi }).eq('id', utente.id)
    if (!error) {
      setPermessiUtente({ ...utente, permessi_speciali: nuoviPermessi })
      caricaUtenti()
    }
  }
  const [showCategorie, setShowCategorie] = useState(false)
  const [showTemplateArticoli, setShowTemplateArticoli] = useState(false)
  const [showGestioneRSS, setShowGestioneRSS] = useState(false);
  const [showMonitorUrl, setShowMonitorUrl] = useState(false);
  const [showStrumenti, setShowStrumenti] = useState(false);
  
  // Determina se l'utente corrente è admin
  const isAdmin = utenti.some(u => u.ruolo === 'admin');

  // Handler per aprire il modal MonitorUrl
  const onOpenMonitorUrl = () => setShowMonitorUrl(true);

  useEffect(() => {
    document.title = "FWM - Gestione Utenti"
  }, [])

  useEffect(() => { caricaUtenti() }, [])

  const caricaUtenti = async () => {
    try {
      const { data, error } = await supabase.from('utenti').select('*').order('username')
      if (!error && data) setUtenti(data)
      setLoading(false)
    } catch (err) {
      setLoading(false)
    }
  }

  const cambiaRuolo = async (utente) => {
    const nuovoRuolo = utente.ruolo === 'admin' ? 'redattore' : 'admin'
    const { error } = await supabase.from('utenti').update({ ruolo: nuovoRuolo }).eq('id', utente.id)
    if (!error) caricaUtenti()
  }

  const resetPassword = async (utente) => {
    if (!confirm(`Resettare la password di ${utente.username} a quella iniziale?`)) return
    const { error } = await supabase.from('utenti').update({ password: 'FWM2025APP!?!', deve_cambiare_password: true }).eq('id', utente.id)
    if (!error) caricaUtenti()
  }

  if (showNuovo) return <NuovoUtenteView onClose={() => setShowNuovo(false)} onSave={() => { caricaUtenti(); setShowNuovo(false) }} />
  if (editUtente) return <ModificaUtenteView utente={editUtente} onClose={() => setEditUtente(null)} onSave={() => { caricaUtenti(); setEditUtente(null) }} />
  if (showCategorie) return <GestioneCategorie onClose={() => setShowCategorie(false)} />
  if (showTemplateArticoli) return <GestioneTemplateArticoli onClose={() => setShowTemplateArticoli(false)} />

  return (
    <div className="gestione-container" style={isMobile ? { paddingTop: 'calc(env(safe-area-inset-top, 0px) + 56px)' } : {}}>
      {/* Il tasto Indietro sta FUORI da .gestione-header apposta: l'header
          ha backdrop-filter su mobile, e un antenato con backdrop-filter
          "intrappola" i figli position:fixed facendoli scorrere con lui
          invece di restare ancorati al viewport. */}
      <button className="page-back-button" onClick={onClose}>Indietro</button>
      <div className="gestione-header">
        <div className="gestione-navbar">
          <h1 className="gestione-title">Gestione Utenti</h1>
        </div>
        <div className="gestione-actions">
          <button className="btn-nuovo btn-nuovo-primary" onClick={() => setShowNuovo(true)}>
            <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5 11h-4v4h-2v-4H7v-2h4V7h2v4h4v2z"/></svg>
            Nuovo utente
          </button>
          {isMobile ? (
            <button className="btn-nuovo btn-nuovo-secondary" onClick={() => setShowStrumenti(true)}>
              <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 8a2 2 0 100-4 2 2 0 000 4zm0 6a2 2 0 100-4 2 2 0 000 4zm0 6a2 2 0 100-4 2 2 0 000 4z"/></svg>
              Strumenti
            </button>
          ) : (
            /* Desktop: le voci di "Strumenti" escono direttamente in testata,
               affiancate, invece di stare dentro un elenco a comparsa —
               c'è spazio per mostrarle tutte senza bisogno di nasconderle. */
            <>
              <button className="btn-nuovo btn-nuovo-tool" onClick={() => setShowImpostazioni(true)} style={{ background: 'rgba(120,120,128,0.12)', color: '#333' }}>
                <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M19.14,12.94a7.07,7.07,0,0,0,0-1.88l2.11-1.65a.5.5,0,0,0,.12-.63l-2-3.46a.5.5,0,0,0-.61-.22l-2.49,1a6.93,6.93,0,0,0-1.62-.94l-.38-2.65A.5.5,0,0,0,13,2h-4a.5.5,0,0,0-.5.42l-.38,2.65a6.93,6.93,0,0,0-1.62.94l-2.49-1a.5.5,0,0,0-.61.22l-2,3.46a.5.5,0,0,0,.12.63l2.11,1.65a7.07,7.07,0,0,0,0,1.88L2.37,14.59a.5.5,0,0,0-.12.63l2,3.46a.5.5,0,0,0,.61.22l2.49-1a6.93,6.93,0,0,0,1.62.94l.38,2.65A.5.5,0,0,0,9,22h4a.5.5,0,0,0,.5-.42l.38-2.65a6.93,6.93,0,0,0,1.62-.94l2.49,1a.5.5,0,0,0,.61-.22l2-3.46a.5.5,0,0,0-.12-.63ZM12,15.5A3.5,3.5,0,1,1,15.5,12,3.5,3.5,0,0,1,12,15.5Z"/></svg>
                Impostazioni
              </button>
              <button className="btn-nuovo btn-nuovo-tool" onClick={() => setShowCategorie(true)} style={{ background: 'rgba(10,132,255,0.12)', color: '#0A84FF' }}>
                <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/></svg>
                Categorie
              </button>
              <button className="btn-nuovo btn-nuovo-tool" onClick={() => setShowTemplateArticoli(true)} style={{ background: 'rgba(255,149,0,0.12)', color: '#FF9500' }}>
                <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>
                Template articoli
              </button>
              {isAdmin && (
                <button className="btn-nuovo btn-nuovo-tool" onClick={() => setShowGestioneRSS(true)} style={{ background: 'rgba(191,90,242,0.12)', color: '#BF5AF2' }}>
                  <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3A2 2 0 0 1 21 5v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14zm0 2H5v14h14V5zm-7 2a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4zm0 6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1h4z"/></svg>
                  Gestisci RSS
                </button>
              )}
              {isAdmin && (
                <button className="btn-nuovo btn-nuovo-tool" onClick={onOpenMonitorUrl} style={{ background: 'rgba(191,90,242,0.12)', color: '#BF5AF2' }}>
                  <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/></svg>
                  Link Web
                </button>
              )}
              <button className="btn-nuovo btn-nuovo-tool" onClick={() => window.dispatchEvent(new Event('fwm:novita'))} style={{ background: 'rgba(255,45,85,0.12)', color: '#FF2D55' }}>
                <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M18 11v2h4v-2h-4zm-2 6.61c.96.71 2.21 1.65 3.2 2.39.4-.53.8-1.07 1.2-1.6-.99-.74-2.24-1.68-3.2-2.4-.4.54-.8 1.08-1.2 1.61zM20.4 5.6c-.4-.53-.8-1.07-1.2-1.6-.99.74-2.24 1.68-3.2 2.4.4.53.8 1.07 1.2 1.6.96-.72 2.21-1.65 3.2-2.4zM4 9c-1.1 0-2 .9-2 2v2c0 1.1.9 2 2 2h1v4h2v-4h1l5 3V6L8 9H4zm11.5 3c0-1.33-.58-2.53-1.5-3.35v6.69c.92-.81 1.5-2.01 1.5-3.34z"/></svg>
                Novità
              </button>
            </>
          )}
        </div>
      </div>
      {showGestioneRSS && <GestioneRSSModal onClose={() => setShowGestioneRSS(false)} />}
      {showStrumenti && (
        <div className="modal-container" onClick={() => setShowStrumenti(false)}>
          <div className="modal-card sheet-list-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Strumenti</h2>
              <button  onClick={() => setShowStrumenti(false)} style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
            </div>
            <div className="sheet-list">
              <button className="sheet-list-item" onClick={() => { setShowStrumenti(false); setShowImpostazioni(true) }}>
                <span className="sheet-list-icon" style={{ background: 'rgba(120,120,128,0.16)', color: 'var(--glass-text-secondary, #666)' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M19.14,12.94a7.07,7.07,0,0,0,0-1.88l2.11-1.65a.5.5,0,0,0,.12-.63l-2-3.46a.5.5,0,0,0-.61-.22l-2.49,1a6.93,6.93,0,0,0-1.62-.94l-.38-2.65A.5.5,0,0,0,13,2h-4a.5.5,0,0,0-.5.42l-.38,2.65a6.93,6.93,0,0,0-1.62.94l-2.49-1a.5.5,0,0,0-.61.22l-2,3.46a.5.5,0,0,0,.12.63l2.11,1.65a7.07,7.07,0,0,0,0,1.88L2.37,14.59a.5.5,0,0,0-.12.63l2,3.46a.5.5,0,0,0,.61.22l2.49-1a6.93,6.93,0,0,0,1.62.94l.38,2.65A.5.5,0,0,0,9,22h4a.5.5,0,0,0,.5-.42l.38-2.65a6.93,6.93,0,0,0,1.62-.94l2.49,1a.5.5,0,0,0,.61-.22l2-3.46a.5.5,0,0,0-.12-.63ZM12,15.5A3.5,3.5,0,1,1,15.5,12,3.5,3.5,0,0,1,12,15.5Z"/></svg>
                </span>
                <span className="sheet-list-label">Impostazioni</span>
                <svg className="sheet-list-chevron" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M9 6l6 6-6 6"/></svg>
              </button>
              <button className="sheet-list-item" onClick={() => { setShowStrumenti(false); setShowCategorie(true) }}>
                <span className="sheet-list-icon" style={{ background: 'rgba(10,132,255,0.14)', color: 'var(--glass-accent-blue, #0A84FF)' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/></svg>
                </span>
                <span className="sheet-list-label">Categorie</span>
                <svg className="sheet-list-chevron" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M9 6l6 6-6 6"/></svg>
              </button>
              <button className="sheet-list-item" onClick={() => { setShowStrumenti(false); setShowTemplateArticoli(true) }}>
                <span className="sheet-list-icon" style={{ background: 'rgba(255,149,0,0.14)', color: 'var(--glass-accent-orange, #FF9F0A)' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>
                </span>
                <span className="sheet-list-label">Template articoli</span>
                <svg className="sheet-list-chevron" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M9 6l6 6-6 6"/></svg>
              </button>
              {isAdmin && (
                <button className="sheet-list-item" onClick={() => { setShowStrumenti(false); setShowGestioneRSS(true) }}>
                  <span className="sheet-list-icon" style={{ background: 'rgba(191,90,242,0.14)', color: 'var(--glass-accent-purple, #BF5AF2)' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3A2 2 0 0 1 21 5v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14zm0 2H5v14h14V5zm-7 2a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4zm0 6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1h4z"/></svg>
                  </span>
                  <span className="sheet-list-label">Gestisci RSS</span>
                  <svg className="sheet-list-chevron" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M9 6l6 6-6 6"/></svg>
                </button>
              )}
              {isAdmin && (
                <button className="sheet-list-item" onClick={() => { setShowStrumenti(false); onOpenMonitorUrl() }}>
                  <span className="sheet-list-icon" style={{ background: 'rgba(191,90,242,0.14)', color: 'var(--glass-accent-purple, #BF5AF2)' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/></svg>
                  </span>
                  <span className="sheet-list-label">Link Web</span>
                  <svg className="sheet-list-chevron" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M9 6l6 6-6 6"/></svg>
                </button>
              )}
              <button className="sheet-list-item" onClick={() => { setShowStrumenti(false); window.dispatchEvent(new Event('fwm:novita')) }}>
                <span className="sheet-list-icon" style={{ background: 'rgba(255,45,85,0.14)', color: '#FF2D55' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M18 11v2h4v-2h-4zm-2 6.61c.96.71 2.21 1.65 3.2 2.39.4-.53.8-1.07 1.2-1.6-.99-.74-2.24-1.68-3.2-2.4-.4.54-.8 1.08-1.2 1.61zM20.4 5.6c-.4-.53-.8-1.07-1.2-1.6-.99.74-2.24 1.68-3.2 2.4.4.53.8 1.07 1.2 1.6.96-.72 2.21-1.65 3.2-2.4zM4 9c-1.1 0-2 .9-2 2v2c0 1.1.9 2 2 2h1v4h2v-4h1l5 3V6L8 9H4zm11.5 3c0-1.33-.58-2.53-1.5-3.35v6.69c.92-.81 1.5-2.01 1.5-3.34z"/></svg>
                </span>
                <span className="sheet-list-label">Novità</span>
                <svg className="sheet-list-chevron" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M9 6l6 6-6 6"/></svg>
              </button>
            </div>
          </div>
        </div>
      )}
            {showImpostazioni && (
              <div className="modal-container" style={{ zIndex: 99999 }}>
                <div className="modal-card" style={{ maxWidth: 420, position: 'relative' }}>
                  <div className="modal-header">
                    <h2>Impostazioni</h2>
                    <button  onClick={() => setShowImpostazioni(false)} style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }} title="Chiudi">✕</button>
                  </div>
                  <div className="modal-form" style={{ gap: 24 }}>
                    {/* Bottone DEBUG Player ID OneSignal */}
                    <button
                      style={{ width: '100%', background: '#FF3B30', color: 'white', border: 'none', borderRadius: 12, padding: '14px 24px', fontWeight: 'bold', fontSize: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.12)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                      onClick={async () => {
                        try {
                          if (window.OneSignal) {
                            console.log('[DEBUG ONESIGNAL] OneSignal:', window.OneSignal);
                            if (typeof window.OneSignal.getUserId === 'function') {
                              const playerId = await window.OneSignal.getUserId();
                              if (playerId) {
                                alert('Player ID OneSignal: ' + playerId);
                              } else {
                                alert('Player ID non disponibile. Probabile che l\'utente non sia ancora registrato alle notifiche.');
                              }
                            } else {
                              alert('window.OneSignal.getUserId non è una funzione. SDK non caricato correttamente.');
                            }
                          } else {
                            alert('OneSignal non inizializzato (window.OneSignal mancante)');
                          }
                        } catch (err) {
                          alert('Errore OneSignal: ' + err);
                          console.error('[DEBUG ONESIGNAL] Errore:', err);
                        }
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="white" width="24" height="24"><circle cx="12" cy="12" r="10"/><text x="12" y="16" textAnchor="middle" fontSize="10" fill="#fff">DEBUG</text></svg>
                      DEBUG Player ID OneSignal
                    </button>
                  </div>
                </div>
              </div>
            )}
      <div className="divider"></div>
      <div className="gestione-content">
        {loading ? <div className="loading">Caricamento...</div> : (
          <div className="utenti-list">
            {utenti.map(utente => (
              <div key={utente.id} className="utente-row">
                <div className="utente-info">
                  <svg className="utente-icon" viewBox="0 0 24 24" fill="#007AFF"><circle cx="12" cy="8" r="4"/><path d="M12 14c-6 0-8 3-8 5v1h16v-1c0-2-2-5-8-5z"/></svg>
                  <div>
                    <div className="utente-nome">{utente.nome_completo}</div>
                    <div className="utente-username">@{utente.username}</div>
                  </div>
                </div>
                <div className="utente-ruolo">{utente.ruolo === 'admin' ? '🔑 Admin' : '✏️ Redattore'}</div>
                <div className="utente-password">
                  {utente.deve_cambiare_password ? (
                    <><svg className="status-icon" viewBox="0 0 24 24" fill="#FF9500"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>Password da cambiare</>
                  ) : (
                    <><svg className="status-icon" viewBox="0 0 24 24" fill="#34C759"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>Password impostata</>
                  )}
                </div>
                <div className="utente-actions">
                  <button className="btn-action btn-green" onClick={() => setEditUtente(utente)}><svg className="icon-small" viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>Modifica</button>
                  <button className="btn-more" onClick={() => setAzioniUtente(utente)} title="Altre azioni" aria-label="Altre azioni">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {azioniUtente && (
          <div className="modal-container" onClick={() => setAzioniUtente(null)}>
            <div className="modal-card sheet-list-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 style={{ fontSize: 18 }}>{azioniUtente.nome_completo}</h2>
                <button  onClick={() => setAzioniUtente(null)} style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
              </div>
              <div className="sheet-list">
                <button className="sheet-list-item" onClick={() => { cambiaRuolo(azioniUtente); setAzioniUtente(null) }}>
                  <span className="sheet-list-icon" style={{ background: 'rgba(10,132,255,0.14)', color: 'var(--glass-accent-blue, #0A84FF)' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/></svg>
                  </span>
                  <span className="sheet-list-label">Cambia ruolo</span>
                  <svg className="sheet-list-chevron" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M9 6l6 6-6 6"/></svg>
                </button>
                <button className="sheet-list-item" onClick={() => { resetPassword(azioniUtente); setAzioniUtente(null) }}>
                  <span className="sheet-list-icon" style={{ background: 'rgba(255,159,10,0.14)', color: 'var(--glass-accent-orange, #FF9F0A)' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM9 6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9V6z"/></svg>
                  </span>
                  <span className="sheet-list-label">Reset password</span>
                  <svg className="sheet-list-chevron" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M9 6l6 6-6 6"/></svg>
                </button>
                <button className="sheet-list-item" onClick={() => { setPermessiUtente(azioniUtente); setAzioniUtente(null) }}>
                  <span className="sheet-list-icon" style={{ background: 'rgba(191,90,242,0.14)', color: 'var(--glass-accent-purple, #BF5AF2)' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 17a2 2 0 100-4 2 2 0 000 4zm6-9h-1V6a5 5 0 00-10 0v2H6a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V10a2 2 0 00-2-2zM9 6a3 3 0 016 0v2H9z"/></svg>
                  </span>
                  <span className="sheet-list-label">Permessi speciali</span>
                  <svg className="sheet-list-chevron" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M9 6l6 6-6 6"/></svg>
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Modal MonitorUrl SOLO qui, non duplicato altrove */}
        {showMonitorUrl && <MonitorUrlModal userId={currentUser?.id} onClose={() => setShowMonitorUrl(false)} />}

        {/* Modale permessi speciali */}
        {permessiUtente && (
          <div className="modal-container" style={{ zIndex: 99999 }}>
            <div className="modal-card" style={{ maxWidth: 440 }}>
              <div className="modal-header">
                <h2 style={{ margin: 0, fontSize: '20px' }}>Permessi speciali</h2>
                <button  onClick={() => setPermessiUtente(null)} style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
              </div>
              <div className="modal-form">
              <p style={{ color: 'var(--glass-text-secondary, #666)', fontSize: '14px', marginTop: 0, marginBottom: '4px' }}>
                Per <strong>{permessiUtente.nome_completo}</strong> (@{permessiUtente.username})
              </p>
              {permessiUtente.ruolo === 'admin' && (
                <div style={{ background: 'rgba(255, 159, 10, 0.14)', border: '0.5px solid rgba(255, 159, 10, 0.35)', borderRadius: 'var(--glass-radius-sm, 14px)', padding: '12px', marginBottom: '14px', fontSize: '13px', color: '#8a5200' }}>
                  ⭐ Questo utente è <strong>admin</strong>: ha già accesso a tutto automaticamente, indipendentemente dalle spunte qui sotto.
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {PERMESSI_DISPONIBILI.map((p) => {
                  const isAdmin = permessiUtente.ruolo === 'admin'
                  return isAdmin ? (
                    <div key={p.chiave} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', background: 'rgba(120,120,128,0.1)', borderRadius: 'var(--glass-radius-sm, 14px)', opacity: 0.7 }}>
                      <span style={{ fontSize: '18px' }}>✅</span>
                      <span style={{ fontSize: '14px', fontWeight: '600' }}>{p.label} <span style={{ fontWeight: '400', color: '#888' }}>(sempre attivo, admin)</span></span>
                    </div>
                  ) : (
                    <label key={p.chiave} style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', padding: '12px', background: 'rgba(120,120,128,0.08)', borderRadius: 'var(--glass-radius-sm, 14px)' }}>
                      <input
                        type="checkbox"
                        checked={!!(permessiUtente.permessi_speciali && permessiUtente.permessi_speciali[p.chiave])}
                        onChange={() => togglePermesso(permessiUtente, p.chiave)}
                        style={{ width: '20px', height: '20px', accentColor: 'var(--glass-accent-blue, #0A84FF)' }}
                      />
                      <span style={{ fontSize: '14px', fontWeight: '600' }}>{p.label}</span>
                    </label>
                  )
                })}
              </div>
              <p style={{ fontSize: '12px', color: 'var(--glass-text-secondary, #999)', marginTop: '18px' }}>
                Nota: se l'utente ha già una sessione aperta, deve rifare il login per vedere il nuovo permesso attivo.
              </p>
              </div>
            </div>
          </div>
        )}
      </div>
      
      </div>
    
  )
}

function NuovoUtenteView({ onClose, onSave }) {
  const [nomeCompleto, setNomeCompleto] = useState('')
  const [username, setUsername] = useState('')
  const [ruolo, setRuolo] = useState('redattore')
  const [error, setError] = useState('')

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    if (!nomeCompleto || !username) {
      setError('Compila tutti i campi')
      return
    }
    try {
      const { error: insertError } = await supabase.from('utenti').insert([{ nome_completo: nomeCompleto, username: username, password: 'FWM2025APP!?!', ruolo: ruolo, deve_cambiare_password: true }])
      if (insertError) {
        setError('Errore: username già esistente')
        return
      }
      onSave()
    } catch (err) {
      setError('Errore durante il salvataggio')
    }
  }

  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
  return (
    <div className="modal-container">
      <div className="modal-card">
        <div className="modal-header" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <h2 style={{ flex: 1, textAlign: isMobile ? 'center' : 'left', margin: 0 }}>Nuovo Utente</h2>
          <button onClick={onClose} aria-label="Chiudi" style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
        </div>
        <form onSubmit={handleSave} className="modal-form">
          <div className="form-group">
            <label className="form-label">Nome Completo</label>
            <input type="text" value={nomeCompleto} onChange={(e) => setNomeCompleto(e.target.value)} className="form-input" required />
          </div>
          <div className="form-group">
            <label className="form-label">Username</label>
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="form-input" required />
          </div>
          <div className="form-group">
            <label className="form-label">Ruolo</label>
            <select value={ruolo} onChange={(e) => setRuolo(e.target.value)} className="form-input">
              <option value="redattore">Redattore</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          {error && <div className="error-message">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn-cancel" onClick={onClose}>Annulla</button>
            <button type="submit" className="btn-save">Salva</button>
          </div>
        </form>
      </div>
    </div>
  )
}

function ModificaUtenteView({ utente, onClose, onSave }) {
  const [nomeCompleto, setNomeCompleto] = useState(utente.nome_completo)
  const [username, setUsername] = useState(utente.username)
  const [error, setError] = useState('')

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    if (!nomeCompleto || !username) {
      setError('Compila tutti i campi')
      return
    }
    try {
      const { error: updateError } = await supabase.from('utenti').update({ nome_completo: nomeCompleto, username: username }).eq('id', utente.id)
      if (updateError) {
        setError('Errore durante il salvataggio')
        return
      }
      onSave()
    } catch (err) {
      setError('Errore durante il salvataggio')
    }
  }

  return (
    <div className="modal-container">
      <div className="modal-card">
        <div className="modal-header">
          <h2>Modifica Utente</h2>
          <button  onClick={onClose} style={{ background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
        </div>
        <form onSubmit={handleSave} className="modal-form">
          <div className="form-group">
            <label className="form-label">Nome Completo</label>
            <input type="text" value={nomeCompleto} onChange={(e) => setNomeCompleto(e.target.value)} className="form-input" required />
          </div>
          <div className="form-group">
            <label className="form-label">Username</label>
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="form-input" required />
          </div>
          {error && <div className="error-message">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn-cancel" onClick={onClose}>Annulla</button>
            <button type="submit" className="btn-save">Salva</button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ===== CLASSIFICHE MAIN MENU =====
function ClassificheMainMenuView({ user, isMobile, onBack, onOpenClassificheMenu, onOpenNuovaPagina, onOpenOrdinaTabellaClassifica, onOpenStatistiche }) {
  console.log('📱 ClassificheMainMenuView - isMobile ricevuto:', isMobile)
  const backBtnTop = isMobile ? 40 : 20;
  return (
    <div className={isMobile ? 'classifiche-mobile-compact' : ''} style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundImage: 'url(/sfondo-fwm.jpg)',
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: isMobile ? 'flex-start' : 'center',
      padding: isMobile ? '16px' : '40px',
      minHeight: '100vh',
      overflowY: 'auto',
      WebkitOverflowScrolling: 'touch',
      paddingBottom: isMobile ? 'calc(100px + env(safe-area-inset-bottom, 0px))' : '40px'
    }}>
      <button className="page-back-button" onClick={onBack}>
        <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
        Indietro
      </button>
      {isMobile && (
        <style>{`
          .classifiche-mobile-compact .home-card {
            width: 100% !important;
            max-width: 100% !important;
            flex: 1 1 0 !important;
            min-height: 0 !important;
            padding: 14px !important;
            gap: 8px !important;
          }
          .classifiche-mobile-compact .card-icon-wrapper {
            width: 56px !important;
            height: 56px !important;
          }
          .classifiche-mobile-compact .card-icon-wrapper img {
            width: 32px !important;
            height: 28px !important;
          }
          .classifiche-mobile-compact .card-title {
            font-size: 15px !important;
          }
          .classifiche-mobile-compact .card-subtitle {
            font-size: 11px !important;
          }
        `}</style>
      )}
      {/* Cards row */}
      <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? '10px' : '40px', justifyContent: 'center', flexWrap: isMobile ? 'nowrap' : 'wrap', marginBottom: isMobile ? '10px' : '40px', marginTop: isMobile ? 'calc(env(safe-area-inset-top, 0px) + 90px)' : '55px', width: isMobile ? '100%' : 'auto', flex: isMobile ? 1 : 'unset', minHeight: 0 }}>
        <div className="home-card card-blue" onClick={onOpenClassificheMenu} style={{ cursor: 'pointer', width: isMobile ? '296px' : '300px', minWidth: isMobile ? '296px' : '300px' }}>
          <div className="card-icon-wrapper">
            <img src={CoppaSVG} alt="Classifiche" style={{ width: "80px", height: "60px", filter: "brightness(0) invert(1)" }} />
          </div>
          <h3 className="card-title">CLASSIFICHE</h3>
          <p className="card-subtitle">
            {user.ruolo === 'admin' ? 'Gestisci campionati\ne classifiche' : 'Visualizza\nclassifiche'}
          </p>
        </div>

        {/* DESKTOP VERSION */}
        <div className="home-card card-blue" onClick={onOpenNuovaPagina} style={{ cursor: 'pointer', width: '300px', display: !isMobile ? 'flex' : 'none' }}>
          <div className="card-icon-wrapper">
            <img
              src={PenaltypointSVG}
              alt="Penalty Points"
              style={{ width: "94px", height: "74px", filter: "brightness(0) invert(1)" }}
            />
          </div>
          <h3 className="card-title">PENALTY POINTS</h3>
          <p className="card-subtitle">Gestisci i punti<br />penalità</p>
        </div>

        {/* MOBILE VERSION */}
        <div className="home-card card-blue" onClick={onOpenNuovaPagina} style={{ cursor: 'pointer', width: '296px', minWidth: '296px', display: isMobile ? 'flex' : 'none' }} onMouseEnter={() => console.log('📱 MOBILE CARD VISIBILE, isMobile=', isMobile)}>
          <div className="card-icon-wrapper" style={{ width: "150px", height: "150px" }}>
            <img
              src={PenaltypointSVG}
              alt="Penalty Points"
              style={{ width: "150px", height: "130px", filter: "brightness(0) invert(1)" }}
              onLoad={() => console.log('📱 MOBILE card renderizzata con dimensioni 150x130px, isMobile=', isMobile)}
            />
          </div>
          <h3 className="card-title">PENALTY POINTS</h3>
          <p className="card-subtitle">Gestisci i punti<br />penalità</p>
        </div>
      </div>

      {/* Cards row 2 - Ordina Tabella e Statistiche */}
      <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? '10px' : '40px', justifyContent: 'center', flexWrap: isMobile ? 'nowrap' : 'wrap', width: isMobile ? '100%' : 'auto', flex: isMobile ? 1 : 'unset', minHeight: 0 }}>
        <div className="home-card card-blue" onClick={() => onOpenOrdinaTabellaClassifica()} style={{ cursor: 'pointer', width: isMobile ? '296px' : '300px', minWidth: isMobile ? '296px' : '300px' }}>
          <div className="card-icon-wrapper">
            <img src={ClassificaHTML} alt="Tabella HTML" style={{ width: "80px", height: "60px", filter: "brightness(0) invert(1)" }} />
          </div>
          <h3 className="card-title">TABELLA HTML</h3>
          <p className="card-subtitle">Ordina tabelle<br />classifiche HTML</p>
        </div>

        <div className="home-card card-blue" onClick={() => onOpenStatistiche()} style={{ cursor: 'pointer', width: isMobile ? '296px' : '300px', minWidth: isMobile ? '296px' : '300px' }}>
          <div className="card-icon-wrapper">
            <img src={StatisticheSVG} alt="Statistiche" style={{ width: "80px", height: "60px", filter: "brightness(0) invert(1)", strokeWidth: "8px" }} />
          </div>
          <h3 className="card-title">STATISTICHE</h3>
          <p className="card-subtitle">Visualizza<br />statistiche</p>
        </div>
      </div>
    </div>
  )
}

// ===== PENALTY POINTS VIEW =====
function NuovaPaginaView({ onClose, user, isMobile }) {
      // Recupera user da sessionStorage se non passato come prop
      let userLocal = user;
      if (!userLocal) {
        try {
          const userStr = sessionStorage.getItem('user');
          if (userStr) userLocal = JSON.parse(userStr);
        } catch (e) { userLocal = null; }
      }
      console.log('[DEBUG PENALTY MAIN VIEW]', { user, userLocal });
    // Funzione per eliminare un'infrazione
    const eliminaInfrazione = async (infrazioneId, pilotaId, campionatoId) => {
      if (!window.confirm('Sei sicuro di voler eliminare questa infrazione?')) return;
      try {
        await supabase.from('infrazioni').delete().eq('id', infrazioneId);
        // Aggiorna lo stato locale
        const key = `${campionatoId}_${pilotaId}`;
        setPenaltyDetails(prev => {
          const updated = { ...prev };
          if (updated[key]) {
            updated[key] = updated[key].filter(i => i.id !== infrazioneId);
          }
          return updated;
        });
      } catch (e) {
        alert('Errore durante la cancellazione!');
      }
    };
  const [campionati, setCampionati] = useState([])
  const [loading, setLoading] = useState(true)
  const [campionatoSelezionato, setCampionatoSelezionato] = useState(null)
  const [pilotaSelezionato, setPilotaSelezionato] = useState(null)
  const [penaltyDetails, setPenaltyDetails] = useState({})
  const [showAggiungiMenu, setShowAggiungiMenu] = useState(false)
  const [showCreaZero, setShowCreaZero] = useState(false)
  const [showImportaClassifica, setShowImportaClassifica] = useState(false)
  const [classificheDisponibili, setClassificheDisponibili] = useState([])
  const [nuovoCampionatoForm, setNuovoCampionatoForm] = useState({ nome: '', piloti: [] })
  const [nuovoPilota, setNuovoPilota] = useState({ nome: '', numero: '' })
  const [showAggiungiInfrazione, setShowAggiungiInfrazione] = useState(false)
  const [nuovaInfrazione, setNuovaInfrazione] = useState({ punti: 1, motivo: '', dataInfrazione: '', pilotaId: null })
  const [pilotaInInserimento, setPilotaInInserimento] = useState(null)

  useEffect(() => {
    caricaCampionati()
  }, [])

  const caricaCampionati = async () => {
    try {
      const { data, error } = await supabase.from('classifiche').select('*')
      if (!error && data) {
        setCampionati(data)
        
        // Carica infrazioni dalla tabella infrazioni
        const { data: infrazioni, error: infError } = await supabase.from('infrazioni').select('*')
        
        if (!infError && infrazioni) {
          const details = {}
          infrazioni.forEach(infrazione => {
            const key = `${infrazione.campionato_id}_${infrazione.pilota_id}`
            if (!details[key]) {
              details[key] = []
            }
            details[key].push({
              id: infrazione.id,
              points: infrazione.punti,
              reason: infrazione.motivo,
              dateAdded: infrazione.data_infrazione,
              expiryDate: infrazione.data_scadenza,
              gpBan: ''
            })
          })
          setPenaltyDetails(details)
        }
      }
      setLoading(false)
    } catch (err) {
      console.error('Errore caricamento campionati:', err)
      setLoading(false)
    }
  }

  const caricaClassificheDisponibili = async () => {
    try {
      const { data, error } = await supabase.from('classifiche').select('*')
      if (!error && data) {
        setClassificheDisponibili(data)
        setShowImportaClassifica(true)
      }
    } catch (err) {
      console.error('Errore caricamento classifiche:', err)
    }
  }

  const importaCampionato = (classifica) => {
    const nuovoCampionato = {
      id: classifica.id,
      nome: classifica.nome,
      piloti: classifica.piloti || [],
      costruttori: classifica.costruttori || [],
      gp: classifica.gp || []
    }
    
    if (campionati.find(c => c.id === classifica.id)) {
      alert('✅ Questo campionato è già presente!')
      setShowImportaClassifica(false)
      setShowAggiungiMenu(false)
      return
    }
    
    setCampionati([...campionati, nuovoCampionato])
    setShowImportaClassifica(false)
    setShowAggiungiMenu(false)
    alert(`✅ Campionato "${nuovoCampionato.nome}" importato con successo!`)
  }

  const aggiungiInfrazione = async () => {
    if (!nuovaInfrazione.motivo.trim()) {
      alert('❌ Inserisci il motivo dell\'infrazione')
      return
    }

    const totalPuntiDopo = getTotalPenaltyPoints(pilotaSelezionato.id) + parseInt(nuovaInfrazione.punti)
    if (totalPuntiDopo > 12 && !nuovaInfrazione.gpBan) {
      alert('❌ Inserisci il GP per cui il pilota è bannato')
      return
    }

    const dataOggi = new Date()
    const dataScadenza = new Date(dataOggi.getFullYear() + 1, dataOggi.getMonth(), dataOggi.getDate())

    // Prepara oggetto per il DB
    const infrazioneDB = {
      campionato_id: campionatoSelezionato.id,
      pilota_id: pilotaSelezionato.id,
      punti: parseInt(nuovaInfrazione.punti),
      motivo: nuovaInfrazione.motivo,
      data_infrazione: dataOggi.toISOString().split('T')[0],
      data_scadenza: dataScadenza.toISOString().split('T')[0]
    }


    // Inserisci su Supabase
    const { data, error } = await supabase.from('infrazioni').insert([infrazioneDB])
    if (error) {
      alert('❌ Errore nel salvataggio su Supabase')
      return
    }

    // Invio notifica push automatica tramite OneSignal
    console.log('[PenaltyPoints] PREPARO invio notifica push penalty:', {
      pilota: pilotaSelezionato?.nome,
      punti: infrazioneDB?.punti,
      motivo: infrazioneDB?.motivo,
      campionato_id: campionatoSelezionato?.id,
      pilota_id: pilotaSelezionato?.id
    });
    import('./src/pushNotifications.js').then(async ({ inviaNotificaPush }) => {
      try {
        console.log('[PenaltyPoints] CHIAMO inviaNotificaPush', {
          titolo: 'Nuova penalità',
          messaggio: `Il pilota ${pilotaSelezionato?.nome} ha ricevuto ${infrazioneDB?.punti} punto/i per: ${infrazioneDB?.motivo}`,
          tipo: 'infrazione',
          url: window.location.origin,
          data: {
            pilota_id: pilotaSelezionato?.id,
            campionato_id: campionatoSelezionato?.id,
            motivo: infrazioneDB?.motivo,
            punti: infrazioneDB?.punti
          }
        });
        const res = await inviaNotificaPush({
          titolo: 'Nuova penalità',
          messaggio: `Il pilota ${pilotaSelezionato?.nome} ha ricevuto ${infrazioneDB?.punti} punto/i per: ${infrazioneDB?.motivo}`,
          tipo: 'infrazione',
          url: window.location.origin,
          data: {
            pilota_id: pilotaSelezionato?.id,
            campionato_id: campionatoSelezionato?.id,
            motivo: infrazioneDB?.motivo,
            punti: infrazioneDB?.punti
          }
        });
        console.log('[PenaltyPoints] RISPOSTA inviaNotificaPush:', res);
        if (res.success) {
          console.log('[PenaltyPoints] Notifica push inviata con successo:', res);
          alert('✅ Notifica penalty points inviata!');
        } else {
          console.error('[PenaltyPoints] Errore invio notifica push:', res.error);
          alert('❌ Errore invio notifica push penalty points: ' + (res.error?.errors?.[0] || res.error));
        }
      } catch (err) {
        console.error('[PenaltyPoints] ERRORE invio notifica push (catch):', err);
        alert('❌ Errore invio notifica push penalty points: ' + err.message);
      }
    });

    // Aggiorna stato locale solo se il DB va a buon fine
    const infrazione = {
      ...infrazioneDB,
      id: `infrazione_${Date.now()}`,
      points: infrazioneDB.punti,
      reason: infrazioneDB.motivo,
      dateAdded: infrazioneDB.data_infrazione,
      expiryDate: infrazioneDB.data_scadenza,
      gpBan: infrazioneDB.gp_ban
    }
    const pilotaId = pilotaSelezionato.id
    const infrazioniPilota = penaltyDetails[`${campionatoSelezionato.id}_${pilotaId}`] || []
    setPenaltyDetails({
      ...penaltyDetails,
      [`${campionatoSelezionato.id}_${pilotaId}`]: [...infrazioniPilota, infrazione]
    })

    setNuovaInfrazione({ punti: 1, motivo: '', gpBan: '' })
    setShowAggiungiInfrazione(false)
  }

  const rimuoviInfrazione = async (infractionId) => {
    try {
      // Cancella da Supabase
      const { error } = await supabase
        .from('infrazioni')
        .delete()
        .eq('id', infractionId)
      
      if (!error) {
        // Aggiorna lo stato locale
        const pilotaId = pilotaSelezionato.id
        setPenaltyDetails({
          ...penaltyDetails,
          [`${campionatoSelezionato.id}_${pilotaId}`]: penaltyDetails[`${campionatoSelezionato.id}_${pilotaId}`].filter(i => i.id !== infractionId)
        })
      } else {
        alert('Errore nella cancellazione')
      }
    } catch (err) {
      console.error('Errore cancellazione infrazione:', err)
      alert('Errore nella cancellazione')
    }
  }

  const salvaInfrazioniDatabase = async () => {
    try {
      const { error } = await supabase
        .from('classifiche')
        .update({ penalty_points: penaltyDetails })
        .eq('id', campionatoSelezionato.id)
      
      if (!error) {
        alert('✅ Infrazioni salvate con successo!')
      } else {
        alert('❌ Errore nel salvataggio')
      }
    } catch (err) {
      console.error('Errore salvataggio infrazioni:', err)
      alert('❌ Errore nel salvataggio')
    }
  }

  const getTotalPenaltyPoints = (pilotaId) => {
    const infrazioni = penaltyDetails[`${campionatoSelezionato.id}_${pilotaId}`] || []
    return infrazioni.reduce((sum, inf) => sum + inf.points, 0)
  }

  const aggiungiPilotaForm = () => {
    if (!nuovoPilota.nome.trim()) {
      alert('❌ Inserisci il nome del pilota')
      return
    }
    
    const pilota = {
      id: `pilota_${Date.now()}`,
      nome: nuovoPilota.nome,
      numero: nuovoPilota.numero || 0,
      punti: 0,
      attivo: true
    }
    
    setNuovoCampionatoForm({
      ...nuovoCampionatoForm,
      piloti: [...nuovoCampionatoForm.piloti, pilota]
    })
    setNuovoPilota({ nome: '', numero: '' })
  }

  const rimuoviPilotaForm = (pilotaId) => {
    setNuovoCampionatoForm({
      ...nuovoCampionatoForm,
      piloti: nuovoCampionatoForm.piloti.filter(p => p.id !== pilotaId)
    })
  }

  const salvaCampionatoNuovo = async () => {
    if (!nuovoCampionatoForm.nome.trim()) {
      alert('❌ Inserisci il nome del campionato')
      return
    }
    // Protezione: vieta nomi "Formula 1" o "Formula E"
    const nomeLower = nuovoCampionatoForm.nome.trim().toLowerCase()
    if (nomeLower === 'formula 1' || nomeLower === 'formula e') {
      alert('❌ Non puoi creare una classifica con nome "Formula 1" o "Formula E". Queste sono riservate!')
      return
    }
    if (nuovoCampionatoForm.piloti.length === 0) {
      alert('❌ Aggiungi almeno un pilota')
      return
    }

    const nuovoCampionato = {
      nome: nuovoCampionatoForm.nome,
      piloti: nuovoCampionatoForm.piloti,
      costruttori: [],
      gp: [],
      is_f1_or_fe: null
    }

    try {
      console.log('[DEBUG] Provo a salvare nuovo campionato su classifiche_custom:', nuovoCampionato)
      const { data, error } = await supabase.from('classifiche_custom').insert([nuovoCampionato])
      if (error) {
        console.error('[DEBUG] Errore salvataggio campionato:', error)
        alert('❌ Errore nel salvataggio su Supabase: ' + (error.message || error.details || error))
        return
      }
      alert(`✅ Campionato "${nuovoCampionato.nome}" creato con successo!`)
      setNuovoCampionatoForm({ nome: '', piloti: [] })
      setShowCreaZero(false)
      setShowAggiungiMenu(false)
      // Ricarica la lista campionati per aggiornare la UI
      caricaCampionati()
    } catch (err) {
      console.error('[DEBUG] Errore imprevisto nel salvataggio:', err)
      alert('❌ Errore imprevisto nel salvataggio: ' + err.message)
    }
  }

  if (loading) {
    return <div style={{ padding: '40px', textAlign: 'center' }}>Caricamento campionati...</div>
  }

  // MODALE MENU AGGIUNGI
  if (showAggiungiMenu) {
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 1000 }}>
        <div style={{ background: 'white', borderRadius: '20px', padding: '40px', maxWidth: '500px', width: '100%', boxShadow: '0 10px 40px rgba(0,0,0,0.3)', position: 'relative' }}>
          <button
            onClick={() => setShowAggiungiMenu(false)}
            style={{
              position: 'absolute',
              top: '15px',
              right: '15px',
              background: 'none',
              border: 'none',
              fontSize: '24px',
              color: '#FF3B30',
              cursor: 'pointer',
              padding: '5px'
            }}
          >
            ✕
          </button>
          <h2 style={{ margin: '0 0 30px 0', color: '#333', textAlign: 'center' }}>Aggiungi Campionato</h2>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <button
              onClick={() => { setShowAggiungiMenu(false); setShowCreaZero(true) }}
              style={{
                padding: '20px',
                background: '#007AFF',
                color: 'white',
                border: 'none',
                borderRadius: '12px',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'background 0.2s'
              }}
              onMouseOver={(e) => e.target.style.background = '#0051D5'}
              onMouseOut={(e) => e.target.style.background = '#007AFF'}
            >
              Crea Campionato
            </button>

            <button
              onClick={() => { setShowAggiungiMenu(false); caricaClassificheDisponibili() }}
              style={{
                padding: '20px',
                background: '#34C759',
                color: 'white',
                border: 'none',
                borderRadius: '12px',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'background 0.2s'
              }}
              onMouseOver={(e) => e.target.style.background = '#30B050'}
              onMouseOut={(e) => e.target.style.background = '#34C759'}
            >
              Importa da Classifica
            </button>
          </div>
        </div>
      </div>
    );
  }

  // MODALE CREA DA ZERO
  if (showCreaZero) {
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', overflow: 'auto', zIndex: 999 }}>
        <div style={{ background: 'white', borderRadius: '20px', padding: '30px', maxWidth: '600px', width: '100%', maxHeight: '80vh', overflow: 'auto', boxShadow: '0 10px 40px rgba(0,0,0,0.3)', position: 'relative' }}>
          <button onClick={() => setShowCreaZero(false)} aria-label="Chiudi" style={{ position: 'absolute', top: '20px', left: '20px', background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>
          <button onClick={salvaCampionatoNuovo} style={{ position: 'absolute', top: '20px', right: '20px', background: '#34C759', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '8px', fontSize: '16px', fontWeight: 'bold', cursor: 'pointer' }}>
            Salva
          </button>
          <h2 style={{ color: '#333', margin: window.innerWidth < 768 ? '-8px 0 30px 0' : '-5px 0 30px 0', textAlign: 'center', paddingTop: window.innerWidth < 768 ? '0px' : '0px' }}>
            {window.innerWidth < 768 ? (
              <>Crea<br />Campionato</>
            ) : (
              <>Crea Campionato</>
            )}
          </h2>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '14px', color: '#666', marginBottom: '8px', fontWeight: '500' }}>Nome Campionato</label>
            <input
              type="text"
              value={nuovoCampionatoForm.nome}
              onChange={(e) => setNuovoCampionatoForm({ ...nuovoCampionatoForm, nome: e.target.value })}
              placeholder="Es. Formula 1 2024"
              style={{
                width: '100%',
                padding: '12px',
                border: '2px solid #e0e0e0',
                borderRadius: '8px',
                fontSize: '16px',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <h3 style={{ color: '#333', marginTop: '10px', marginBottom: '10px', textAlign: 'center' }}>Piloti</h3>

          <div style={{ background: '#f9f9f9', padding: '15px', borderRadius: '10px', marginBottom: '10px' }}>
            <input
              type="text"
              value={nuovoPilota.nome}
              onChange={(e) => setNuovoPilota({ ...nuovoPilota, nome: e.target.value })}
              placeholder="Nome pilota"
              style={{
                width: '100%',
                padding: '10px',
                border: '2px solid #e0e0e0',
                borderRadius: '8px',
                fontSize: '14px',
                marginBottom: '8px',
                boxSizing: 'border-box'
              }}
            />
            <button
              onClick={aggiungiPilotaForm}
              style={{
                width: '100%',
                padding: '10px',
                background: '#007AFF',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              Aggiungi Pilota
            </button>
          </div>

          {nuovoCampionatoForm.piloti.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
              {nuovoCampionatoForm.piloti.map(pilota => (
                <div key={pilota.id} style={{ background: '#f0f0f0', padding: '15px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 'bold', color: '#333' }}>{pilota.nome}</div>
                  </div>
                  <button onClick={() => rimuoviPilotaForm(pilota.id)} style={{ background: 'none', border: 'none', color: '#FF3B30', fontSize: '18px', cursor: 'pointer' }}>✕</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  // MODALE IMPORTA DA CLASSIFICA
  if (showImportaClassifica) {
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 998 }}>
        <div style={{ background: 'white', borderRadius: '20px', padding: '30px', maxWidth: '600px', width: '100%', maxHeight: '80vh', overflow: 'auto', boxShadow: '0 10px 40px rgba(0,0,0,0.3)', position: 'relative' }}>
          <button onClick={() => setShowImportaClassifica(false)} aria-label="Chiudi" style={{ position: 'absolute', top: '20px', right: '20px', background: 'none', border: 'none', fontSize: '24px', cursor: 'pointer', color: '#FF3B30' }}>✕</button>

          <h2 style={{ color: '#333', marginBottom: '20px' }}>Seleziona Classifica</h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {classificheDisponibili.map(classifica => (
              <button
                key={classifica.id}
                onClick={() => importaCampionato(classifica)}
                style={{
                  padding: '15px',
                  background: '#f0f0f0',
                  border: '2px solid #e0e0e0',
                  borderRadius: '10px',
                  fontSize: '16px',
                  fontWeight: '500',
                  color: '#333',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.2s'
                }}
                onMouseOver={(e) => { e.target.style.background = '#007AFF'; e.target.style.color = 'white' }}
                onMouseOut={(e) => { e.target.style.background = '#f0f0f0'; e.target.style.color = '#333' }}
              >
                {classifica.nome}
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // MODALE AGGIUNGI INFRAZIONE
  if (showAggiungiInfrazione && campionatoSelezionato) {
    // PATCH: usa pilotaSelezionato, nessuna select pilota
    const calculateExpiryDate = (dataInfrazione) => {
      if (!dataInfrazione) return ''
      const date = new Date(dataInfrazione)
      date.setFullYear(date.getFullYear() + 1)
      return date.toISOString().split('T')[0]
    }

    const handleSalvaInfrazione = async () => {
      try {
        if (!nuovaInfrazione.motivo || !nuovaInfrazione.dataInfrazione) {
          alert('Compila tutti i campi');
          return;
        }

        const expiryDate = calculateExpiryDate(nuovaInfrazione.dataInfrazione);
        // Prepara oggetto per il DB
        const infrazioneDB = {
          campionato_id: campionatoSelezionato.id,
          pilota_id: pilotaSelezionato.id,
          punti: parseInt(nuovaInfrazione.punti),
          motivo: nuovaInfrazione.motivo,
          data_infrazione: nuovaInfrazione.dataInfrazione,
          data_scadenza: expiryDate
        };

        // Salva su Supabase
        const { data, error } = await supabase.from('infrazioni').insert([infrazioneDB]);
        if (error) {
          alert('❌ Errore nel salvataggio su Supabase');
          return;
        }

        // Invio notifica push automatica penalty points
        import('./src/pushNotifications.js').then(async ({ inviaNotificaPush }) => {
          try {
            const categoriaNome = campionatoSelezionato?.nome || 'Categoria';
            const piloti = campionatoSelezionato?.piloti || [];
            const notifica = (await import('./notificationTemplates.js')).getPenaltyNotification({
              punti: infrazioneDB.punti,
              pilotaId: pilotaSelezionato.id,
              piloti,
              categoriaNome,
              motivo: infrazioneDB.motivo
            });
            if (notifica) {
              const res = await inviaNotificaPush({
                titolo: notifica.titolo,
                messaggio: notifica.messaggio,
                tipo: notifica.tipo,
                url: window.location.origin,
                data: {
                  pilota_id: pilotaSelezionato.id,
                  campionato_id: campionatoSelezionato.id,
                  motivo: infrazioneDB.motivo,
                  punti: infrazioneDB.punti
                }
              });
              if (res.success) {
                alert('✅ Notifica penalty points inviata!');
              } else {
                alert('❌ Errore invio notifica push penalty points: ' + (res.error?.errors?.[0] || res.error));
              }
            }
          } catch (err) {
            alert('❌ Errore invio notifica push penalty points: ' + err.message);
          }
        });

        // Aggiorna stato locale solo se il DB va a buon fine
        const infrazione = {
          ...infrazioneDB,
          id: data && data[0] && data[0].id ? data[0].id : `infrazione_${Date.now()}`,
          points: infrazioneDB.punti,
          reason: infrazioneDB.motivo,
          dateAdded: infrazioneDB.data_infrazione,
          expiryDate: infrazioneDB.data_scadenza,
          gpBan: ''
        };
        const infrazioniPilota = penaltyDetails[`${campionatoSelezionato.id}_${pilotaSelezionato.id}`] || [];
        const nuoviDettagli = {
          ...penaltyDetails,
          [`${campionatoSelezionato.id}_${pilotaSelezionato.id}`]: [...infrazioniPilota, infrazione]
        };
        setPenaltyDetails(nuoviDettagli);

        setNuovaInfrazione({ punti: 1, motivo: '', dataInfrazione: '', pilotaId: null });
        setShowAggiungiInfrazione(false);
      } catch (err) {
        alert('Errore nel salvataggio');
      }
    };

    return (

      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.7)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 998, padding: '20px' }}>
        <div style={{ background: 'rgba(0, 0, 0, 0.9)', border: '2px solid rgba(255, 255, 255, 0.3)', borderRadius: '15px', padding: '40px', maxWidth: '500px', width: '100%', boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)', position: 'relative' }}>
          <button
            onClick={() => {
              setNuovaInfrazione({ punti: 1, motivo: '', dataInfrazione: '', pilotaId: null })
              setShowAggiungiInfrazione(false)
            }}
            style={{
              position: 'absolute',
              top: '15px',
              right: '15px',
              background: 'none',
              border: 'none',
              color: '#FF3B30',
              fontSize: '24px',
              cursor: 'pointer',
              padding: '0',
              width: '30px',
              height: '30px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'opacity 0.2s'
            }}
            onMouseOver={(e) => e.target.style.opacity = '0.7'}
            onMouseOut={(e) => e.target.style.opacity = '1'}
          >
            ✕
          </button>
          <h2 style={{ color: 'white', marginBottom: '30px', fontSize: '24px', fontWeight: '700', textShadow: '0 2px 5px rgba(0,0,0,0.5)' }}>Aggiungi Infrazione a {pilotaSelezionato.nome}</h2>
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', color: '#00D4FF', fontSize: '14px', fontWeight: '600', marginBottom: '8px', textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}>Punti Penalità</label>
            <select
              value={nuovaInfrazione.punti}
              onChange={(e) => setNuovaInfrazione({ ...nuovaInfrazione, punti: parseInt(e.target.value) })}
              style={{ width: '100%', padding: '12px', background: 'rgba(255, 255, 255, 0.1)', color: 'white', border: '1px solid rgba(255, 255, 255, 0.3)', borderRadius: '8px', fontSize: '14px', fontWeight: '500' }}
            >
              {[...Array(12)].map((_, i) => (
                <option key={i + 1} value={i + 1}>{i + 1}</option>
              ))}
            </select>
          </div>
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', color: '#00D4FF', fontSize: '14px', fontWeight: '600', marginBottom: '8px', textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}>Data Infrazione</label>
            <input
              type="date"
              value={nuovaInfrazione.dataInfrazione}
              onChange={(e) => setNuovaInfrazione({ ...nuovaInfrazione, dataInfrazione: e.target.value })}
              style={{ width: '100%', padding: '12px', background: 'rgba(255, 255, 255, 0.1)', color: 'white', border: '1px solid rgba(255, 255, 255, 0.3)', borderRadius: '8px', fontSize: '14px', fontWeight: '500' }}
            />
          </div>
          <div style={{ marginBottom: '30px' }}>
            <label style={{ display: 'block', color: '#00D4FF', fontSize: '14px', fontWeight: '600', marginBottom: '8px', textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}>Motivo</label>
            <textarea
              value={nuovaInfrazione.motivo}
              onChange={(e) => setNuovaInfrazione({ ...nuovaInfrazione, motivo: e.target.value })}
              style={{ width: '100%', padding: '12px', background: 'rgba(255, 255, 255, 0.1)', color: 'white', border: '1px solid rgba(255, 255, 255, 0.3)', borderRadius: '8px', fontSize: '14px', fontWeight: '500', fontFamily: 'inherit', minHeight: '80px', resize: 'none' }}
              placeholder="Descrivi il motivo della penalità"
            />
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              onClick={handleSalvaInfrazione}
              style={{ flex: 1, padding: '12px', background: '#34C759', color: 'white', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s', boxShadow: '0 4px 10px rgba(52, 199, 89, 0.3)' }}
              onMouseOver={(e) => e.target.style.opacity = '0.9'}
              onMouseOut={(e) => e.target.style.opacity = '1'}
            >
              Salva Infrazione
            </button>
          </div>
        </div>
      </div>
    );
  }

  // MODALE SELEZIONE PILOTA
  if (campionatoSelezionato && !pilotaSelezionato) {
        // Pulsante aggiungi penalità in alto a destra
        const topButtonStyle = {
          position: 'absolute',
          top: '30px',
          right: '30px',
          padding: '12px 24px',
          borderRadius: '8px',
          background: '#34C759',
          color: 'white',
          border: 'none',
          fontSize: '16px',
          fontWeight: 'bold',
          cursor: 'pointer',
          boxShadow: '0 2px 8px rgba(52,199,89,0.15)',
          zIndex: 2001
        };
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: 'url(/sfondo-fwm.jpg)', backgroundSize: 'cover', backgroundPosition: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', padding: '40px 20px', overflow: 'hidden', zIndex: 996, paddingTop: window.innerWidth < 768 ? '100px' : '40px' }}>
        {/* Nessun pulsante aggiungi penalità qui */}
        <button className="page-back-button" onClick={() => setCampionatoSelezionato(null)}>
          <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
          Indietro
        </button>

        <h2 style={{ color: 'white', marginBottom: '40px', marginTop: '20px', fontSize: '28px', fontWeight: '700', textShadow: '0 2px 5px rgba(0,0,0,0.5)', position: 'relative', zIndex: 10 }}>{campionatoSelezionato.nome}</h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '25px', maxWidth: '900px', width: '100%', overflowY: 'auto', paddingRight: '15px', maxHeight: 'calc(100vh - 180px)' }}>
          {(campionatoSelezionato.piloti || []).map(pilota => {
            const evidenziata = pilotaInInserimento && pilotaInInserimento.id === pilota.id;
            const totalPuntiPilota = getTotalPenaltyPoints(pilota.id);
            return (
              <button
                key={pilota.id}
                onClick={() => setPilotaSelezionato(pilota)}
                style={{
                  background: 'rgba(0, 0, 0, 0.5)',
                  border: evidenziata ? '3px solid orange' : '2px solid rgba(255, 255, 255, 0.5)',
                  borderRadius: '15px',
                  padding: '25px',
                  cursor: 'pointer',
                  transition: 'transform 0.2s, box-shadow 0.2s, border 0.2s',
                  boxShadow: '0 8px 25px rgba(0, 0, 0, 0.4)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '12px'
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.transform = 'translateY(-4px)'
                  e.currentTarget.style.boxShadow = '0 12px 35px rgba(0, 0, 0, 0.6)'
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.boxShadow = '0 8px 25px rgba(0, 0, 0, 0.4)'
                }}
              >
                <div style={{ color: 'white', fontSize: '18px', fontWeight: '700', textAlign: 'center', textShadow: '0 2px 3px rgba(0, 0, 0, 0.5)' }}>
                  {pilota.nome}
                </div>
                <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '100px' }}>
                  {[...Array(12)].map((_, i) => (
                    <div key={i} style={{ width: '12px', height: '12px', borderRadius: '50%', background: i < totalPuntiPilota ? '#FF3B30' : 'rgba(255,255,255,0.15)', border: '1px solid ' + (i < totalPuntiPilota ? '#CC0000' : 'rgba(255,255,255,0.25)'), boxShadow: '0 1px 2px rgba(0,0,0,0.3)' }} />
                  ))}
                </div>
                {totalPuntiPilota > 12 && (
                  <div style={{ background: '#FF3B30', color: 'white', padding: '6px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 'bold', textAlign: 'center', textShadow: '0 1px 2px rgba(0,0,0,0.3)', letterSpacing: '0.5px', transform: 'rotate(-15deg)' }}>RACE BAN</div>
                )}
              </button>
            );
          })}
        </div>

        {(campionatoSelezionato.piloti || []).length === 0 && (
          <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.7)', padding: '40px 20px', fontSize: '16px', textShadow: '0 2px 5px rgba(0,0,0,0.5)' }}>
            Nessun pilota disponibile
          </div>
        )}


      </div>
    )
  }

  // MODALE DETTAGLI PILOTA
  if (pilotaSelezionato) {
    const totalPunti = getTotalPenaltyPoints(pilotaSelezionato.id)
    const isBanned = totalPunti > 12
    const infrazioni = penaltyDetails[`${campionatoSelezionato.id}_${pilotaSelezionato.id}`] || []
    const topOffset = isMobile ? 30 : 0;
    const upOffset = isMobile ? -20 : 0;
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: 'url(/sfondo-fwm.jpg)', backgroundSize: 'cover', backgroundPosition: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', padding: `calc(40px + ${topOffset}px) 20px 40px 20px`, overflow: 'auto', zIndex: 997 }}>
        {/* Pulsante testuale per aggiungere penalità in alto a destra sopra la tabella infrazioni */}
        <div style={{ width: '100%', display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
          <button
            onClick={() => {
              setShowAggiungiInfrazione(true);
              setNuovaInfrazione({ punti: 1, motivo: '', dataInfrazione: '', pilotaId: pilotaSelezionato.id });
            }}
            style={{
              padding: '12px 24px',
              borderRadius: '8px',
              background: '#34C759',
              color: 'white',
              border: 'none',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(52,199,89,0.15)',
              zIndex: 2001,
              marginRight: isMobile ? 0 : '25px'
            }}
          >
            Aggiungi penalità
          </button>
        </div>
        {/* Tasto Ban Scontato in alto a destra della pagina */}
        {isBanned && (
          <button
            onClick={async () => {
              if (window.confirm('Sei sicuro di azzerare il ban e tutte le infrazioni di questo pilota?')) {
                try {
                  await supabase
                    .from('infrazioni')
                    .delete()
                    .eq('campionato_id', campionatoSelezionato.id)
                    .eq('pilota_id', pilotaSelezionato.id)
                  setPenaltyDetails({
                    ...penaltyDetails,
                    [`${campionatoSelezionato.id}_${pilotaSelezionato.id}`]: []
                  })
                  alert('Ban azzerato! Tutte le infrazioni del pilota sono state eliminate.')
                } catch (err) {
                  console.error('Errore azzeramento ban:', err)
                  alert('Errore nell\'azzeramento del ban')
                }
              }
            }}
            style={{
              position: 'fixed',
              top: 20 + topOffset,
              right: 20,
              padding: '15px 25px',
              minWidth: '200px',
              minHeight: '56px',
              background: '#FF3B30',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(255, 59, 48, 0.4)',
              transition: 'all 0.2s',
              zIndex: 2000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              userSelect: 'none',
              touchAction: 'manipulation'
            }}
            onMouseOver={e => { e.target.style.opacity = '0.9'; e.target.style.transform = 'scale(1.05)' }}
            onMouseOut={e => { e.target.style.opacity = '1'; e.target.style.transform = 'scale(1)' }}
          >
            Ban Scontato
          </button>
        )}
        <button className="page-back-button" onClick={() => setPilotaSelezionato(null)}>
          <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
          Indietro
        </button>
        <div style={{ marginTop: `${80 + topOffset + upOffset}px`, maxWidth: '600px', width: '100%' }}>
          <div style={{ textAlign: 'center', marginBottom: '30px' }}>
            <h2 style={{ color: 'white', margin: '0', fontSize: '28px', fontWeight: '700', textShadow: '0 2px 5px rgba(0,0,0,0.5)', position: 'relative', top: `${upOffset}px` }}>{pilotaSelezionato.nome}</h2>
          </div>
          <div style={{ background: 'rgba(0, 0, 0, 0.5)', border: '2px solid rgba(255, 255, 255, 0.5)', borderRadius: '15px', padding: '25px', marginBottom: '25px', textAlign: 'center', position: 'relative', boxShadow: '0 8px 25px rgba(0, 0, 0, 0.4)', top: `${upOffset}px` }}>
            <div style={{ position: 'relative', width: '100%', minHeight: '70px' }}>
              {totalPunti > 12 && (
                <div style={{
                  position: 'absolute',
                  left: '50%',
                  top: `${22 + topOffset + upOffset}px`,
                  transform: 'translateX(-50%) rotate(-12deg)',
                  background: '#FF3B30',
                  color: 'white',
                  padding: '4px 32px',
                  borderRadius: '20px',
                  fontSize: '16px',
                  fontWeight: 'bold',
                  textAlign: 'center',
                  textShadow: '0 1px 2px rgba(0,0,0,0.3)',
                  letterSpacing: '0.5px',
                  zIndex: 10,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.25)'
                }}>
                  RACE BAN
                </div>
              )}
              <div style={{ fontSize: '56px', fontWeight: 'bold', color: totalPunti > 12 ? '#FF3B30' : '#00D4FF', marginBottom: '15px', marginTop: totalPunti > 12 ? '28px' : '0', textShadow: '0 2px 5px rgba(0,0,0,0.5)', position: 'relative', top: `${upOffset}px` }}>
                {totalPunti}/12
              </div>
            </div>
            <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.7)', marginBottom: '10px', fontWeight: '600', textShadow: '0 1px 3px rgba(0,0,0,0.5)', position: 'relative', top: `${upOffset}px` }}>PUNTI PENALITÀ</div>
            <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap', position: 'relative', top: `${upOffset}px` }}>
              {[...Array(12)].map((_, i) => (
                <div
                  key={i}
                  style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    background: i < totalPunti ? '#FF3B30' : 'rgba(255,255,255,0.2)',
                    border: '2px solid ' + (i < totalPunti ? '#CC0000' : 'rgba(255,255,255,0.4)'),
                    boxShadow: '0 2px 6px rgba(0,0,0,0.3)'
                  }}
                />
              ))}
            </div>
            <h3 style={{ color: 'white', marginBottom: '15px', fontSize: '16px', fontWeight: '700', textShadow: '0 1px 3px rgba(0,0,0,0.5)', position: 'relative', top: `${upOffset}px` }}>Infrazioni ({infrazioni.length})</h3>
            {infrazioni.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: 'calc(100vh - 500px)', overflowY: 'auto', paddingRight: '10px', position: 'relative', top: `${upOffset}px` }}>
                {infrazioni.map(infrazione => {
                  const isAdmin = userLocal && userLocal.ruolo === 'admin';
                  const isOwner = infrazione.inseritoDa === userLocal?.id;
                  const handleMouseOver = (e) => e.target.style.opacity = '0.9'
                  const handleMouseOut = (e) => e.target.style.opacity = '1'
                  const puntiLabel = infrazione.points === 1 ? 'punto' : 'punti'
                  // Format date to dd-mm-yyyy
                  let expiryDateFormatted = infrazione.expiryDate
                  if (expiryDateFormatted && expiryDateFormatted.length === 10 && expiryDateFormatted.includes('-')) {
                    const [yyyy, mm, dd] = expiryDateFormatted.split('-')
                    expiryDateFormatted = `${dd}-${mm}-${yyyy}`
                  }
                  return (
                    <div key={infrazione.id} style={{ background: 'rgba(0, 0, 0, 0.9)', border: '2px solid rgba(255, 255, 255, 0.2)', padding: '15px 20px', borderRadius: '10px', display: 'grid', gridTemplateColumns: '0.6fr 1fr 2fr 0.3fr', gap: '30px', alignItems: 'center', boxShadow: '0 4px 10px rgba(0, 0, 0, 0.5)', transition: 'opacity 0.2s', cursor: 'pointer', opacity: '1', position: 'relative' }} onMouseOver={handleMouseOver} onMouseOut={handleMouseOut}>
                      <div style={{ color: 'white', fontWeight: 'bold', fontSize: '14px', textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}>
                        {infrazione.points} {puntiLabel}
                      </div>
                      <div style={{ color: 'white', fontWeight: 'bold', fontSize: '14px', textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}>
                        {expiryDateFormatted}
                      </div>
                      <div style={{ color: 'white', fontWeight: 'bold', fontSize: '14px', textShadow: '0 1px 3px rgba(0,0,0,0.5)', wordBreak: 'break-word', whiteSpace: 'pre-line' }}>
                        {infrazione.reason}
                        {infrazione.gpBan && <div style={{ fontSize: '12px', color: '#FF3B30', marginTop: '4px', fontWeight: '600' }}>Ban: {infrazione.gpBan}</div>}
                      </div>
                      {(isAdmin || isOwner) && (
                        <button
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '50%',
                            background: '#FF3B30',
                            border: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            boxShadow: '0 2px 8px rgba(255, 59, 48, 0.4)',
                            marginLeft: 'auto',
                            transition: 'all 0.2s',
                            position: 'absolute',
                            top: '50%',
                            right: '18px',
                            zIndex: 9999,
                            transform: 'translateY(-50%)',
                          }}
                          title="Elimina infrazione (DEBUG)"
                          onClick={() => eliminaInfrazione(infrazione.id, pilotaSelezionato.id, campionatoSelezionato.id)}
                        >
                          <img src={CestinoSVG} alt="Cestino" style={{ width: '22px', height: '22px', filter: 'brightness(0) invert(1) drop-shadow(0 1px 2px rgba(0,0,0,0.3))' }} />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: 'calc(100vh - 500px)', overflowY: 'auto', paddingRight: '10px', position: 'relative', top: `${upOffset}px` }}>
                <div style={{ background: 'rgba(0, 0, 0, 0.7)', border: '2px solid rgba(255, 255, 255, 0.3)', padding: '15px 20px', borderRadius: '10px', display: 'grid', gridTemplateColumns: '0.6fr 1.2fr 1.2fr', gap: '30px', alignItems: 'center', boxShadow: '0 4px 10px rgba(0, 0, 0, 0.3)' }}>
                  <div style={{ color: '#00D4FF', fontWeight: '700', fontSize: '13px', textShadow: '0 1px 3px rgba(0,0,0,0.5)', letterSpacing: '0.5px' }}>PUNTI</div>
                  <div style={{ color: '#00D4FF', fontWeight: '700', fontSize: '13px', textShadow: '0 1px 3px rgba(0,0,0,0.5)', letterSpacing: '0.5px' }}>SCADENZA</div>
                  <div style={{ color: '#00D4FF', fontWeight: '700', fontSize: '13px', textShadow: '0 1px 3px rgba(0,0,0,0.5)', letterSpacing: '0.5px' }}>MOTIVO</div>
                </div>
                <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.6)', padding: '20px', borderRadius: '10px', background: 'rgba(0,0,0,0.3)', fontSize: '14px', textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}>
                  Nessuna infrazione
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: 'url(/sfondo-fwm.jpg)', backgroundSize: 'cover', backgroundPosition: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px' }}>
      <button className="page-back-button" onClick={onClose}>
        <svg className="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
        Indietro
      </button>
      <div style={{ position: 'absolute', top: isMobile ? '80px' : '20px', left: '20px', right: '20px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', zIndex: 100 }}>
        {(userLocal?.ruolo === 'admin') && (
          <button onClick={() => setShowAggiungiMenu(true)} style={{ background: '#34C759', color: 'white', border: 'none', padding: '12px 24px', borderRadius: '8px', fontSize: '16px', fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 4px 10px rgba(52, 199, 89, 0.3)' }}>
            Aggiungi Campionato
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: window.innerWidth < 768 ? '1fr' : 'repeat(auto-fit, minmax(250px, 1fr))', gap: '30px', justifyContent: 'center', maxWidth: '900px', width: '100%', maxHeight: window.innerWidth < 768 ? 'calc(100vh - 180px)' : 'auto', overflowY: window.innerWidth < 768 ? 'auto' : 'visible', paddingRight: window.innerWidth < 768 ? '15px' : '0', paddingLeft: window.innerWidth < 768 ? '15px' : '0' }}>
        {campionati.length > 0 ? (
          campionati.map(campionato => (
            <button
              key={campionato.id}
              onClick={() => setCampionatoSelezionato(campionato)}
              style={{
                width: '100%',
                minHeight: '100px',
                background: '#007AFF',
                color: 'white',
                border: 'none',
                borderRadius: '15px',
                fontSize: '20px',
                fontWeight: 'bold',
                cursor: 'pointer',
                boxShadow: '0 4px 15px rgba(0,0,0,0.3)',
                padding: '20px',
                transition: 'transform 0.2s',
                textAlign: 'center'
              }}
              onMouseOver={(e) => e.target.style.transform = 'scale(1.05)'}
              onMouseOut={(e) => e.target.style.transform = 'scale(1)'}
            >
              {campionato.nome}
              <div style={{ fontSize: '14px', marginTop: '10px', opacity: 0.8 }}>
                {(campionato.piloti || []).length} piloti
              </div>
            </button>
          ))
        ) : (
          <div style={{ textAlign: 'center', color: '#666', gridColumn: '1 / -1' }}>
            Nessun campionato disponibile
          </div>
        )}
      </div>
    </div>
  )
}

export default App
