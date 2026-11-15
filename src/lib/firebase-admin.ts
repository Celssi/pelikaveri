import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

function appNamed(name: string) {
  return getApps().find(app => app.name === name);
}

function authApp() {
  return (
    appNamed('pelikaveri-auth') ??
    initializeApp(
      {
        credential: applicationDefault(),
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      },
      'pelikaveri-auth'
    )
  );
}

function dataApp() {
  return (
    appNamed('pelikaveri-data') ??
    initializeApp(
      {
        credential: applicationDefault(),
        projectId:
          process.env.FIREBASE_DATA_PROJECT ||
          process.env.GOOGLE_CLOUD_PROJECT ||
          'celssi',
      },
      'pelikaveri-data'
    )
  );
}

export async function verifyIdToken(token: string) {
  return getAuth(authApp()).verifyIdToken(token);
}

export function db() {
  return getFirestore(
    dataApp(),
    process.env.FIREBASE_DATA_DATABASE || 'pelikaveri'
  );
}
