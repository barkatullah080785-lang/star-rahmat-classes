
import { initializeApp } from "firebase/app";

import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider
} from "firebase/app-check";

import {
  initializeAuth,
  browserLocalPersistence
} from "firebase/auth";

import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend
} from "firebase/ai";

// FIREBASE CONFIG
const firebaseConfig = {
  apiKey: "AIzaSyBfmvWvh_mfgrHwL-u-L6syJVoyANYVL9M",
  authDomain: "star-rahmat-classes.firebaseapp.com",
  projectId: "star-rahmat-classes",
  storageBucket: "star-rahmat-classes.firebasestorage.app",
  messagingSenderId: "544427582033",
  appId: "1:544427582033:web:b04eddfe61584999c64e70",
  measurementId: "G-RQEF5GS908"
};

// INITIALIZE FIREBASE
const app = initializeApp(firebaseConfig);

// APP CHECK DEBUG MODE - ONLY LOCAL DEVELOPMENT
if (import.meta.env.DEV) {
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}

// INITIALIZE APP CHECK FIRST
export const appCheck = initializeAppCheck(app, {
  provider: new ReCaptchaEnterpriseProvider(
    "6Leefz0uAAAAAN_0vaol2wLS2peaGWsfBl8T0W8i"
  ),
  isTokenAutoRefreshEnabled: true
});

// FIREBASE AUTHENTICATION
export const auth = initializeAuth(app, {
  persistence: browserLocalPersistence
});

// FIRESTORE DATABASE
export const db = getFirestore(app);

// FIREBASE STORAGE
export const storage = getStorage(app);

// FIREBASE AI
const ai = getAI(app, {
  backend: new GoogleAIBackend()
});

export const model = getGenerativeModel(ai, {
  model: "gemini-3.5-flash-lite"
});
export const lessonModel = getGenerativeModel(ai, {
  model: "gemini-3.5-flash-lite",
  generationConfig: {
    responseMimeType: "application/json"
  }
});
export default app;
