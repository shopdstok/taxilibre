const { Sequelize } = require('sequelize')
const pg = require('pg')
const path = require('path')
const dotenv = require('dotenv')
dotenv.config({ path: path.resolve(__dirname, '..', '..', '..', '.env'), override: false })
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env'), override: false })
const { logger } = require('../services/loggingService')
const { getStore } = require('../utils/asyncStorage')

const isProduction = process.env.NODE_ENV === 'production'
const isTest = process.env.NODE_ENV === 'test'

// ─── Validation des variables d'environnement ─────────────────────────────────
const validateEnv = () => {
  if (isTest) return true

  // Si DATABASE_URL est définie, c'est suffisant (cas Render)
  if (process.env.DATABASE_URL) {
    logger.info('✅ DATABASE_URL détectée, utilisation directe')
    return true
  }

  // Sinon on vérifie les variables individuelles
  const requiredVars = [
    ['DB_USER', 'POSTGRES_USER'],
    ['DB_PASSWORD', 'POSTGRES_PASSWORD'],
    ['DB_HOST', 'POSTGRES_HOST'],
    ['DB_PORT', 'POSTGRES_PORT'],
    ['DB_NAME', 'POSTGRES_DB']
  ]
  const missingVars = requiredVars
    .filter(names => !names.some(name => process.env[name]))
    .map(names => names[0])

  if (missingVars.length > 0) {
    logger.error(`❌ Variables manquantes : ${missingVars.join(', ')}`)
    logger.error('Définissez DATABASE_URL ou les variables DB_* individuelles')
    return false
  }

  return true
}

// ─── Vérification du fichier .env ────────────────────────────────────────────
const checkEnvFile = () => {
  const fs = require('fs')
  const envPaths = [
    path.resolve(__dirname, '..', '..', '..', '.env'),
    path.resolve(__dirname, '..', '..', '.env')
  ]
  if (!envPaths.some(envPath => fs.existsSync(envPath))) {
    logger.warn('Fichier .env introuvable; configurez les variables d’environnement requises')
  }
}

if (!isTest) {
  checkEnvFile()
  if (!validateEnv()) {
    logger.warn('⚠️  Démarrage avec des variables manquantes — la connexion va probablement échouer')
  }
}

// ─── Construction de l'URL de connexion ──────────────────────────────────────
const getDatabaseUrl = () => {
  // Priorité 1 : DATABASE_URL (Render, Heroku, etc.)
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL
  }

  // Priorité 2 : variables individuales
  const DB_USER = process.env.DB_USER || process.env.POSTGRES_USER
  const DB_PASSWORD = process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD
  const DB_HOST = process.env.DB_HOST || process.env.POSTGRES_HOST
  const DB_PORT = process.env.DB_PORT || process.env.POSTGRES_PORT
  const DB_NAME = process.env.DB_NAME || process.env.POSTGRES_DB

  if (!DB_USER || !DB_PASSWORD || !DB_HOST || !DB_PORT || !DB_NAME) {
    logger.error('❌ Impossible de construire DATABASE_URL : variables DB_* manquantes')
    process.exit(1) // inutile de continuer
  }

  return `postgresql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}`
}

// ─── Configuration SSL ────────────────────────────────────────────────────────
const configuredDbHost = process.env.DB_HOST || process.env.POSTGRES_HOST || (() => {
  try {
    return new URL(process.env.DATABASE_URL).hostname
  } catch {
    return ''
  }
})()
const isLocalDatabase = ['localhost', '127.0.0.1', '::1'].includes(configuredDbHost)
// DB_SSL=false disables SSL entirely (e.g. Postgres inside the same Docker
// network). Default keeps SSL required for non-local hosts in production.
const dbSslDisabled = process.env.DB_SSL === 'false'
const dialectOptions = isProduction
  ? {
      host: configuredDbHost,
      ssl: dbSslDisabled || isLocalDatabase ? false : { require: true, rejectUnauthorized: true },
      connectTimeout: 10000
    }
  : {
      connectTimeout: 10000
    }

// ─── Configuration du pool ────────────────────────────────────────────────────
const poolConfig = {
  max: isProduction ? 10 : 5,
  min: 0,
  acquire: 30000,
  idle: isProduction ? 5000 : 10000
}

// ─── Création de l'instance Sequelize ─────────────────────────────────────────
let sequelize

if (isTest) {
  // SQLite en mémoire pour les tests
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: ':memory:',
    logging: false
  })
} else {
  const databaseUrl = getDatabaseUrl()

  logger.info(`🔌 Connexion à la base : ${databaseUrl.replace(/:\/\/.*@/, '://***@')}`) // masque le mot de passe

  sequelize = new Sequelize(databaseUrl, {
    dialect: 'postgres',
    dialectModule: pg,
    logging: isProduction ? false : (msg) => logger.debug(msg),
    pool: poolConfig,
    dialectOptions
  })

  // ─── Configuration des variables de session pour RLS ────────────────────────
  // On utilise AsyncLocalStorage pour stocker l'utilisateur courant de la requête
  // et on définit les variables de session PostgreSQL à chaque acquisition de connexion
  if (sequelize.pool) {
    sequelize.pool.on('acquire', (connection) => {
      const store = getStore()
      const userId = store?.userId ?? ''
      const userRole = store?.userRole ?? ''

      // Utilisation de requêtes paramétrées pour éviter l'injection SQL
      connection.query(
        'SELECT set_config($1, $2, true)',
        ['app.user_id', userId],
        (err) => {
          if (err) {
            logger.error('Erreur lors de la définition de app.user_id:', err)
          }
        }
      )
      connection.query(
        'SELECT set_config($1, $2, true)',
        ['app.user_role', userRole],
        (err) => {
          if (err) {
            logger.error('Erreur lors de la définition de app.user_role:', err)
          }
        }
      )
    })
  }
}

// ─── Test de connexion ────────────────────────────────────────────────────────
const testConnection = async () => {
  try {
    await sequelize.authenticate()
    logger.info('✅ Connexion à la base de données réussie')
    return true
  } catch (error) {
    logger.error('❌ Impossible de se connecter à la base de données :', error.message)
    return false
  }
}

// ─── Synchronisation des modèles ──────────────────────────────────────────────
const syncModels = async (force = false) => {
  try {
    await sequelize.sync({ force })
    logger.info('✅ Modèles synchronisés')
    return true
  } catch (error) {
    logger.error('❌ Erreur de synchronisation des modèles :', error.message)
    return false
  }
}

// ─── Fermeture de la connexion ────────────────────────────────────────────────
const closeConnection = async () => {
  try {
    await sequelize.close()
    logger.info('✅ Connexion à la base fermée')
  } catch (error) {
    logger.warn('⚠️  Erreur lors de la fermeture de la connexion :', error.message)
  }
}

module.exports = {
  sequelize,
  Sequelize,
  testConnection,
  syncModels,
  closeConnection
}
