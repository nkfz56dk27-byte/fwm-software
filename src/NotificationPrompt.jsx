import { useEffect, useState } from 'react'
import { initializeOneSignal, chiediPermesso, isIOS, isInstallata } from './src/onesignal.js'

const CHIESTO = 'notifiche_richiesta_unica'   // richiesta gia' fatta su questo dispositivo
const SPIEGATO = 'notifiche_istruzioni_ios'   // istruzioni iPhone chiuse (solo per questa sessione)

export default function NotificationPrompt() {
  const [tipo, setTipo] = useState(null)

  useEffect(() => {
    if (localStorage.getItem(CHIESTO)) return
    if (isIOS() && !isInstallata()) {
      if (!sessionStorage.getItem(SPIEGATO)) setTipo('ios')
      return
    }
    let montato = true
    initializeOneSignal().then((OneSignal) => {
      if (montato && OneSignal && OneSignal.Notifications.isPushSupported() && Notification.permission === 'default') {
        setTipo('chiedi')
      }
    })
    return () => { montato = false }
  }, [])

  if (!tipo) return null

  const chiudi = () => {
    if (tipo === 'ios') sessionStorage.setItem(SPIEGATO, '1')
    else localStorage.setItem(CHIESTO, '1')
    setTipo(null)
  }

  const attiva = () => {
    chiediPermesso()
    chiudi()
  }

  const bottone = { flex: 1, padding: 13, border: 'none', borderRadius: 'var(--glass-radius-pill, 100px)', fontSize: 15, fontWeight: 700, cursor: 'pointer' }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 10000 }}>
      <div role="dialog" aria-modal="true" style={{ background: 'rgba(255,255,255,0.92)', color: 'var(--glass-text-primary, #1c1c1e)', borderRadius: 'var(--glass-radius-lg, 28px)', boxShadow: 'var(--glass-shadow, 0 8px 32px rgba(0,0,0,0.12))', padding: 24, maxWidth: 360, width: '100%', textAlign: 'center' }}>
        <img src="/android-chrome-192x192.png" alt="FWM" width="96" height="96" style={{ display: 'block', margin: '0 auto 12px' }} />
        <h2 style={{ margin: '0 0 12px', fontSize: 20 }}>
          {tipo === 'ios' ? 'Aggiungi l\u2019app alla Home' : 'Vuoi attivare le notifiche?'}
        </h2>
        <p style={{ margin: '0 0 20px', color: 'var(--glass-text-secondary, #666)', lineHeight: 1.5 }}>
          {tipo === 'ios'
            ? 'Per ricevere le notifiche: tocca Condividi, poi "Aggiungi alla schermata Home" e apri l\u2019app dalla nuova icona.'
            : 'Riceverai gli avvisi anche quando l\u2019app \u00e8 chiusa.'}
        </p>
        <div style={{ display: 'flex', gap: 10 }}>
          {tipo === 'ios' ? (
            <button onClick={chiudi} style={{ ...bottone, background: 'var(--glass-accent-blue, #0A84FF)', color: '#fff' }}>Ho capito</button>
          ) : (
            <>
              <button onClick={chiudi} style={{ ...bottone, background: 'rgba(120,120,128,0.16)', color: 'var(--glass-text-primary, #1c1c1e)' }}>No, grazie</button>
              <button onClick={attiva} style={{ ...bottone, background: 'var(--glass-accent-blue, #0A84FF)', color: '#fff' }}>Attiva</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
