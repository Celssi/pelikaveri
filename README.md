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

Palvelu: https://pelikaveri-pavffzuheq-lz.a.run.app

Push `main`-haaraan käynnistää Cloud Buildin, kun GitHub-repo on kerran kytketty Cloud Buildiin:

1. [Yhdistä repo](https://console.cloud.google.com/cloud-build/triggers;region=global/connect?project=celssi) ja valitse `Celssi/pelikaveri`.
2. Luo trigger:

```bash
gcloud builds triggers create github \
  --name=pelikaveri \
  --repo-name=pelikaveri \
  --repo-owner=Celssi \
  --branch-pattern='^main$' \
  --build-config=cloudbuild.yaml \
  --project=celssi \
  --region=global \
  --service-account=projects/celssi/serviceAccounts/334017779319-compute@developer.gserviceaccount.com
```

Sen jälkeen push rakentaa imagen ja päivittää Cloud Run -palvelun `pelikaveri` alueelle `europe-north1`.
