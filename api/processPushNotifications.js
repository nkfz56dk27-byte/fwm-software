// API Route per Vercel: processa notifiche push da tabella push_disponibilita_weekend
import { createClient } from '@supabase/supabase-js';
import fetch from 'node-fetch';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ONESIGNAL_API_KEY = process.env.ONESIGNAL_API_KEY;
// Stesso app_id usato in send-rss-push.js: se la env var non è impostata su
// questa function, usiamo lo stesso valore come fallback invece di mandare
// app_id undefined a OneSignal (che altrimenti fallisce silenziosamente
// notifica per notifica, salvandole come 'error' senza dare un motivo chiaro).
const ONESIGNAL_APP_ID = process.env.ONESIGNAL_APP_ID || '32bc9e36-a2ac-449c-a07c-70168b9b3e37';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// fetch() nativo/node-fetch con l'opzione `timeout` non è affidabile su tutte
// le versioni. Senza un vero timeout, una chiamata a OneSignal lenta o che
// non risponde blocca l'esecuzione senza limiti: è la causa più probabile
// del fallimento del cron. Questo helper impone un timeout reale.
async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Esegue fn su ogni elemento di items con al massimo `limit` esecuzioni in
// parallelo, invece che una alla volta in sequenza (che è ciò che sommava i
// tempi di tutte le notifiche di tutte le tabelle fino al timeout).
async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const current = index++;
      results[current] = await fn(items[current], current);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function sendOneSignalNotification({ title, body, url = '/', data = {}, targetUsers = [], targetAll = false, notificationType = 'info' }) {
  const useTargeting = notificationType === 'rss_filter'
    && Array.isArray(targetUsers)
    && targetUsers.length > 0
    && !targetAll;
  const payload = {
    app_id: ONESIGNAL_APP_ID,
    headings: { it: title, en: title, default: title },
    contents: { it: body, en: body, default: body },
    subtitle: { it: body, en: body, default: body },
    url,
    data,
    included_segments: useTargeting ? undefined : ['All'],
    filters: useTargeting
      ? targetUsers.map((username, i) => [
          { field: 'tag', key: 'username', relation: '=', value: username },
          ...(i < targetUsers.length - 1 ? [{ operator: 'OR' }] : [])
        ]).flat()
      : undefined
  };

  const res = await fetchWithTimeout('https://onesignal.com/api/v1/notifications', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Basic ${ONESIGNAL_API_KEY}`
    },
    body: JSON.stringify(payload)
  }, 8000);

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OneSignal API error: ${err}`);
  }
  return res.json();
}

// ───────── Promemoria "articoli critici" ─────────
// Un promemoria vecchio di oltre questa soglia non ha più senso: si salta.
const MAX_RITARDO_CRITICI_MS = 12 * 60 * 60 * 1000;

// true  = ci sono ancora articoli critici liberi (per quella giornata, se indicata) → si invia
// false = non ce ne sono più → non si invia
// null  = il controllo è fallito → si lascia pending e si riprova al prossimo giro
async function ciSonoCriticiLiberi(notif) {
  let dati = notif.data;
  if (typeof dati === 'string') {
    try { dati = JSON.parse(dati); } catch { dati = {}; }
  }
  const weekendId = dati && dati.weekend_id;
  if (!weekendId) return true; // notifica senza riferimento al weekend: comportamento di prima
  let query = supabase
    .from('articoli')
    .select('id', { count: 'exact', head: true })
    .eq('weekend_id', weekendId)
    .eq('critico', true)
    .eq('stato', 'libero');
  if (dati.giorno) query = query.eq('giorno', dati.giorno);
  const { count, error } = await query;
  if (error) {
    console.error(`❌ [PUSH] Controllo articoli critici fallito (notifica ${notif.id}):`, error);
    return null;
  }
  return (count || 0) > 0;
}

// Segna una notifica come non inviata di proposito. Se la colonna status non
// accetta il valore 'skipped', ripiega su 'sent' così non resta pending.
async function segnaSaltata(tableName, id, motivo) {
  console.log(`⏭️ [PUSH] Notifica ${id} saltata: ${motivo}`);
  const { error } = await supabase.from(tableName).update({ status: 'skipped', error: motivo }).eq('id', id);
  if (error) {
    await supabase.from(tableName).update({ status: 'sent' }).eq('id', id);
  }
}

