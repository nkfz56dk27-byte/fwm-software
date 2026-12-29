// OneSignal Web SDK v16: unico punto di gestione delle notifiche push
import { supabase } from '../supabaseClient'
import { getDeviceId, detectDeviceType } from '../pushNotificationService'

const APP_ID = import.meta.env.VITE_ONESIGNAL_APP_ID || '32bc9e36-a2ac-449c-a07c-70168b9b3e37'

let pronto = null   // Promise di inizializzazione
let sdk = null      // SDK pronto (serve per chiedere il permesso direttamente al tocco)

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export const isInstallata = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true

export function initializeOneSignal() {
  if (window.location.hostname === 'localhost') return Promise.resolve(null)
  if (pronto) return pronto
  pronto = new Promise((resolve) => {
    window.OneSignalDeferred = window.OneSignalDeferred || []
    window.OneSignalDeferred.push(async (OneSignal) => {
      try {
        await OneSignal.init({
          appId: APP_ID,
          serviceWorkerPath: '/OneSignalSDKWorker.js',
          serviceWorkerParam: { scope: '/' },
          notifyButton: { enable: false },
        })
        sdk = OneSignal
        resolve(OneSignal)
      } catch (e) {
        console.error('Errore inizializzazione OneSignal:', e)
        resolve(null)
      }
    })
    const script = document.createElement('script')
    script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'
    script.defer = true
    script.onerror = () => resolve(null)
    document.head.appendChild(script)
  })
  return pronto
}

// Apre la finestra del browser. Va chiamata da un tocco dell'utente.
export function chiediPermesso() {
  if (!sdk) return Promise.resolve(false)
  return sdk.Notifications.requestPermission()
}

// Salva il dispositivo su push_devices quando l'iscrizione e' attiva. Ritorna la funzione di pulizia.
export function ascoltaIscrizione(username) {
  let attivo = true
  let rimuovi = () => {}

  const salva = async (OneSignal) => {
    const sub = OneSignal.User.PushSubscription
    if (!attivo) return
    if (!sub.optedIn) { await segnaSpente(username); return }
    if (!sub.id) return
    const { error } = await supabase.from('push_devices').upsert({
      username,
      device_id: getDeviceId(),
      device_type: detectDeviceType(),
      browser_info: `${username} - ${navigator.userAgent.substring(0, 50)}`,
      ultimo_accesso: new Date().toISOString(),
      attivo: true,
      player_id: sub.id,
      last_error: null,
    }, { onConflict: 'username,device_id' })
    if (error) console.warn('Errore salvataggio dispositivo:', error.message)
  }

  initializeOneSignal().then((OneSignal) => {
    if (!OneSignal || !attivo) return
    const cambio = () => salva(OneSignal)
    OneSignal.User.PushSubscription.addEventListener('change', cambio)
    rimuovi = () => OneSignal.User.PushSubscription.removeEventListener('change', cambio)
    salva(OneSignal)
  })

  return () => { attivo = false; rimuovi() }
}

const segnaSpente = (username) =>
  supabase.from('push_devices').update({ attivo: false }).eq('username', username).eq('device_id', getDeviceId())

// Accende o spegne le notifiche su questo dispositivo. Va chiamata da un tocco dell'utente.
export async function impostaNotifiche(accese, username) {
  if (!sdk) return
  if (accese) {
    await sdk.User.PushSubscription.optIn()
  } else {
    await sdk.User.PushSubscription.optOut()
    await segnaSpente(username)
  }
}
