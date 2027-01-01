import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCxaKUjY7JxOXt1sdF4IjrGo8fFtRuWS3Q',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'taxilibre-a0f78422.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'taxilibre-a0f78422',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'taxilibre-a0f78422.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '369166732726',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:369166732726:web:7c152efcf038b809244517',
}

const app = initializeApp(firebaseConfig)
const auth = getAuth(app)

export { auth }
export default app
