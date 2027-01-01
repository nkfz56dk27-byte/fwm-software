import campanellaOn from './assets/campanella-on.svg'
import campanellaOff from './assets/campanella-off.svg'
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

  const azione = { flex: 1, padding: '10px 12px', border: 'none', borderRadius: 100, fontSize: 13, fontWeight: 700, cursor: 'pointer', color: '#fff' }

  if (!pallino) {
    return (
      <div ref={riquadro}>
        <button type="button" className={className} aria-expanded={aperto}
          onClick={() => (daInstallare ? tocca() : setAperto(!aperto))}
          style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span><img src={accese ? campanellaOn : campanellaOff} alt="" width="24" height="24" style={{ display: 'inline-block', verticalAlign: 'middle' }} /> Notifiche</span>
          style={{ display: 'inline-block', verticalAlign: 'middle', filter: 'brightness(0) invert(1)' }}
          <span style={{ fontSize: 14, fontWeight: 600, color: accese ? '#30D158' : '#aeaeb2' }}>{accese ? 'Attivate' : 'Disattivate'} ›</span>
        </button>
        {aperto && (
          <div style={{ margin: '8px 0', padding: 14, borderRadius: 18, background: 'rgba(120,120,128,0.12)', textAlign: 'center' }}>
            <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 12, color: '#fff' }}>
              {accese ? 'Vuoi disattivare le notifiche su questo telefono?' : 'Vuoi attivare le notifiche su questo telefono?'}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" onClick={() => setAperto(false)} style={{ ...azione, minHeight: 44, background: '#8e8e93' }}>Annulla</button>
              <button type="button" onClick={() => { setAperto(false); tocca() }} style={{ ...azione, minHeight: 44, background: accese ? '#FF3B30' : '#0A84FF' }}>
                {accese ? 'Disattiva' : 'Attiva'}
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  const molla = 'cubic-bezier(0.34, 1.4, 0.64, 1)' // leggero rimbalzo

  // Un unico elemento che da pallino si allarga fino a diventare il pannello
  return (
    <div ref={riquadro} style={{ position: 'relative', width: 40, height: 40, flexShrink: 0 }}>
      <div style={{
        position: 'absolute', top: 0, right: 0, overflow: 'hidden', zIndex: 1000,
        width: aperto ? 300 : 40, height: aperto ? 140 : 40, borderRadius: aperto ? 32 : 20,
        background: aperto ? '#000' : 'rgba(0,0,0,0.55)', color: '#fff',
        boxShadow: aperto ? '0 14px 40px rgba(0,0,0,0.45)' : '0 4px 14px rgba(0,0,0,0.35)',
        transition: `width .45s ${molla}, height .45s ${molla}, border-radius .45s ease, background .25s, box-shadow .25s`,
      }}>
        <button type="button" onClick={() => setAperto(!aperto)} aria-expanded={aperto} aria-label="Notifiche" title="Notifiche"
          style={{ position: 'absolute', top: aperto ? 14 : 0, right: aperto ? 14 : 0, width: 40, height: 40, padding: 0, border: 'none', borderRadius: '50%', zIndex: 2,
            background: aperto ? 'rgba(255,255,255,0.14)' : 'transparent', fontSize: 17, cursor: 'pointer', transition: 'top .3s, right .3s, background .3s' }}>
          style={{ display: 'inline-block', verticalAlign: 'middle', filter: 'brightness(0) invert(1)' }}
          <img src={accese ? campanellaOn : campanellaOff} alt="" width="26" height="26" style={{ display: 'inline-block', verticalAlign: 'middle' }} />
        </button>
        <div style={{ width: 300, height: 140, boxSizing: 'border-box', padding: 16, position: 'absolute', top: 0, right: 0, textAlign: 'left',
          opacity: aperto ? 1 : 0, visibility: aperto ? 'visible' : 'hidden', pointerEvents: aperto ? 'auto' : 'none',
          transition: aperto ? 'opacity .25s .15s, visibility 0s' : 'opacity .1s, visibility 0s .1s' }}>
          <div style={{ paddingRight: 48, minHeight: 58 }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{accese ? 'Notifiche attivate' : 'Notifiche disattivate'}</div>
            <div style={{ fontSize: 12, color: '#aaa', marginTop: 4 }}>
              {accese ? 'Vuoi disattivarle su questo dispositivo?' : 'Vuoi attivarle su questo dispositivo?'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10, position: 'relative', zIndex: 1 }}>
            <button type="button" onClick={() => setAperto(false)} style={{ ...azione, background: 'rgba(255,255,255,0.16)' }}>Annulla</button>
            <button type="button" onClick={() => { setAperto(false); tocca() }} style={{ ...azione, background: accese ? '#FF3B30' : '#0A84FF' }}>
              {accese ? 'Disattiva' : 'Attiva'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
