# Pelikaveri

Lautapelien sääntöavustaja. Lisää peli ja sen sääntö-PDF, ja kysy säännöistä. Jokaisella pelillä on yksi keskustelu, joka jää muistiin.

Kirjautuminen on rajattu osoitteisiin `lauri.mukkala.fi@gmail.com` ja `henna.ahlqvist@gmail.com`. Google-kirjautuminen käyttää Kirjaston Firebase-projektia. Pelit, palaset ja viestit ovat Firestore-tietokannassa `pelikaveri` (projekti `celssi`, kokoelma `pelikaveriGames`). Asiakas ei kirjoita tietokantaan. PDF:t ovat bucketissa `gs://celssi-pelikaveri`. Claude käyttää samaa avainta kuin auto-dm.

## Paikallinen ajo

```bash
cp .env.example .env.local
npm install
npm run dev
```

## Julkaisu

Push `main`-haaraan käynnistää Cloud Buildin projektissa `celssi`. Se rakentaa imagen ja päivittää Cloud Run -palvelun `pelikaveri` alueelle `europe-north1`.
