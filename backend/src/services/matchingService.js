let Redis
let redisClient
try {
  const redisModule = require('../config/redis')
  Redis = redisModule.kv || redisModule
  redisClient = Redis
} catch (e) {
  const geoData = new Map()
  const keyValueStore = new Map()

  Redis = redisClient = {
    georadius: async (_key, _lng, _lat, _radius, _unit, ..._args) => [],
    geoAdd: async (key, lng, lat, member) => { geoData.set(member, { lng, lat }); return 1 },
    geoadd: async (key, lng, lat, member) => { geoData.set(member, { lng, lat }); return 1 },
    del: async (key) => { keyValueStore.delete(key); geoData.delete(key); return 1 },
    zrem: async (key, member) => { geoData.delete(member); return 1 },
    setex: async (key, expiry, value) => {
      keyValueStore.set(key, { value, expires: Date.now() + (expiry * 1000) }); return true
    }
  }
}
const { logger } = require('./loggingService')
const { Ride, RideStatus, Driver, Vehicle, User } = require('../models')
const { sequelize } = require('../config/database')
const { Op } = require('sequelize')
const socketService = require('./socketService')

const GEO_KEY_PREFIX = 'drivers:available:'
const REQUEST_TIMEOUT_KEY = 'ride:request:'
const MATCH_TIMEOUT_MS = 30_000 // 30 seconds for matching

class RideMatchingService {
  /**
   * Create a new ride request and start matching process
   * @param {Object} rideData - { pickup, destination, passengerId, vehicleType, etc }
   * @returns {string} Ride ID
   */
  async requestRide (rideData) {
    const {
      pickup,
      destination,
      passengerId,
      vehicleType = 'ECONOMY',
      pickupAddress,
      dropoffAddress,
      distanceKm,
      durationMinutes,
      pricing
    } = rideData || {}

    const isCoordinate = (value, minimum, maximum) => (
      value !== undefined && value !== null &&
      Number.isFinite(Number(value)) &&
      Number(value) >= minimum && Number(value) <= maximum
    )

    if (!pickup || !isCoordinate(pickup.lat, -90, 90) || !isCoordinate(pickup.lng, -180, 180)) {
      throw new Error('Une position de départ valide est requise')
    }
    if (!destination || !isCoordinate(destination.lat, -90, 90) || !isCoordinate(destination.lng, -180, 180)) {
      throw new Error('Une destination valide est requise')
    }
    if (!passengerId) throw new Error('L’ID du passager est requis')
    if (!pricing) throw new Error('Le tarif estimé est requis')

    const pickupLat = Number(pickup.lat)
    const pickupLng = Number(pickup.lng)
    const dropoffLat = Number(destination.lat)
    const dropoffLng = Number(destination.lng)
    const baseFare = Number(pricing.baseFare ?? pricing.basePrice)
    const distanceFare = Number(pricing.distanceFare ?? pricing.distancePrice)
    const timeFare = Number(pricing.timeFare ?? pricing.timePrice)
    const surgeMultiplier = Number(pricing.surgeMultiplier ?? 1)
    const waitingFee = Number(pricing.waitingFee ?? 0)
    const subtotal = Number(pricing.subtotal)
    const serviceFee = Number(pricing.serviceFee)
    const tip = Number(pricing.tip ?? 0)
    const totalFare = Number(pricing.totalFare ?? pricing.totalPrice)
    const platformFee = Number(pricing.platformFee ?? pricing.serviceFee)
    const driverEarnings = Number(pricing.driverEarnings)
    const discountAmount = Number(pricing.discountAmount ?? pricing.promoDiscount ?? 0)
    const fareValues = [
      baseFare, distanceFare, timeFare, surgeMultiplier, waitingFee,
      subtotal, serviceFee, tip, totalFare, platformFee, driverEarnings, discountAmount
    ]

    if (!fareValues.every(Number.isFinite) ||
        [baseFare, distanceFare, timeFare, waitingFee, subtotal, serviceFee, tip, totalFare, platformFee, driverEarnings, discountAmount]
          .some(value => value < 0) ||
        surgeMultiplier <= 0 || totalFare <= 0) {
      throw new Error('Le tarif calculé est invalide')
    }

    const ride = await Ride.create({
      passengerId,
      vehicleType,
      pickupAddress: pickupAddress || [pickupLat, pickupLng].join(', '),
      pickupLat,
      pickupLng,
      dropoffAddress: dropoffAddress || [dropoffLat, dropoffLng].join(', '),
      dropoffLat,
      dropoffLng,
      distance: Number.isFinite(Number(distanceKm)) ? Number(distanceKm) : null,
      duration: Number.isFinite(Number(durationMinutes)) ? Number(durationMinutes) : null,
      status: RideStatus.PENDING,
      baseFare,
      distanceFare,
      timeFare,
      surgeMultiplier,
      waitingFee,
      subtotal,
      serviceFee,
      tip,
      totalFare,
      driverEarnings,
      platformFee,
      promoCode: pricing.promoCode || null,
      discountAmount,
      requestedAt: new Date()
    })
    const demandKey = 'demand:' + Math.floor(pickupLat * 100) + ':' + Math.floor(pickupLng * 100)
    await redisClient.incr(demandKey)
    await redisClient.expire(demandKey, 300)

    try {
      await this.startMatchingProcess(
        ride.id,
        { lat: pickupLat, lng: pickupLng },
        { lat: dropoffLat, lng: dropoffLng },
        vehicleType,
        passengerId
      )
    } catch (error) {
      logger.error('Could not start matching for ride', { error, rideId: ride.id })
      throw error
    }

    return ride.id
  }