// Processa in parallelo (concorrenza limitata) tutte le notifiche pending di
// UNA tabella, aggiornando lo stato di ciascuna in base all'esito.
async function processaTabella(tableName, notifiche, buildPayload) {
  let sentCount = 0;
  await mapWithConcurrency(notifiche || [], 5, async (notif) => {
    try {
      await sendOneSignalNotification(buildPayload(notif));
      sentCount++;
      await supabase.from(tableName).update({ status: 'sent' }).eq('id', notif.id);
    } catch (err) {
      console.error(`❌ [PUSH] Errore notifica ${notif.id} (${tableName}):`, err);
      await supabase.from(tableName).update({ status: 'error', error: err.message }).eq('id', notif.id);
    }
  });
  return sentCount;
}

export default async function handler(req, res) {
  const start = Date.now();
  try {
    if (!ONESIGNAL_API_KEY) {
      // Prima veniva lanciato a livello di modulo (fuori da ogni try/catch):
      // se la env var mancava, la function falliva al caricamento stesso,
      // prima ancora di poter rispondere con un errore leggibile.
      throw new Error('ONESIGNAL_API_KEY non impostata');
    }

    // Prendi tutte le notifiche pending da tutte e tre le tabelle
    const { data: weekendNotifications, error: errorWeekend } = await supabase
      .from('push_disponibilita_weekend')
      .select('*')
      .eq('status', 'pending');
    if (errorWeekend) throw errorWeekend;

    const { data: accreditiNotifications, error: errorAccrediti } = await supabase
      .from('push_calendario_accrediti')
      .select('*')
      .eq('status', 'pending');
    if (errorAccrediti) throw errorAccrediti;

    // Solo le notifiche senza orario o con orario già arrivato: quelle programmate per il
    // futuro (es. promemoria articoli critici del giorno dopo) restano in coda.
    const adesso = new Date();
    const { data: generalPending, error: errorGeneral } = await supabase
      .from('push_notifications')
      .select('*')
      .eq('status', 'pending')
      .or(`scheduled_for.is.null,scheduled_for.lte.${adesso.toISOString()}`);
    if (errorGeneral) throw errorGeneral;

    // Promemoria "articoli critici": parte solo se per quella giornata ci sono ancora
    // articoli critici liberi; altrimenti viene saltato.
    const generalNotifications = [];
    for (const notif of generalPending || []) {
      if (notif.notification_type !== 'articoli_critici') {
        generalNotifications.push(notif);
        continue;
      }
      const quando = notif.scheduled_for ? new Date(notif.scheduled_for).getTime() : null;
      if (quando && adesso.getTime() - quando > MAX_RITARDO_CRITICI_MS) {
        await segnaSaltata('push_notifications', notif.id, 'promemoria scaduto da troppo tempo');
        continue;
      }
      const esito = await ciSonoCriticiLiberi(notif);
      if (esito === true) {
        generalNotifications.push(notif);
      } else if (esito === false) {
        await segnaSaltata('push_notifications', notif.id, 'nessun articolo critico libero');
      }
      // esito === null: resta pending
    }

    // Le tre tabelle vengono processate in parallelo tra loro (oltre alla
    // concorrenza interna su ogni singola tabella), invece che una dopo
    // l'altra in sequenza.
    const [sentWeekend, sentAccrediti, sentGeneral] = await Promise.all([
      processaTabella('push_disponibilita_weekend', weekendNotifications, (notif) => ({
        title: notif.title,
        body: notif.body,
        url: '/',
        data: {
          tipo: notif.notification_type || 'info',
          timestamp: new Date().toISOString()
        }
      })),
      processaTabella('push_calendario_accrediti', accreditiNotifications, (notif) => ({
        title: notif.title,
        body: notif.body,
        url: '/',
        data: {
          tipo: notif.notification_type || 'info',
          timestamp: new Date().toISOString()
        }
      })),
      processaTabella('push_notifications', generalNotifications, (notif) => ({
        title: notif.title,
        body: notif.body,
        url: '/',
        data: {
          tipo: notif.notification_type || 'info',
          timestamp: new Date().toISOString()
        },
        targetUsers: notif.target_users || [],
        targetAll: notif.target_all,
        notificationType: notif.notification_type || 'info'
      }))
    ]);

    const sent = sentWeekend + sentAccrediti + sentGeneral;
    const end = Date.now();
    res.status(200).json({ success: true, sent, durationMs: end - start });
  } catch (err) {
    console.error('❌ [PUSH] Errore processPushNotifications:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}
