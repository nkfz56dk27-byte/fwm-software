import React from 'react'
import dispWeekendSVG from './assets/disp-weekend.svg'
import dispGeneraleSVG from './assets/disp-generale.svg'

// Sottomenu "Disponibilità": schermata a sé, stesso schema di
// ClassificheMainMenuView (sfondo FWM, tasto Indietro, card della Home).
// Due scelte: Weekend (schermata esistente) e Generale (settimana tipo).
export default function DisponibilitaMenu({ isMobile, notificheNonLette = 0, onBack, onOpenWeekend, onOpenGenerale }) {
  const larghezzaCard = isMobile ? '296px' : '300px'

  const badge = notificheNonLette > 0 && (
    <div
      style={{
        position: 'absolute', top: '15px', right: '15px', zIndex: 10,
        background: '#FF3B30', color: 'white', borderRadius: '50%',
        width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '14px', fontWeight: 'bold', boxShadow: '0 2px 8px rgba(255,59,48,0.4)'
      }}
    >
      {notificheNonLette}
    </div>
  )

  return (
    <div
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        backgroundImage: 'url(/sfondo-fwm.jpg)', backgroundSize: 'cover', backgroundPosition: 'center',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: isMobile ? 'flex-start' : 'center',
        padding: isMobile ? '16px' : '40px',
        paddingTop: isMobile ? 'calc(env(safe-area-inset-top, 0px) + 70px)' : '40px',
        paddingBottom: isMobile ? 'calc(100px + env(safe-area-inset-bottom, 0px))' : '40px',
        overflowY: 'auto', WebkitOverflowScrolling: 'touch', boxSizing: 'border-box'
      }}
    >
      <button className="page-back-button" onClick={onBack}>Indietro</button>

      <div
        style={{
          display: 'flex', flexDirection: isMobile ? 'column' : 'row',
          gap: isMobile ? '10px' : '40px', justifyContent: 'center', alignItems: 'center'
        }}
      >
        <div
          className="home-card card-purple"
          onClick={onOpenWeekend}
          style={{ cursor: 'pointer', position: 'relative', width: larghezzaCard, minWidth: larghezzaCard }}
        >
          {badge}
          <div className="card-icon-wrapper">
            <img
              src={dispWeekendSVG}
              alt="Disponibilità Weekend"
              style={{ width: '52px', height: '52px', filter: 'brightness(0) invert(1)' }}
            />
          </div>
          <h3 className="card-title">WEEKEND</h3>
          <p className="card-subtitle">{'Segna la tua disponibilità\nper i weekend di gara'}</p>
        </div>

        <div
          className="home-card card-purple"
          onClick={onOpenGenerale}
          style={{ cursor: 'pointer', position: 'relative', width: larghezzaCard, minWidth: larghezzaCard }}
        >
          <div className="card-icon-wrapper">
            <img
              src={dispGeneraleSVG}
              alt="Disponibilità Generale"
              style={{ width: '52px', height: '52px', filter: 'brightness(0) invert(1)' }}
            />
          </div>
          <h3 className="card-title">GENERALE</h3>
          <p className="card-subtitle">{'La tua settimana tipo,\nvalida in tutte le settimane'}</p>
        </div>
      </div>
    </div>
  )
}