  /**
   * Start the matching process for a ride
   * @param {string} rideId - Ride ID
   * @param {Object} pickup - { lat, lng, address }
   * @param {Object} destination - { lat, lng, address }
   * @param {string} vehicleType - Type of vehicle requested
   * @param {string} passengerId - Passenger's user ID
   */
  async startMatchingProcess (rideId, pickup, destination, vehicleType, passengerId) {
    let attempt = 0
    let currentRadiusM = 500 // Start with 500m radius
    const maxRadiusM = 5000 // Max 5km radius

    const attemptMatch = async () => {
      attempt++
      logger.debug(`Matching attempt #${attempt} for ride ${rideId}`, { radius: currentRadiusM })

      // Find nearby drivers
      const drivers = await this.findNearestDrivers(
        pickup.lng,
        pickup.lat,
        currentRadiusM,
        vehicleType
      )

      if (!drivers || drivers.length === 0) {
        logger.warn(`No drivers found in radius ${currentRadiusM}m for ride ${rideId}`, { attempt })

        // Expand search radius exponentially
        if (attempt < 3 && currentRadiusM < maxRadiusM) {
          currentRadiusM = Math.min(currentRadiusM * 2, maxRadiusM)
          // Wait a bit before next attempt
          await new Promise(resolve => setTimeout(resolve, 1000))
          return attemptMatch()
        } else {
          // No drivers found after max attempts
          await this.expireRide(rideId, 'NO_DRIVER_FOUND')
          socketService.sendToUser(passengerId, 'ride:no_driver_found', {
            rideId,
            reason: 'timeout_after_max_attempts'
          })
          return
        }
      }

      // Score drivers
      const scoredDrivers = await this.scoreDrivers(drivers, rideId, passengerId)

      // Take top 10 drivers
      const topDrivers = scoredDrivers.slice(0, 10)

      // Send ride requests to drivers
      const requestData = {
        rideId,
        pickup: { lat: pickup.lat, lng: pickup.lng, address: pickup.address || `${pickup.lat}, ${pickup.lng}` },
        destination: { lat: destination.lat, lng: destination.lng, address: destination.address || `${destination.lat}, ${destination.lng}` },
        vehicleType,
        fareEstimate: 0, // Will be updated after acceptance
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + MATCH_TIMEOUT_MS).toISOString()
      }

      topDrivers.forEach(driver => {
        socketService.sendToDriver(driver.id, 'ride:requested', requestData)
      })

      logger.info(`Sent ride request to ${topDrivers.length} drivers`, {
        rideId,
        attempt,
        radius: currentRadiusM,
        driverCount: topDrivers.length
      })

      // Set up timeout for first response
      const timeoutId = setTimeout(async () => {
        try {
          // Check if ride is still pending
          const ride = await Ride.findByPk(rideId)
          if (!ride) return

          if (ride.status === RideStatus.PENDING) {
            // No driver accepted within timeout, expire ride
            await this.expireRide(rideId, 'NO_DRIVER_FOUND')
            socketService.sendToUser(passengerId, 'ride:no_driver_found', {
              rideId,
              reason: 'timeout_after_max_attempts'
            })
          }
        } catch (error) {
          logger.error('Error during ride timeout check', { error, rideId })
        } finally {
          // Clean up timeout key
          await Redis.del(`${REQUEST_TIMEOUT_KEY}${rideId}:timeout`)
        }
      }, MATCH_TIMEOUT_MS)

      // Store timeout ID
      await Redis.setex(
        `${REQUEST_TIMEOUT_KEY}${rideId}:timeout`,
        MATCH_TIMEOUT_MS / 1000,
        JSON.stringify({ timeoutId, attempt, radiusM: currentRadiusM })
      )
    }

