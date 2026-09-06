/* *
 * Skill Alexa per Pantry App
 * Host: Alexa-hosted (Node.js)
 * Permette di aggiungere prodotti alla lista della spesa vocalmente tramite Amazon Echo
 * */
const Alexa = require('ask-sdk-core');

// CONFIGURAZIONE: Inserisci qui l'URL di Tailscale Funnel della tua VM e la chiave API generata in Impostazioni
const PANTRY_URL = process.env.PANTRY_URL || 'https://<tua-vm>.ts.net/api/alexa/shopping-list';
const ALEXA_API_KEY = process.env.ALEXA_API_KEY || '<INSERISCI_QUI_LA_TUA_CHIAVE_API>';

// Funzione helper per chiamare l'API di Pantry App
async function aggiungiProdottoPantry(prodotto) {
  const response = await fetch(PANTRY_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ALEXA_API_KEY
    },
    body: JSON.stringify({ item: prodotto })
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Errore HTTP ${response.status}`);
  }

  return await response.json();
}

const LaunchRequestHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'LaunchRequest';
  },
  handle(handlerInput) {
    const speakOutput = 'Ciao! Sono Dispensa. Cosa vuoi aggiungere alla tua lista della spesa? Ad esempio puoi dire: aggiungi il latte.';
    return handlerInput.responseBuilder
      .speak(speakOutput)
      .reprompt('Dimmi cosa vuoi aggiungere alla spesa, oppure di stop per uscire.')
      .getResponse();
  }
};

const AggiungiSpesaIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
      && Alexa.getIntentName(handlerInput.requestEnvelope) === 'AggiungiSpesaIntent';
  },
  async handle(handlerInput) {
    const slots = handlerInput.requestEnvelope.request.intent.slots;
    const prodotto = slots && slots.prodotto && slots.prodotto.value;

    if (!prodotto) {
      return handlerInput.responseBuilder
        .speak('Non ho capito quale prodotto vuoi aggiungere. Prova a dire: aggiungi pane.')
        .reprompt('Quale prodotto vuoi aggiungere alla lista?')
        .getResponse();
    }

    try {
      const result = await aggiungiProdottoPantry(prodotto);
      const speakOutput = result.message || `Ho aggiunto ${prodotto} alla lista della spesa!`;

      return handlerInput.responseBuilder
        .speak(speakOutput)
        .getResponse();
    } catch (err) {
      console.error('Errore durante la chiamata a Pantry App:', err);
      return handlerInput.responseBuilder
        .speak(`Non sono riuscito a contattare la tua Dispensa. Verifica la connessione o che Tailscale sia attivo sulla tua macchina.`)
        .getResponse();
    }
  }
};

const HelpIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
      && Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.HelpIntent';
  },
  handle(handlerInput) {
    const speakOutput = 'Puoi dirmi: aggiungi il latte, oppure segna le uova nella lista della spesa. Cosa vuoi aggiungere?';
    return handlerInput.responseBuilder
      .speak(speakOutput)
      .reprompt(speakOutput)
      .getResponse();
  }
};

const CancelAndStopIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
      && (Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.CancelIntent'
        || Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.StopIntent');
  },
  handle(handlerInput) {
    const speakOutput = 'A presto!';
    return handlerInput.responseBuilder
      .speak(speakOutput)
      .getResponse();
  }
};

const FallbackIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest'
      && Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.FallbackIntent';
  },
  handle(handlerInput) {
    const speakOutput = 'Non ho capito bene. Puoi dirmi ad esempio: aggiungi latte alla lista della spesa.';
    return handlerInput.responseBuilder
      .speak(speakOutput)
      .reprompt('Cosa vuoi aggiungere alla spesa?')
      .getResponse();
  }
};

const SessionEndedRequestHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'SessionEndedRequest';
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder.getResponse();
  }
};

const ErrorHandler = {
  canHandle() {
    return true;
  },
  handle(handlerInput, error) {
    console.log(`Errore gestito: ${error.message}`);
    const speakOutput = 'Scusa, si è verificato un errore momentaneo. Riprova tra poco.';
    return handlerInput.responseBuilder
      .speak(speakOutput)
      .reprompt(speakOutput)
      .getResponse();
  }
};

exports.handler = Alexa.SkillBuilders.custom()
  .addRequestHandlers(
    LaunchRequestHandler,
    AggiungiSpesaIntentHandler,
    HelpIntentHandler,
    CancelAndStopIntentHandler,
    FallbackIntentHandler,
    SessionEndedRequestHandler
  )
  .addErrorHandlers(
    ErrorHandler
  )
  .lambda();
