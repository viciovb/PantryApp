# Guida Configurazione Skill Alexa per Pantry App

Questa guida ti permette di configurare in circa 5 minuti una Skill Alexa privata e gratuita per aggiungere prodotti alla tua lista della spesa con la voce da qualsiasi Amazon Echo o dall'app Alexa.

---

## 1. Abilita Tailscale Funnel sulla tua VM

Per permettere ai server sicuri di Amazon Alexa di raggiungere la tua applicazione (senza aprire porte sul router di casa):

Sulla tua macchina virtuale, esegui nel terminale:
```bash
tailscale funnel --bg 3000
```

Tailscale ti restituirà il tuo URL pubblico HTTPS, ad esempio:
`https://tua-macchina.ts.net`

L'endpoint da configurare per Alexa sarà:
`https://tua-macchina.ts.net/api/alexa/shopping-list`

---

## 2. Crea la Skill sulla Console Sviluppatori Amazon

1. Vai su **[developer.amazon.com/alexa/console/ask](https://developer.amazon.com/alexa/console/ask)** e accedi con il tuo account Amazon.
2. Clicca sul pulsante **Create Skill** (Crea Skill).
3. Impostazioni della Skill:
   - **Skill name**: `Dispensa`
   - **Primary locale**: `Italian (IT)`
   - **Experience**: Seleziona `Other` -> `Custom`
   - **Hosting service**: Seleziona **`Alexa-hosted (Node.js)`** (completamente gratuito, gestito da Amazon, non richiede account AWS separato).
4. Clicca su **Next** in alto a destra e poi su **Create Skill**.

---

## 3. Configura il Modello Vocale (Interaction Model)

1. Nel menu a sinistra della console Alexa, vai su **Interaction Model** -> **JSON Editor**.
2. Cancella il testo presente e incolla l'intero contenuto del file `docs/alexa/interaction-model.json`.
3. Clicca su **Save Model** in alto e poi su **Build Model**.

---

## 4. Incolla il Codice della Skill

1. Nella barra di navigazione in alto della console, clicca sulla scheda **Code**.
2. Apri il file `index.js` nell'editor web.
3. Sostituisci il contenuto incollando il codice di `docs/alexa/index.js`.
4. All'inizio del file, imposta le due variabili:
   - `PANTRY_URL`: `https://tua-macchina.ts.net/api/alexa/shopping-list`
   - `ALEXA_API_KEY`: la tua chiave generata nella sezione **Impostazioni** di Pantry App.
5. Clicca su **Save** e poi su **Deploy**.

---

## 5. Prova subito la tua Skill!

1. Clicca sulla scheda **Test** in alto.
2. Imposta il menu a tendina "Test is disabled for this skill" su **Development**.
3. Puoi testare digitando o parlando nel simulatore:
   - *"apri dispensa"*
   - *"chiedi a dispensa di aggiungere il latte"*
   - *"chiedi a dispensa di aggiungere le mele"*
4. **La skill è già attiva automaticamente su tutti i tuoi dispositivi Amazon Echo fisici** associati al tuo account Amazon, senza bisogno di pubblicarla!

### Frasi supportate:
- *"Alexa, chiedi a Dispensa di aggiungere il pane"*
- *"Alexa, chiedi a Dispensa di aggiungere il latte alla spesa"*
- *"Alexa, di' a Dispensa di segnare le uova"*
- *"Alexa, apri Dispensa"* -> *"Aggiungi biscotti"*
