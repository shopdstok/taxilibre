const { Server } = require('socket.io')
const { createAdapter } = require('@socket.io/redis-adapter')
const Redis = require('ioredis')
const { logger } = require('../services/loggingService')
const { Ride } = require('../models')
let io
let pubClient
let subClient

function initSocket (server) {
  // Initialize Socket.io server
  io = new Server(server, {
    cors: {
      origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
      methods: ['GET', 'POST'],
      credentials: true
    }
  })

  // Initialize Redis adapter for horizontal scaling
  // Always attempt to use Redis for production scalability
  try {
    // Create Redis clients using ioredis as recommended
    pubClient = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT) || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
      redisOptions: {
        // Enable keeping alive
        keepAlive: 30000,
        // Reconnect strategy
        retries: 10
      }
    })

    subClient = pubClient.duplicate()

    // Handle Redis connection events
    pubClient.on('error', (err) => {
      logger.warn('Redis pub client error:', err.message)
    })

    subClient.on('error', (err) => {
      logger.warn('Redis sub client error:', err.message)
    })

    pubClient.on('connect', () => {
      logger.info('Redis pub client connected')
    })

    subClient.on('connect', () => {
      logger.info('Redis sub client connected')
    })

    // Connect clients
    Promise.all([pubClient.connect(), subClient.connect()])
      .then(() => {
        // Apply Redis adapter
        io.adapter(createAdapter(pubClient, subClient))
        logger.info('✅ Socket.IO Redis adapter activated for horizontal scaling')
      })
      .catch((err) => {
        logger.warn('⚠️  Redis connection failed, falling back to in-memory adapter:', err.message)
        // Fallback to in-memory adapter if Redis connection fails
        io = new Server(server, {
          cors: {
            origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
            methods: ['GET', 'POST'],
            credentials: true
          }
        })
      })
  } catch (err) {
    logger.warn('⚠️  Failed to initialize Redis clients, using in-memory adapter:', err.message)
    // Fallback to in-memory adapter
    io = new Server(server, {
      cors: {
        origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
        methods: ['GET', 'POST'],
        credentials: true
      }
    })
  }

  // Initialize socket service with IO instance
  const socketService = require('../services/socketService')
  socketService.initialize(io)

  // Authentication middleware for socket
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token
      if (!token) {
        return next(new Error('Authentication error'))
      }

      const jwtService = require('../services/jwtService')
      const decoded = await jwtService.verifyAccessToken(token)
      const { User, Driver } = require('../models')
      const user = await User.findByPk(decoded.id, {
        include: [{
          model: Driver,
          as: 'driver'
        }]
      })
      if (!user || !user.isActive) {
        return next(new Error('Invalid user'))
      }
      socket.user = user
      socket.userId = user.id
      socket.userRole = user.role
      // Set driverId for driver users
      if (user.role === 'driver' && user.driver) {
        socket.driverId = user.driver.id
      }
      next()
    } catch (error) {
      return next(new Error('Authentication error'))
    }
  })

  io.on('connection', (socket) => {
    const findAccessibleRide = async (rideId) => {
      if (typeof rideId !== 'string' || rideId.length > 64) return null
      const ride = await Ride.findByPk(rideId)
      if (!ride) return null
      if (socket.userRole === 'admin' || ride.passengerId === socket.userId || (socket.driverId && ride.driverId === socket.driverId)) {
        return ride
      }
      return null
    }

    // Join user-specific room
    socket.join('user:' + socket.userId)

    // Join role-based rooms
    if (socket.userRole === 'driver') {
      socket.join('drivers')
      socket.join('driver:' + socket.userId)

      // Handle driver location updates
      socket.on('driver:location_update', async (data) => {
        const latitude = Number(data?.latitude)
        const longitude = Number(data?.longitude)
        if (Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180 && socket.driverId) {
          const matchingService = require('../services/matchingService')
          try {
            await matchingService.updateDriverLocation(socket.driverId, latitude, longitude)

            // Note: The matching service handles Redis GEO updates for matching logic
            // Real-time location updates to passengers are handled by the matching service
            // through Socket.io notifications when needed (e.g., during active rides)
          } catch (error) {
            logger.warn('Failed to update driver location:', error.message)
          }
        }
      })

      // Handle ride acceptance
      socket.on('driver:accept_ride', async (data = {}) => {
        const { rideId } = data
        if (rideId && socket.driverId) {
          const matchingService = require('../services/matchingService')
          try {
            const acceptance = await matchingService.handleAcceptRide({ rideId, driverId: socket.driverId })
            if (!acceptance.success) socket.emit('ride:error', { message: acceptance.message || 'Ride is no longer available', rideId })
          } catch (error) {
            logger.warn('Failed to accept ride:', error.message)
            socket.emit('ride:error', { message: 'Failed to accept ride', rideId })
          }
        }
      })
    }

    if (socket.userRole === 'passenger') {
      socket.join('passengers')
      socket.join('passenger:' + socket.userId)

      // Handle passenger location updates
      socket.on('passenger:location_update', async (data) => {
        const latitude = Number(data?.latitude)
        const longitude = Number(data?.longitude)
        if (Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180) {
          const geolocationService = require('../services/geolocationService')
          try {
            await geolocationService.updatePassengerLocation(socket.userId, {
              lat: latitude,
              lng: longitude
            })
          } catch (error) {
            logger.warn('Failed to update passenger location:', error.message)
          }
        }
      })

      // Frontend emits 'ride_cancel' when passenger cancels a ride
      socket.on('ride_cancel', async (data = {}) => {
        if (!data || typeof data !== 'object') data = {}
        const { rideId, reason } = data
        const ride = await findAccessibleRide(rideId)
        if (!ride || ride.passengerId !== socket.userId) {
          socket.emit('ride:error', { message: 'Ride access denied' })
          return
        }
        try {
          await require('../services/matchingService').cancelRide(rideId, 'PASSENGER', typeof reason === 'string' ? reason.slice(0, 255) : '', socket.userId)
          io.to('ride:' + rideId).emit('ride_cancelled', {
            rideId,
            cancelledBy: 'passenger',
            reason: typeof reason === 'string' ? reason.slice(0, 255) : 'Cancelled by passenger'
          })
        } catch (error) {
          socket.emit('ride:error', { message: 'Ride could not be cancelled' })
        }
      })

      // Frontend emits 'ride_request' - acknowledge is handled via REST API
      socket.on('ride_request', (data) => {
        socket.emit('ride_request_received', { status: 'processing' })
      })
    }

    // Ride-specific events
    socket.on('join:ride', async (rideId) => {
      if (await findAccessibleRide(rideId)) {
        socket.join('ride:' + rideId)
      } else {
        socket.emit('ride:error', { message: 'Ride access denied' })
      }
    })

    socket.on('leave:ride', (rideId) => {
      const room = `ride:${rideId}`
      if (socket.rooms.has(room)) socket.leave(room)
    })

    // Chat messages
    socket.on('chat:message', async (data = {}) => {
      const { rideId, message } = data
      const ride = await findAccessibleRide(rideId)
      if (!ride || !socket.rooms.has(`ride:${rideId}`) || typeof message !== 'string' || !message.trim() || message.length > 1000) {
        socket.emit('ride:error', { message: 'Invalid ride message' })
        return
      }

      // Save message to database (optional)
      // Broadcast to ride room
      io.to('ride:' + rideId).emit('chat:message', {
        userId: socket.userId,
        userRole: socket.userRole,
        message: message.trim(),
        timestamp: new Date().toISOString()
      })
    })

    // Handle disconnection
    socket.on('disconnect', (reason) => {
      logger.info('Client disconnected:', socket.id, reason)

      // If driver, update status to offline if not in a ride
      if (socket.userRole === 'driver') {
        // Check if driver is currently in an active ride
        // For simplicity, we'll set to offline on disconnect
        // In production, you'd check active rides first
        const geolocationService = require('../services/geolocationService')
        geolocationService.stopTrackingDriver(socket.driverId).catch(err => {
          logger.warn('Failed to stop tracking driver on disconnect:', err.message)
        })
      }
    })
  })

  return io
}

function getIO () {
  if (!io) {
    throw new Error('Socket.io not initialized')
  }
  return io
}

module.exports = { initSocket, getIO }