    // Start the matching process
    return attemptMatch()
  }

  /**
   * Find nearest drivers within a radius
   * @param {number} lng - Longitude
   * @param {number} lat - Latitude
   * @param {number} radiusM - Radius in meters
   * @param {string} vehicleType - Required vehicle type
   * @returns {Array} Array of driver objects
   */
  async findNearestDrivers (lng, lat, radiusM, vehicleType) {
    try {
      // Get geo data from Redis
      const geoKey = `${GEO_KEY_PREFIX}${vehicleType}`

      const drivers = await redisClient.geoRadius(
        geoKey,
        lng,
        lat,
        radiusM,
        'm',
        'WITHDIST',
        'WITHCOORD'
      )

      if (!drivers || drivers.length === 0) {
        return []
      }

      // Convert to driver objects
      const driverObjects = drivers
        .map(result => {
          const driverId = Array.isArray(result)
            ? result[0]
            : result?.member ?? result?.id ?? result?.name
          const distance = Array.isArray(result)
            ? result[1]
            : result?.distance ?? result?.dist
          return { id: driverId, distance: Number(distance) }
        })
        .filter(driver => driver.id && Number.isFinite(driver.distance))
        .sort((a, b) => a.distance - b.distance)

      // Get detailed driver information
      const detailedDrivers = await Promise.all(
        driverObjects.map(async (driver) => {
          try {
            const driverDetail = await Driver.findByPk(driver.id, {
              include: [{
                model: User,
                attributes: ['id', 'email', 'firstName', 'lastName']
              }]
            })

            if (!driverDetail || !driverDetail.user) {
              return null
            }

            // Check if driver is available and verified
            if (driverDetail.status !== 'AVAILABLE' || driverDetail.verificationStatus !== 'APPROVED') {
              return null
            }

            // Get vehicle info
            const vehicle = await Vehicle.findOne({ where: { driverId: driverDetail.id } })
            if (!vehicle || vehicle.type !== vehicleType) {
              return null
            }

            return {
              id: driverDetail.id,
              userId: driverDetail.userId,
              rating: driverDetail.rating || 0,
              completionRate: driverDetail.completionRate || 0,
              distance: driver.distance,
              lat: driverDetail.currentLat,
              lng: driverDetail.currentLng,
              vehicle: {
                type: vehicle.type,
                brand: vehicle.brand,
                model: vehicle.model,
                year: vehicle.year,
                color: vehicle.color,
                licensePlate: vehicle.licensePlate
              }
            }
          } catch (error) {
            logger.warn('Error getting driver details', { error, driverId: driver.id })
            return null
          }
        })
      )

      // Filter out null values
      return detailedDrivers.filter(driver => driver !== null)
    } catch (error) {
      logger.error('Error finding nearest drivers', { error, lng, lat, radiusM, vehicleType })
      return []
    }
  }

  /**
   * Score drivers based on multiple factors
   * @param {Array} drivers - Array of driver objects
   * @param {string} rideId - Ride ID
   * @param {string} passengerId - Passenger ID
   * @returns {Array} Array of scored drivers sorted by score (descending)
   */
  async scoreDrivers (drivers, rideId, passengerId) {
    if (!drivers || drivers.length === 0) {
      return []
    }

    // Get passenger location for ETA calculation
    const ride = await Ride.findByPk(rideId)
    if (!ride) {
      return drivers.map(driver => ({ ...driver, score: 0 }))
    }

    const passengerLocation = {
      lat: ride.pickupLatitude,
      lng: ride.pickupLongitude
    }

    // Score each driver
    const scoredDrivers = await Promise.all(
      drivers.map(async (driver) => {
        try {
          // Distance score (closer is better) - 40% weight
          const maxDistance = 5000 // 5km max for scoring
          const distanceScore = Math.max(0, (maxDistance - driver.distance) / maxDistance)

          // Rating score (higher is better) - 30% weight
          const ratingScore = Math.min(driver.rating / 5, 1) // Assuming 5-star max

          // Completion rate score (higher is better) - 20% weight
          const completionScore = driver.completionRate // Already 0-1

          // ETA score (shorter is better) - 10% weight
          const etaMinutes = this.calculateETA(
            driver.lat,
            driver.lng,
            passengerLocation.lat,
            passengerLocation.lng
          )
          const maxETA = 30 // 30 minutes max for scoring
          const etaScore = Math.max(0, (maxETA - etaMinutes) / maxETA)

          // Calculate weighted score
          const score = (
            (distanceScore * 0.4) +
            (ratingScore * 0.3) +
            (completionScore * 0.2) +
            (etaScore * 0.1)
          ) * 100 // Convert to 0-100 scale

          return {
            ...driver,
            score: parseFloat(score.toFixed(2)),
            distanceScore: parseFloat((distanceScore * 100).toFixed(2)),
            ratingScore: parseFloat((ratingScore * 100).toFixed(2)),
            completionScore: parseFloat((completionScore * 100).toFixed(2)),
            etaScore: parseFloat((etaScore * 100).toFixed(2)),
            etaMinutes: parseFloat(etaMinutes.toFixed(1))
          }
        } catch (error) {
          logger.warn('Error scoring driver', { error, driverId: driver.id })
          return {
            ...driver,
            score: 0,
            distanceScore: 0,
            ratingScore: 0,
            completionScore: 0,
            etaScore: 0,
            etaMinutes: 999
          }
        }
      })
    )

    // Sort by score descending
    return scoredDrivers
      .filter(driver => driver.score > 0)
      .sort((a, b) => b.score - a.score)
  }

  /**
   * Calculate ETA between two points
   * @param {number} lat1 - Driver latitude
   * @param {number} lng1 - Driver longitude
   * @param {number} lat2 - Passenger latitude
   * @param {number} lng2 - Passenger longitude
   * @returns {number} ETA in minutes
   */
  calculateETA (lat1, lng1, lat2, lng2) {
    // Haversine distance
    const R = 6371 // Earth's radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180
    const dLng = ((lng2 - lng1) * Math.PI) / 180
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    const distanceKm = R * c // Distance in km

    // Assume average speed of 25 km/h in city
    const speedKmH = 25
    const etaHours = distanceKm / speedKmH
    const etaMinutes = etaHours * 60

    return etaMinutes
  }

  /**
   * Handle driver accepting a ride
   * @param {Object} data - { rideId, driverId }
   * @returns {Object} Result
   */
  async handleAcceptRide (data) {
    const { rideId, driverId } = data
    const startTime = Date.now()

    try {
      // Validate inputs
      if (!rideId || !driverId) {
        throw new Error('Ride ID and Driver ID are required')
      }

      const assignment = await sequelize.transaction(async (transaction) => {
        const ride = await Ride.findByPk(rideId, {
          transaction,
          lock: transaction.LOCK.UPDATE,
          include: [{ model: User, as: 'passenger' }]
        })
        if (!ride) throw new Error(`Ride ${rideId} not found`)
        if (ride.status !== RideStatus.PENDING) return { accepted: false, reason: 'taken', ride }

        const driver = await Driver.findByPk(driverId, {
          transaction,
          lock: transaction.LOCK.UPDATE,
          include: [{ model: User, attributes: ['id', 'email', 'phone'] }]
        })
        if (!driver) throw new Error(`Driver ${driverId} not found`)
        if (driver.status !== 'AVAILABLE' || driver.verificationStatus !== 'APPROVED') {
          return { accepted: false, reason: 'unavailable', ride }
        }

        const vehicle = await Vehicle.findOne({ where: { driverId: driver.id }, transaction })
        if (!vehicle || vehicle.type !== ride.vehicleType) return { accepted: false, reason: 'vehicle', ride }

        await ride.update({
          driverId,
          status: RideStatus.DRIVER_ASSIGNED,
          driverAssignedAt: new Date()
        }, { transaction })
        await driver.update({ status: 'BUSY' }, { transaction })
        return { accepted: true, ride, driver, vehicle }
      })

      if (!assignment.accepted) {
        if (assignment.reason === 'taken') {
          logger.warn('Driver attempted to accept non-pending ride', {
            rideId,
            expectedStatus: RideStatus.PENDING,
            actualStatus: assignment.ride.status,
            requestingDriver: driverId
          })

          socketService.sendToDriver(driverId, 'ride:already_taken', { rideId })
        }
        if (assignment.reason === 'vehicle') {
          socketService.sendToDriver(driverId, 'ride:vehicle_mismatch', { rideId })
        }
        return {
          success: false,
          message: assignment.reason === 'vehicle' ? 'Vehicle type mismatch' : 'Driver unavailable or not verified'
        }
      }

      const { ride, driver, vehicle } = assignment

      // Calculate ETA
      const etaMinutes = this.calculateETA(
        driver.currentLat || 0,
        driver.currentLng || 0,
        ride.pickupLatitude,
        ride.pickupLongitude
      )

      const matchData = {
        rideId,
        driverId,
        eta: Math.max(1, Math.round(etaMinutes)),
        driver: {
          id: driver.id,
          name: `${driver.user.firstName || ''} ${driver.user.lastName || ''}`.trim(),
          rating: driver.rating || 0,
          vehicle: {
            type: vehicle.type,
            brand: vehicle.brand,
            model: vehicle.model,
            year: vehicle.year,
            color: vehicle.color,
            licensePlate: vehicle.licensePlate
          }
        }
      }

      // Notify passenger
      socketService.sendToUser(ride.passengerId, 'ride:driver_assigned', matchData)

      // Notify driver
      socketService.sendToDriver(driverId, 'ride:driver_assigned', {
        ...matchData,
        passengerId: ride.passengerId,
        passenger: {
          id: ride.passengerId,
          name: `${ride.passenger.firstName || ''} ${ride.passenger.lastName || ''}`.trim(),
          rating: ride.passenger.rating || 0
        }
      })

      // Clean up timeout
      await Redis.del(`${REQUEST_TIMEOUT_KEY}${rideId}:timeout`)

      logger.info('Driver accepted ride successfully', {
        rideId,
        driverId,
        passengerId: ride.passengerId,
        durationMs: Date.now() - startTime
      })

      return {
        success: true,
        message: 'Ride accepted successfully',
        data: matchData
      }
    } catch (error) {
      logger.error('Error handling driver acceptance', { error, rideId, driverId })

      if (error.message?.includes('not found')) {
        socketService.sendToDriver(driverId, 'error', {
          message: 'Ride or driver not found'
        })
      } else {
        socketService.sendToDriver(driverId, 'error', {
          message: 'Internal server error'
        })
      }

      throw error
    }
  }

  /**
   * Handle driver declining a ride
   * @param {Object} data - { rideId, driverId }
   * @returns {Object} Result
   */
  async handleDriverDecline (data) {
    const { rideId, driverId } = data

    try {
      // Validate inputs
      if (!rideId || !driverId) {
        throw new Error('Ride ID and Driver ID are required')
      }

      // Find ride
      const ride = await Ride.findByPk(rideId)
      if (!ride) {
        throw new Error(`Ride ${rideId} not found`)
      }

      // If ride is still pending, we just log the decline
      // The matching service will continue with other drivers
      if (ride.status === RideStatus.PENDING) {
        logger.info('Driver declined ride', {
          rideId,
          driverId
        })

        socketService.sendToDriver(driverId, 'ride:declined_acknowledged', { rideId })

        return {
          success: true,
          message: 'Ride decline acknowledged'
        }
      } else {
        // Ride is no longer pending
        socketService.sendToDriver(driverId, 'ride:invalid_decline', { rideId })

        return {
          success: false,
          message: 'Ride is no longer available'
        }
      }
    } catch (error) {
      logger.error('Error handling driver decline', { error, rideId, driverId })
      socketService.sendToDriver(driverId, 'error', {
        message: 'Internal server error'
      })
      throw error
    }
  }

  /**
   * Cancel a ride
   * @param {string} rideId - Ride ID
   * @param {string} cancelledBy - Who cancelled (passenger, driver, system)
   * @param {string} reason - Cancellation reason
   * @returns {Object} Result
   */
  async cancelRide (rideId, cancelledBy, reason = '', actorId) {
    try {
      if (!rideId) {
        throw new Error('Ride ID is required')
      }

      if (!['PASSENGER', 'DRIVER', 'SYSTEM', 'ADMIN'].includes(cancelledBy)) {
        throw new Error('Invalid cancellation actor')
      }

      const ride = await sequelize.transaction(async (transaction) => {
        const currentRide = await Ride.findByPk(rideId, { transaction, lock: transaction.LOCK.UPDATE })
        if (!currentRide) throw new Error(`Ride ${rideId} not found`)
        if (cancelledBy === 'PASSENGER' && currentRide.passengerId !== actorId) throw new Error('Ride access denied')
        if (cancelledBy === 'DRIVER' && currentRide.driverId !== actorId) throw new Error('Ride access denied')
        const cancellableStatuses = [RideStatus.PENDING, RideStatus.DRIVER_ASSIGNED, RideStatus.DRIVER_ARRIVED]
        if (!cancellableStatuses.includes(currentRide.status)) throw new Error('Ride cannot be cancelled in its current state')

        const nextStatus = cancelledBy === 'PASSENGER'
          ? RideStatus.CANCELLED_BY_PASSENGER
          : cancelledBy === 'DRIVER'
            ? RideStatus.CANCELLED_BY_DRIVER
            : cancelledBy === 'ADMIN' ? RideStatus.CANCELLED_BY_ADMIN : RideStatus.CANCELLED_BY_SYSTEM
        const [updated] = await Ride.update({
          status: nextStatus,
          cancelledAt: new Date(),
          cancellationReason: reason,
          cancelledBy
        }, {
          where: { id: rideId, status: { [Op.in]: cancellableStatuses } },
          transaction
        })
        if (updated !== 1) throw new Error('Ride state changed before cancellation')
        if (currentRide.driverId) {
          await Driver.update({ status: 'AVAILABLE' }, {
            where: { id: currentRide.driverId, status: 'BUSY' },
            transaction
          })
        }
        currentRide.status = nextStatus
        return currentRide
      })

      // Notify other party if assigned
      if (ride.driverId && cancelledBy === 'PASSENGER') {
        const driver = await Driver.findByPk(ride.driverId)
        if (driver) {
          socketService.sendToUser(driver.userId, 'ride:cancelled', {
            rideId,
            cancelledBy,
            reason: reason || 'Ride cancelled'
          })
        }
      }

      // Clear timeout
      await Redis.del(`${REQUEST_TIMEOUT_KEY}${rideId}:timeout`)

      logger.info('Ride cancelled', {
        rideId,
        cancelledBy,
        reason
      })

      return {
        success: true,
        message: 'Ride cancelled successfully'
      }
    } catch (error) {
      logger.error('Error cancelling ride', { error, rideId, cancelledBy })
      throw error
    }
  }

  /**
   * Expire a ride due to timeout
   * @param {string} rideId - Ride ID
   * @param {string} reason - Expiration reason
   * @returns {Promise<void>}
   */
  async expireRide (rideId, reason = 'timeout') {
    try {
      if (!rideId) {
        throw new Error('Ride ID is required')
      }

      const ride = await Ride.findByPk(rideId)
      if (!ride) {
        return
      }

      // Only expire if still pending
      if (ride.status === RideStatus.PENDING) {
        await ride.update({
          status: RideStatus.NO_DRIVER_FOUND,
          cancelledAt: new Date(),
          cancellationReason: reason,
          cancelledBy: 'SYSTEM'
        })

        // Notify passenger
        if (ride.passengerId) {
          socketService.sendToUser(ride.passengerId, 'ride:expired', {
            rideId,
            reason: reason || 'No driver found within timeout period'
          })
        }

        logger.info('Ride expired due to timeout', {
          rideId,
          reason
        })
      }
    } catch (error) {
      logger.error('Error expiring ride', { error, rideId })
      throw error
    }
  }

  /**
   * Update driver location in Redis for matching
   * @param {string} driverId - Driver ID
   * @param {number} lat - Latitude
   * @param {number} lng - Longitude
   * @param {string} vehicleType - Vehicle type
   */
  async updateDriverLocation (driverId, lat, lng, vehicleType = 'ECONOMY') {
    try {
      lat = Number(lat)
      lng = Number(lng)
      if (!driverId || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        throw new Error('Driver ID, latitude, and longitude are required')
      }

      // Validate coordinates
      if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        throw new Error('Invalid coordinates')
      }

      // Update in Redis for matching
      const geoKey = `${GEO_KEY_PREFIX}${vehicleType}`
      await redisClient.geoAdd(geoKey, lng, lat, driverId)

      // Set expiration (10 minutes)
      await redisClient.setex(
        `driver:location:${driverId}`,
        600,
        JSON.stringify({ lat, lng, timestamp: Date.now() })
      )

      logger.debug('Driver location updated for matching', {
        driverId,
        lat,
        lng,
        vehicleType
      })
    } catch (error) {
      logger.error('Error updating driver location', { error, driverId, lat, lng })
      throw error
    }
  }

  /**
   * Remove driver from Redis matching pool
   * @param {string} driverId - Driver ID
   * @param {string} vehicleType - Vehicle type
   */
  async removeDriverFromMatching (driverId, vehicleType = 'ECONOMY') {
    try {
      if (!driverId) {
        throw new Error('Driver ID is required')
      }

      // Remove from Redis
      const geoKey = `${GEO_KEY_PREFIX}${vehicleType}`
      await redisClient.zrem(geoKey, driverId)

      // Remove location cache
      await redisClient.del(`driver:location:${driverId}`)

      logger.debug('Driver removed from matching pool', {
        driverId,
        vehicleType
      })
    } catch (error) {
      logger.error('Error removing driver from matching', { error, driverId })
      throw error
    }
  }
}

module.exports = new RideMatchingService()
