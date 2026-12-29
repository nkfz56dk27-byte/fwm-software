import { useEffect, useRef, useState } from 'react'
import { initializeOneSignal, impostaNotifiche, isIOS, isInstallata } from './src/onesignal.js'

export default function InterruttoreNotifiche({ username, className }) {
  const [accese, setAccese] = useState(null) // null = non disponibile su questo dispositivo
  const daInstallare = isIOS() && !isInstallata()
  const pallino = className === 'btn-header' // versione desktop
  const [aperto, setAperto] = useState(false)
  const riquadro = useRef(null)

  // Chiude il pannello cliccando fuori o con Esc
  useEffect(() => {
    if (!aperto) return
    const fuori = (e) => { if (!riquadro.current?.contains(e.target)) setAperto(false) }
    const esc = (e) => { if (e.key === 'Escape') setAperto(false) }
    document.addEventListener('pointerdown', fuori)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', fuori)
      document.removeEventListener('keydown', esc)
    }
  }, [aperto])

  useEffect(() => {
    if (daInstallare) return
    let montato = true
    let rimuovi = () => {}
    initializeOneSignal().then((OneSignal) => {
      if (!montato || !OneSignal || !OneSignal.Notifications.isPushSupported()) return
      const sub = OneSignal.User.PushSubscription
      const aggiorna = () => setAccese(Boolean(OneSignal.Notifications.permission && sub.optedIn))
      sub.addEventListener('change', aggiorna)
      rimuovi = () => sub.removeEventListener('change', aggiorna)
      aggiorna()
    })
    return () => { montato = false; rimuovi() }
  }, [daInstallare])

  if (!daInstallare && accese === null) return null

  const tocca = async () => {
    if (daInstallare) return alert('Aggiungi prima l\u2019app alla schermata Home e aprila dalla nuova icona.')
    if (!accese && Notification.permission === 'denied') return alert('Le notifiche sono bloccate: riattivale dalle impostazioni del telefono o del browser.')
    await impostaNotifiche(!accese, username)
  }

  if (!pallino) {
    return (
      <button type="button" className={className} onClick={tocca}>
        {accese ? '\ud83d\udd14 Notifiche attive \u00b7 Disattiva' : '\ud83d\udd15 Attiva notifiche'}
      </button>
    )
  }

  const azione = { flex: 1, padding: '10px 12px', border: 'none', borderRadius: 100, fontSize: 13, fontWeight: 700, cursor: 'pointer' }

  return (
    <div ref={riquadro} style={{ position: 'relative' }}>
      <button type="button" className="btn-header" onClick={() => setAperto(!aperto)} aria-expanded={aperto}
        aria-label="Notifiche" title="Notifiche"
        style={{ width: 40, height: 40, padding: 0, justifyContent: 'center', fontSize: 17 }}>
        {accese ? '\ud83d\udd14' : '\ud83d\udd15'}
      </button>
      {aperto && (
        <div style={{ position: 'absolute', top: 'calc(100% + 10px)', right: 0, width: 260, padding: 16, zIndex: 1000, textAlign: 'center',
          background: 'rgba(255,255,255,0.96)', color: '#1c1c1e', borderRadius: 20, boxShadow: '0 8px 32px rgba(0,0,0,0.25)' }}>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>
            {accese ? 'Notifiche attive' : 'Notifiche non attive'}
          </div>
          <div style={{ fontSize: 13, color: '#666', marginBottom: 14 }}>
            {accese ? 'Vuoi disattivarle su questo dispositivo?' : 'Vuoi attivarle su questo dispositivo?'}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={() => setAperto(false)} style={{ ...azione, background: 'rgba(120,120,128,0.16)', color: '#1c1c1e' }}>
              Annulla
            </button>
            <button type="button" onClick={() => { setAperto(false); tocca() }} style={{ ...azione, background: accese ? '#FF3B30' : '#0A84FF', color: '#fff' }}>
              {accese ? 'Disattiva' : 'Attiva'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
