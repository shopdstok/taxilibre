'use strict'

/**
 * Migration Script: Create/Update TaxiLibre Database Schema
 * Uses Sequelize sync to create/update tables based on models
 */

const { logger } = require('../services/loggingService')

// Import dynamique pour éviter les erreurs circulaires
let sequelize

async function migrate () {
  try {
    // Import de la configuration de la base de données
    ({ sequelize } = require('../config/database'))

    // Enregistrer tous les modèles pour que sync() crée les tables
    require('../models')

    // Test de la connexion
    console.log('[MIGRATION] Testing database connection...')
    await sequelize.authenticate()
    console.log('[MIGRATION] � ✓ Database connection successful')

    console.log('[MIGRATION] Creating missing model tables without altering existing tables...')
    await sequelize.sync()
    console.log('[MIGRATION] Model bootstrap completed. Versioned SQL migrations still require explicit review and application.')

    // Afficher un résumé des tables créées/mises à jour
    console.log('[MIGRATION] Migration completed successfully')
    console.log('[MIGRATION] Created/updated tables:')
    console.log('[MIGRATION]   - users')
    console.log('[MIGRATION]   - drivers')
    console.log('[MIGRATION]   - vehicles')
    console.log('[MIGRATION]   - rides')
    console.log('[MIGRATION]   - payments')
    console.log('[MIGRATION]   - ratings')
    console.log('[MIGRATION]   - promotions')
    console.log('[MIGRATION]   - Plus existing tables from previous version')

    return true
  } catch (error) {
    console.error('[MIGRATION] � ✗ Migration failed:', error.message)
    // Ne pas bloquer le démarrage de l'application en cas d'échec de migration
    // Mais logger l'erreur pour debugging
    logger.error('[MIGRATION] Migration failed:', error)
    return false
  }
}

// Exporter la fonction pour utilisation dans d'autres scripts
module.exports = migrate

// Exécution directe : node scripts/migrate.js
if (require.main === module) {
  migrate()
    .then(success => {
      if (success) {
        console.log('[MIGRATION] Process completed')
        process.exit(0)
      } else {
        console.log('[MIGRATION] Process completed with errors')
        process.exit(1)
      }
    })
    .catch(err => {
      console.error('[MIGRATION] Fatal error:', err.message)
      process.exit(1)
    })
}
