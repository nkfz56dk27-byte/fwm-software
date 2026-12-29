import { useEffect, useState } from 'react'
import { initializeOneSignal, impostaNotifiche, isIOS, isInstallata } from './src/onesignal.js'

export default function InterruttoreNotifiche({ username, className }) {
  const [accese, setAccese] = useState(null) // null = non disponibile su questo dispositivo
  const daInstallare = isIOS() && !isInstallata()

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

  return (
    <button type="button" className={className} onClick={tocca}>
      {accese ? '\ud83d\udd14 Notifiche attive \u00b7 Disattiva' : '\ud83d\udd15 Attiva notifiche'}
    </button>
  )
}
