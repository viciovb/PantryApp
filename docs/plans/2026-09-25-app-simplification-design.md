# Design Document: Semplificazione Pantry App

**Data:** 2026-09-25  
**Stato:** Approvato  

---

## 1. Obiettivi

Semplificare radicalmente l'interfaccia e il flusso operativo dell'applicazione Pantry Hub rimuovendo complessità e funzionalità non necessarie, garantendo al contempo un'esperienza più veloce e focalizzata:
1. **Rimozione Food Waste:** Eliminare completamente il tracciamento degli sprechi e consumi alimentari dall'interfaccia utente (widget grafici, statistiche e modali correlati).
2. **Unificazione Categorie:** Eliminare la molteplicità delle categorie merceologiche e tutti i filtri correlati. Tutti i prodotti appartengono esclusivamente alla categoria generica `"Pantry"`.
3. **Rimozione Etichetta Brand / Negozio:** Non mostrare più marchi o negozi (es. Tesco, Morrison, ecc.) nella card del prodotto. Lasciare esclusivamente il nome del prodotto.
4. **Card Prodotto Minimale:** Mantenere sulla card solo due pulsanti d'azione:
   - **`Low`**: per contrassegnare il prodotto come in esaurimento/esaurito o ripristinarlo.
   - **`Elimina`**: per avviare l'eliminazione del prodotto.
   - Il clic sul nome o sul corpo della card apre il modal di modifica dettagli (nome, scadenza, note).
5. **Popup di Eliminazione con Inserimento Grocery List:** Alla pressione di "Elimina", mostrare un popup di conferma che chiede se inserire il prodotto nella lista della spesa (`shopping_list`) prima di eliminarlo dalla dispensa.

---

## 2. Architettura e Modifiche ai Componenti

### A. Componente `ItemCard.tsx`
- **Etichette:** Rimozione di `{item.brand}` e `{item.category}`.
- **Visualizzazione:** Mostra solo immagine/icona, `{item.name}`, indicatore di scadenza e badge `Low` se esaurito.
- **Interattività:**
  - `onClick` sul titolo o sulla card invoca `onEdit(item)`.
  - Rimozione controlli `+` e `-` di quantità (o pulsanti incrementali).
  - Rimozione pulsante `Grocery`, pulsante ricette `CookWithThis`, pulsante sprechi `LogWaste` e pulsante matita `Edit`.
  - Presenza esclusiva di due pulsanti:
    1. `<button onClick={handleLowClick}>Low</button>`
    2. `<button onClick={() => onDelete(item.id)}><Trash2 /></button>`

### B. Popup di Eliminazione `DeleteConfirmModal.tsx`
- Nuovo componente modale modale dedicato, reattivo e accessibile.
- **Props:**
  - `isOpen: boolean`
  - `itemName: string`
  - `onConfirmWithShoppingList: () => void` (Aggiunge alla spesa ed elimina)
  - `onConfirmDeleteOnly: () => void` (Elimina soltanto)
  - `onClose: () => void` (Annulla)
- **UI:**
  - Titolo chiaro con icona avviso/cestino.
  - Testo: *"Vuoi inserire **{itemName}** nella lista della spesa prima di eliminarlo?"*
  - 3 pulsanti:
    1. **"Aggiungi alla Spesa ed Elimina"** (stile primario emerald).
    2. **"Elimina soltanto"** (stile secondario slate/rose).
    3. **"Annulla"** (stile ghost/cancel).

### C. Rimozione Food Waste
- **Frontend:**
  - Rimozione import e rendering di `WasteStatsWidget` in `Dashboard.tsx`.
  - Rimozione di `WasteLogModal.tsx` e `EditWasteLogModal.tsx` dal flusso applicativo in `App.tsx`.
  - Rimozione degli stati `wasteStats`, `isWasteModalOpen`, `editingWasteLog` e delle chiamate API `getWasteStats()`, `logWaste()`, `updateWasteLog()`, `deleteWasteLog()`.
- **Backend:**
  - Mantenere le rotte esistenti in `src/server/routes/waste.ts` non toccate per salvaguardare lo schema del database e i test esistenti senza introdurre breaking change.

### D. Unificazione Categorie in "Pantry"
- **Creazione / Inserimento:**
  - In `ItemFormModal.tsx`, preimpostare la categoria su `"Pantry"` (rimuovendo il dropdown complesso delle categorie standard o nascondendolo).
  - Nel categorizzatore e nei flussi da Open Food Facts, Alexa e Telegram, la categoria assegnata di default è `"Pantry"`.
- **Filtri in `Dashboard.tsx` e `InventoryView.tsx`:**
  - Rimuovere i chip/pills di filtro per categoria.
  - Rimuovere i conteggi statistici per categoria.
  - Mantenere la ricerca testuale e i filtri di stato: "Tutti", "In Esaurimento (Low)", "In Scadenza (Expiring)".

---

## 3. Piano di Test e Verifica
1. **Unit & Component Testing:**
   - Aggiornare `ItemCard.test.tsx` verificando la presenza dei soli due pulsanti `Low` ed `Elimina`, l'apertura della modifica al clic sulla card e l'assenza del brand/categoria.
   - Creare o aggiornare i test per `DeleteConfirmModal` per verificare i 3 comportamenti (aggiunta a spesa + delete, solo delete, cancel).
   - Verificare che `Dashboard.test.tsx` e `InventoryView.test.tsx` funzionino senza riferimenti a waste e categorie.
2. **Test Regressione & Build:**
   - Esecuzione `npm test` su tutta la suite.
   - Esecuzione `npm run build` (`tsc` + `vite build`).
