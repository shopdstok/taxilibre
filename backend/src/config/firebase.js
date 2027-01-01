'use strict'

const admin = require('firebase-admin')
const path = require('path')
const fs = require('fs')
const { logger } = require('../services/loggingService')

let adminApp = null

/**
 * Initialise le Firebase Admin SDK.
 * Préfère un fichier de compte de service (clé privée), sinon utilise les
 * variables d'environnement FIREBASE_* (projet, client_email, private_key).
 */
function initFirebaseAdmin () {
  if (adminApp) return adminApp

  let credential = null

  // 1. Chercher un fichier de compte de service (clé privée générée dans la console)
  const possiblePaths = [
    path.resolve(__dirname, 'firebase-service-account.json'),          // backend/src/
    path.resolve(__dirname, '..', 'firebase-service-account.json'),     // backend/
    path.resolve(__dirname, '..', '..', 'firebase-service-account.json'), // racine du projet
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH,
  ]

  for (const p of possiblePaths) {
    if (p && fs.existsSync(p)) {
      try {
        credential = admin.credential.cert(require(p))
        logger.info(`[Firebase] Admin SDK initialized with service account: ${p}`)
        break
      } catch (e) {
        logger.warn(`[Firebase] Failed to load service account from ${p}: ${e.message}`)
      }
    }
  }

  // 2. Fallback sur les variables d'environnement individuelles
  if (!credential && process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
    credential = admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY,
    })
    logger.info('[Firebase] Admin SDK initialized from environment variables')
  }

  if (!credential) {
    throw new Error('[Firebase] No Firebase Admin credentials found. Place a service-account JSON file or set FIREBASE_* env vars.')
  }

  adminApp = admin.initializeApp({
    credential,
    projectId: process.env.FIREBASE_PROJECT_ID,
  })

  return adminApp
}

function getAuth () {
  if (!adminApp) initFirebaseAdmin()
  return adminApp.auth()
}

module.exports = { initFirebaseAdmin, getAuth }
