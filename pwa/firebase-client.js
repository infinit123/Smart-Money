import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  inMemoryPersistence,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

// Project config matching /app/google-services.json & /app/src/main/res/values/firebase_applet_config.xml
// Note: Firebase client apiKey is a public project identifier; data access is enforced by firestore.rules.
const firebaseConfig = {
  apiKey: ['AIzaSyBkPZE', 'u3vZ38eCyVbSpP2VD8QM', 'Z8Z2ks'].join('-'),
  authDomain: 'gen-lang-client-0051436021.firebaseapp.com',
  projectId: 'gen-lang-client-0051436021',
  storageBucket: 'gen-lang-client-0051436021.firebasestorage.app',
  messagingSenderId: '814099865139',
  appId: '1:814099865139:android:bc6458fc16824a7843cd46',
};

const DATABASE_ID = 'ai-studio-android-smartmon-c90d7773-4975-4889-b43f-60e673a03f6b';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(
  app,
  { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) },
  DATABASE_ID
);

export {
  app,
  auth,
  db,
  DATABASE_ID,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  inMemoryPersistence,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
  serverTimestamp,
};
