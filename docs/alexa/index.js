/* *
 * Skill Alexa per Pantry App
 * Host: Alexa-hosted (Node.js)
 * Permette di aggiungere prodotti alla lista della spesa vocalmente tramite Amazon Echo
 * */
const Alexa = require('ask-sdk-core');
const https = require('https');
const http = require('http');
const dns = require('dns');

// Forza la risoluzione DNS a preferire sempre IPv4 (evita stalli su record AAAA in Lambda)
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

// CONFIGURAZIONE: Inserisci qui l'URL di Tailscale Funnel della tua VM e la chiave API generata in Impostazioni
const PANTRY_URL = process.env.PANTRY_URL || 'https://<tua-vm>.ts.net/api/alexa/shopping-list';
const ALEXA_API_KEY = process.env.ALEXA_API_KEY || '<INSERISCI_QUI_LA_TUA_CHIAVE_API>';

// Funzione helper per chiamare l'API di Pantry App
function aggiungiProdottoPantry(prodotto) {
  return new Promise((resolve, reject) => {
    try {
      const parsedUrl = new URL(PANTRY_URL);
      const isHttps = parsedUrl.protocol === 'https:';
      const client = isHttps ? https : http;
      const postData = JSON.stringify({ item: prodotto });

      // In Node.js family: 4 va passato nell'Agent per forzare IPv4 a livello socket
      const agent = isHttps
        ? new https.Agent({ family: 4, keepAlive: false })
        : new http.Agent({ family: 4, keepAlive: false });

      const options = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (isHttps ? 443 : 80),
        path: parsedUrl.pathname + parsedUrl.search,
        method: 'POST',
        agent: agent,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          'x-api-key': ALEXA_API_KEY
        },
        timeout: 2500 // Max 2.5s per rientrare prima del timeout di 3s di AWS Lambda
      };

      const req = client.request(options, (res) => {
        let responseBody = '';
        res.on('data', (chunk) => { responseBody += chunk; });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(responseBody);
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(parsed);
            } else {
              reject(new Error(parsed.error || ('Errore HTTP ' + res.statusCode)));
            }
          } catch (e) {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve({ message: responseBody });
            } else {
              reject(new Error('Errore HTTP ' + res.statusCode));
            }
          }
        });
      });

      req.on('error', (err) => {
        reject(err);
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Timeout connessione alla Dispensa (superati 2.5s)'));
      });

      req.write(postData);
      req.end();
    } catch (err) {
      reject(err);
    }
  });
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
    console.error('ERRORE LAMBDA GESTITO:', error);
    const speakOutput = 'Scusa, si è verificato un errore momentaneo. Riprova tra poco.';
    return handlerInput.responseBuilder
      .speak(speakOutput)
      .reprompt(speakOutput)
      .getResponse();
  }
};

const LoggingRequestInterceptor = {
  process(handlerInput) {
    console.log('REQUEST ENVELOPE:', JSON.stringify(handlerInput.requestEnvelope));
  }
};

const LoggingResponseInterceptor = {
  process(handlerInput, response) {
    console.log('RESPONSE BUILDER:', JSON.stringify(response));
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
  .addRequestInterceptors(LoggingRequestInterceptor)
  .addResponseInterceptors(LoggingResponseInterceptor)
  .lambda();
