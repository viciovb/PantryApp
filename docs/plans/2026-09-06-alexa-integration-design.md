# Design Document: Integrazione Alexa per Pantry App

**Data:** 2026-09-06  
**Autore:** Antigravity  
**Stato:** In Approvazione  

---

## 1. Obiettivo
Consentire all'utente di aggiungere prodotti alla lista della spesa di Pantry App tramite comandi vocali rivolti ai propri dispositivi Amazon Echo/Alexa:
> *"Alexa, chiedi a Dispensa di aggiungere il latte"*  
> *"Alexa, aggiungi il pane alla Dispensa"*

---

## 2. Architettura e Flusso Dati

```
[Echo / Alexa Device]
        │
        ▼ (Voce: "Alexa, chiedi a Dispensa di aggiungere {prodotto}")
[Amazon Alexa Skill Kit (Cloud)]
        │ (Estrae lo slot 'prodotto' e invoca la Lambda gratuita di Alexa)
        ▼
[Alexa-hosted Node.js Lambda]
        │
        ▼ POST https://<tua-vm.ts.net>/api/alexa/shopping-list
        │ Headers: { "x-api-key": "<ALEXA_API_KEY>" }
        │ Body: { "item": "latte" }
[Pantry App Server (Express)]
        │ (Verifica API Key, categorizza automaticamente e inserisce in SQLite)
        ▼
[SQLite: shopping_list]
        │
        ▼ Risposta: { "success": true, "name": "Latte", "category": "Latticini & Uova" }
[Alexa risponde alla voce]: "Ho aggiunto latte alla lista della spesa!"
```

---

## 3. Componenti da Sviluppare

### A. Backend (`src/server`)
1. **Chiave API e Configurazione (`settings` table)**:
   - `alexa_api_key`: Token casuale generato automaticamente (o rigenerabile dall'utente) salvato nella tabella `settings`.
   - `alexa_enabled`: Toggle per abilitare/disabilitare l'endpoint.
2. **Nuova Route Express (`/api/alexa`)**:
   - `POST /api/alexa/shopping-list`:
     - Autenticazione: header `x-api-key` oppure query param `?api_key=...` confrontato con `alexa_api_key`.
     - Validazione: campo `item` (stringa non vuota).
     - Logica: categorizzazione automatica del prodotto (tramite `inferCategory()`) e inserimento nella tabella `shopping_list`.
     - Risposta: `{ success: true, message: "Aggiunto Latte alla lista della spesa", item: { id, name, category, ... } }`.
     - Error handling: `401 Unauthorized` se la chiave non è valida, `400 Bad Request` se il nome del prodotto è assente.
3. **Route Info/Settings (`/api/settings`)**:
   - Esposizione e gestione di `alexa_api_key` e `alexa_enabled`.

### B. Frontend (`src/client`)
1. **Nuova Sezione in Impostazioni (`SettingsView.tsx`)**:
   - Card **"Integrazione Assistente Vocale Alexa"**:
     - Switch on/off per attivare l'integrazione.
     - Visualizzazione dell'API Key con pulsante **Copia** e **Rigenera**.
     - Guida passo-passo visuale per creare la Skill in 3 minuti sulla console sviluppatori di Amazon.
     - Pulsante **"Copia Codice Skill (Node.js)"** e **"Copia Modello di Interazione (JSON)"** per incollarli direttamente su developer.amazon.com senza dover scrivere una riga di codice.

### C. Pacchetto Alexa Skill Pronto all'Uso (`docs/alexa/`)
1. `docs/alexa/interaction-model.json`: Modello vocale in italiano con Intent `AggiungiSpesaIntent` e slot `{prodotto}` preconfigurati con sinonimi e frasi di invocazione naturali.
2. `docs/alexa/index.js`: Codice completo per la funzione Lambda (compatibile con il template gratuito *Alexa-hosted Node.js* di Amazon) che chiama l'endpoint Funnel di Pantry App e gestisce le risposte vocali in italiano con cortesia e velocità.
3. `docs/alexa/README.md`: Guida con istruzioni passo-passo per il setup rapido.

---

## 4. Sicurezza
- L'endpoint `/api/alexa/shopping-list` è accessibile solo fornendo l'API Key corretta via `x-api-key`.
- Se l'integrazione è disattivata nelle impostazioni, le chiamate vengono rifiutate con `403 Forbidden`.
- Nessun dato sensibile (password, credenziali bancarie o cookie di sessione) viene memorizzato o scambiato.

---

## 5. Piano di Test
1. **Unit & Integration Test Backend (`tests/server/alexa.test.ts`)**:
   - Test autorizzazione con API key valida e non valida (401).
   - Test inserimento prodotto con successo e auto-categorizzazione (200).
   - Test rifiuto prodotto con nome vuoto (400).
   - Test disabilitazione integrazione (403).
2. **Frontend Test (`tests/client/SettingsView.test.tsx`)**:
   - Test rendering dei componenti di configurazione Alexa, copia token e istruzioni.
3. **Build & Regression Test**:
   - `npm run build` e `npm test` su tutta la suite (tutti i file di test).
