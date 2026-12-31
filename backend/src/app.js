const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const compression = require('compression')
const { generalLimiter, authLimiter, sensitiveLimiter } = require('./middleware/rateLimiter')
const { errorHandler } = require('./middleware/errorMiddleware')
const { logger } = require('./services/loggingService')
const { run } = require('./utils/asyncStorage')

//
// Para ignorar Redis (no utilizado)
//
process.on('uncaughtException', (err) => {
  if (err.code === 'ECONNREFUSED' && err.address === '127.0.0.1' && err.port === 6379) {
    logger.warn('Redis ignorado (no utilizado)')
    return
  }
  logger.error('Error no manejado:', err)
})

process.on('unhandledRejection', (reason) => {
  if (reason.code === 'ECONNREFUSED' && reason.address === '127.0.0.1' && reason.port === 6379) {
    logger.warn('Redis ignorado (no utilizado)')
    return
  }
  logger.error('Rechazo no manejado:', reason)
})

const app = express()

// Cabeceras de seguridad
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:']
    }
  }
}))

// Configuración de CORS
app.use(cors({
  origin: function (origin, callback) {
    const configuredOrigins = [process.env.CORS_ORIGINS, process.env.CORS_ORIGIN]
      .filter(Boolean)
      .flatMap(value => value.split(',').map(origin => origin.trim()))
    const allowedOrigins = [
      'http://localhost',
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:3002',
      'http://localhost:5173',
      'http://localhost:5174',
      'http://127.0.0.1:5173',
      'http://127.0.0.1:5174',
      ...configuredOrigins,
      process.env.FRONTEND_URL,
      'https://taxilibre.com',
      'https://admin.taxilibre.com',
      'https://driver.taxilibre.com',
      'https://taxilibre.vercel.app',
      'https://passenger-web-sigma.vercel.app',
      'https://driver-web-alpha.vercel.app',
      'https://admin-dashboard-sandy-theta.vercel.app'
    ].filter(Boolean)

    if (!origin) return callback(null, true)

    // Local development: allow any localhost/127.0.0.1 port plus Pinokio's
    // https://<port>.localhost HTTPS proxy origins.
    if (
      process.env.NODE_ENV !== 'production' &&
      /^(https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?|https:\/\/\d+\.localhost)$/.test(origin)
    ) {
      return callback(null, true)
    }

    if (allowedOrigins.includes(origin)) {
      callback(null, true)
    } else {
      callback(new Error('Non autorisé par CORS'))
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}))

// Middleware pour l'analyse des corps de requête
app.use(compression())
app.use('/api/v1/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }))
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

// Importation des routes (nécessaire avant les middlewares qui utilisent req.user)
const authRoutes = require('./routes/auth.routes')
const userRoutes = require('./routes/userRoutes')
const driverRoutes = require('./routes/driverRoutes')
const rideRoutes = require('./routes/rides.routes')
const paymentRoutes = require('./routes/paymentRoutes')
const notificationRoutes = require('./routes/notificationRoutes')
const adminRoutes = require('./routes/adminRoutes')
const locationRoutes = require('./routes/locationRoutes')
const oauthRoutes = require('./routes/oauthRoutes')
const monitoringRoutes = require('./routes/monitoring')

// Trust proxy pour la détection d'IP
app.set('trust proxy', 1)

// Versionnage de l'API
app.use('/api/v1', (req, res, next) => {
  req.apiVersion = 'v1'
  next()
})

// Limiters (Redis-based)
app.use(generalLimiter)
app.use('/api/v1/auth', authLimiter)
app.use('/api/v1/oauth', authLimiter)
app.use('/api/v1/payments', sensitiveLimiter)
app.use('/api/v1/admin', sensitiveLimiter)
app.use('/api/v1/drivers', sensitiveLimiter)

// Middleware AsyncLocalStorage pour le RLS (doit être après l'auth si on veut le userId)
app.use((req, res, next) => {
  const store = {
    userId: req.user?.id ?? '',
    userRole: req.user?.role ?? ''
  }
  return run(store, () => {
    next()
  })
})

// Enregistrement des routes
app.use('/api/v1/auth', authRoutes)
app.use('/api/v1/users', userRoutes)
app.use('/api/v1/drivers', driverRoutes)
app.use('/api/v1/rides', rideRoutes)
app.use('/api/v1/payments', paymentRoutes)
app.use('/api/v1/notifications', notificationRoutes)
app.use('/api/v1/admin', adminRoutes)
app.use('/api/v1/location', locationRoutes)
app.use('/api/v1/oauth', oauthRoutes)
app.use('/api', monitoringRoutes)

app.get('/', (req, res) => {
  res.json({
    message: 'Bienvenido a la API de TaxiLibre',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  })
})

app.get('/api/health', (req, res) => {
  const dbReady = app.get('dbReady') === true
  res.status(200).json({ status: 'OK', db: dbReady ? 'connected' : 'connecting', timestamp: new Date().toISOString() })
})

// Endpoint de métricas
const client = require('prom-client')
const register = new client.Registry()

register.setDefaultLabels({
  app: 'taxilibre-backend'
})

client.collectDefaultMetrics({ register })

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Número total de solicitudes HTTP',
  labelNames: ['method', 'status_code']
})

app.use((req, res, next) => {
  res.on('finish', () => {
    httpRequestsTotal.inc({ method: req.method, status_code: res.statusCode })
  })
  next()
})

app.get('/metrics', async (req, res) => {
  try {
    const metrics = await register.metrics()
    res.set('Content-Type', register.contentType)
    res.end(metrics)
  } catch (ex) {
    res.status(500).end(ex)
  }
})

// Manejador de 404
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Ruta no encontrada'
  })
})

// Middleware de manejo de errores
app.use(errorHandler)

module.exports = app
