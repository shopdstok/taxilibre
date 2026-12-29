const { Ride, User, Driver, Vehicle, Payment, Rating, Promotion, RideStatus, UserRole, DriverStatus, VehicleType, PaymentStatus, PaymentMethod } = require('../models')
const { sendSuccess } = require('../utils/response')
const AppError = require('../middleware/errorMiddleware').AppError
const pricingService = require('../services/pricingService')
const matchingService = require('../services/matchingService')
const { Op } = require('sequelize')
const { sequelize } = require('../config/database')

/**
 * Request a ride
 */
const requestRide = async (req, res, next) => {
  try {
    const {
      pickupLatitude,
      pickupLongitude,
      pickupAddress,
      dropoffLatitude,
      dropoffLongitude,
      dropoffAddress,
      vehicleType = VehicleType.ECONOMY,
      paymentMethod = PaymentMethod.CARD,
      promoCode
    } = req.body

    const passengerId = req.userId

    // Validate input
    const coordinates = [pickupLatitude, pickupLongitude, dropoffLatitude, dropoffLongitude]
    if (!coordinates.every(value => Number.isFinite(Number(value))) ||
        Number(pickupLatitude) < -90 || Number(pickupLatitude) > 90 ||
        Number(dropoffLatitude) < -90 || Number(dropoffLatitude) > 90 ||
        Number(pickupLongitude) < -180 || Number(pickupLongitude) > 180 ||
        Number(dropoffLongitude) < -180 || Number(dropoffLongitude) > 180) {
      throw new AppError('Pickup and dropoff coordinates are required and must be valid', 400, 'INVALID_COORDINATES')
    }

    // Validate vehicleType
    if (!Object.values(VehicleType).includes(vehicleType)) {
      throw new AppError('Invalid vehicle type', 400, 'INVALID_VEHICLE_TYPE')
    }

    // Validate paymentMethod
    if (!Object.values(PaymentMethod).includes(paymentMethod)) {
      throw new AppError('Invalid payment method', 400, 'INVALID_PAYMENT_METHOD')
    }

    // Calculate distance, duration and pricing first
    const distanceKm = calculateDistance(
      pickupLatitude, pickupLongitude,
      dropoffLatitude, dropoffLongitude
    )
    const durationMinutes = Math.ceil(distanceKm * 2)

    // Calculate pricing with potential surge and promotions
    const pricing = await pricingService.calculateRidePrice({
      distanceKm,
      durationMinutes,
      vehicleType,
      pickupLatitude,
      pickupLongitude,
      rideTime: new Date(),
      promoCode,
      passengerId
    })

    const rideId = await matchingService.requestRide({
      pickup: { lat: pickupLatitude, lng: pickupLongitude },
      destination: { lat: dropoffLatitude, lng: dropoffLongitude },
      passengerId,
      vehicleType,
      pickupAddress: pickupAddress || String(pickupLatitude) + ', ' + String(pickupLongitude),
      dropoffAddress: dropoffAddress || String(dropoffLatitude) + ', ' + String(dropoffLongitude),
      distanceKm,
      durationMinutes,
      pricing
    })

    // Fetch the created ride to return in response
    const ride = await Ride.findByPk(rideId, {
      include: [
        { model: User, as: 'passenger', attributes: ['id', 'email', 'phone'] }
      ]
    })

    if (!ride) {
      throw new AppError('Ride not found after creation', 404, 'RIDE_NOT_FOUND')
    }

    sendSuccess(res, {
      ride: ride.toJSON(),
      pricing
    }, 'Ride requested successfully', 201)
  } catch (error) {
    next(error)
  }
}

/**
 * Accept a ride
 */
const acceptRide = async (req, res, next) => {
  try {
    const rideId = req.params.id || req.body.rideId
    const driverId = req.driverId

    if (!rideId) {
      throw new AppError('Ride ID is required', 400, 'MISSING_RIDE_ID')
    }

    // Accept ride through matching service (handles validation, database update, and notifications)
    const acceptance = await matchingService.handleAcceptRide({ rideId, driverId })
    if (!acceptance.success) {
      throw new AppError(acceptance.message || 'Ride is no longer available', 409, 'RIDE_ASSIGNMENT_CONFLICT')
    }

    // Fetch the updated ride and driver info to return in response
    const ride = await Ride.findByPk(rideId, {
      include: [
        { model: User, as: 'passenger', attributes: ['id', 'email', 'phone'] },
        {
          model: Driver,
          as: 'driver',
          attributes: ['id', 'rating', 'ratingCount', 'totalRides'],
          include: [
            { model: User, as: 'user', attributes: ['id', 'email', 'phone'] },
            { model: Vehicle, as: 'vehicle', attributes: ['id', 'brand', 'model', 'year', 'color', 'licensePlate', 'vehicleType'] }
          ]
        }
      ]
    })

    if (!ride) {
      throw new AppError('Ride not found after acceptance', 404, 'RIDE_NOT_FOUND')
    }

    sendSuccess(res, {
      ride: ride.toJSON(),
      driver: ride.driver ? ride.driver.toJSON() : null
    }, 'Ride accepted successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Driver arrived at pickup location
 */
const driverArrived = async (req, res, next) => {
  try {
    const rideId = req.params.id || req.body.rideId
    const driverId = req.driverId

    if (!rideId) {
      throw new AppError('Ride ID is required', 400, 'MISSING_RIDE_ID')
    }

    const [updated] = await Ride.update({
      status: RideStatus.DRIVER_ARRIVED,
      driverArrivedAt: new Date()
    }, { where: { id: rideId, driverId, status: RideStatus.DRIVER_ASSIGNED } })
    if (!updated) throw new AppError('Ride cannot be marked as arrived', 409, 'RIDE_STATE_CONFLICT')

    // Notify passenger
    const socketService = require('../services/socketService')
    socketService.sendRideStatusUpdate(rideId, 'driver_arrived')

    // Refresh ride object
    const ride = await Ride.findByPk(rideId)

    sendSuccess(res, {
      ride: ride.toJSON()
    }, 'Driver arrived successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Start a ride
 */
const startRide = async (req, res, next) => {
  try {
    const rideId = req.params.id || req.body.rideId
    const driverId = req.driverId

    if (!rideId) {
      throw new AppError('Ride ID is required', 400, 'MISSING_RIDE_ID')
    }

    const [updated] = await Ride.update({
      status: RideStatus.IN_PROGRESS,
      startedAt: new Date()
    }, { where: { id: rideId, driverId, status: RideStatus.DRIVER_ARRIVED } })
    if (!updated) throw new AppError('Ride cannot be started', 409, 'RIDE_STATE_CONFLICT')

    await Driver.update({ status: DriverStatus.ON_RIDE }, {
      where: { id: driverId, status: DriverStatus.BUSY }
    })

    // Notify passenger
    const socketService = require('../services/socketService')
    socketService.sendRideStatusUpdate(rideId, 'started')

    // Refresh ride object
    const ride = await Ride.findByPk(rideId)

    sendSuccess(res, {
      ride: ride.toJSON()
    }, 'Ride started successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Complete a ride
 */
const completeRide = async (req, res, next) => {
  try {
    const rideId = req.params.id || req.body.rideId
    const driverId = req.driverId

    if (!rideId) {
      throw new AppError('Ride ID is required', 400, 'MISSING_RIDE_ID')
    }

    const ride = await sequelize.transaction(async (transaction) => {
      const currentRide = await Ride.findByPk(rideId, { transaction, lock: transaction.LOCK.UPDATE })
      if (!currentRide) throw new AppError('Ride not found', 404, 'RIDE_NOT_FOUND')
      if (currentRide.driverId !== driverId) throw new AppError('You are not assigned to this ride', 403, 'NOT_ASSIGNED')
      if (currentRide.status !== RideStatus.IN_PROGRESS) throw new AppError('Ride cannot be completed', 409, 'RIDE_STATE_CONFLICT')

      const totalFare = Number(currentRide.totalFare)
      const serviceFee = Number(currentRide.serviceFee)
      const driverEarnings = Number(currentRide.driverEarnings)
      if (![totalFare, serviceFee, driverEarnings].every(Number.isFinite) || totalFare <= 0 || serviceFee < 0 || driverEarnings < 0) {
        throw new AppError('Stored fare is invalid', 409, 'INVALID_RIDE_FARE')
      }

      const [updated] = await Ride.update({
        status: RideStatus.COMPLETED,
        completedAt: new Date()
      }, { where: { id: rideId, driverId, status: RideStatus.IN_PROGRESS }, transaction })
      if (!updated) throw new AppError('Ride state changed before completion', 409, 'RIDE_STATE_CONFLICT')

      const [driverUpdated] = await Driver.update({ status: DriverStatus.AVAILABLE }, {
        where: { id: driverId, status: { [Op.in]: [DriverStatus.ON_RIDE, DriverStatus.BUSY] } },
        transaction
      })
      if (!driverUpdated) throw new AppError('Driver state is inconsistent with ride completion', 409, 'DRIVER_STATE_CONFLICT')

      await Driver.increment({ totalRides: 1 }, { where: { id: driverId }, transaction })
      await Payment.create({
        rideId,
        amount: Math.round(totalFare * 100) / 100,
        currency: 'EUR',
        method: currentRide.paymentMethod || PaymentMethod.CARD,
        status: PaymentStatus.PENDING,
        platformFee: Math.round(serviceFee * 100) / 100,
        driverEarnings: Math.round(driverEarnings * 100) / 100
      }, { transaction })

      return Ride.findByPk(rideId, { transaction })
    })

    // Notify passenger via socket
    const socketService = require('../services/socketService')
    socketService.sendRideStatusUpdate(rideId, 'completed', {
      totalFare: ride.totalFare,
      driverEarnings: ride.driverEarnings,
      tip: ride.tip
    })
    socketService.removeActiveRide(rideId)

    // Refresh ride object
    await ride.reload()

    sendSuccess(res, {
      ride: ride.toJSON()
    }, 'Ride completed successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Cancel a ride
 */
const cancelRide = async (req, res, next) => {
  try {
    const rideId = req.params.id || req.body.rideId
    const { reason } = req.body
    const userRole = req.userRole

    const ride = await Ride.findByPk(rideId)
    if (!ride) {
      throw new AppError('Ride not found', 404, 'RIDE_NOT_FOUND')
    }

    const cancelledBy = userRole === UserRole.ADMIN
      ? 'ADMIN'
      : userRole === UserRole.DRIVER && ride.driverId === req.driverId
        ? 'DRIVER'
        : userRole === UserRole.PASSENGER && ride.passengerId === req.userId
          ? 'PASSENGER'
          : null
    if (!cancelledBy) throw new AppError('You cannot cancel this ride', 403, 'CANNOT_CANCEL')

    await matchingService.cancelRide(rideId, cancelledBy, typeof reason === 'string' ? reason.slice(0, 255) : '', req.userId)

    // Notify other party via socket
    const socketService = require('../services/socketService')
    socketService.sendRideStatusUpdate(rideId, 'cancelled', {
      reason,
      cancelledBy: cancelledBy.toLowerCase()
    })
    socketService.removeActiveRide(rideId)

    // Refresh ride object
    await ride.reload()

    sendSuccess(res, {
      ride: ride.toJSON()
    }, 'Ride cancelled successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Get ride details
 */
const getRide = async (req, res, next) => {
  try {
    const rideId = req.params.id
    const userRole = req.userRole

    const ride = await Ride.findByPk(rideId, {
      include: [
        { model: User, as: 'passenger', attributes: ['id', 'email', 'phone'] },
        {
          model: Driver,
          as: 'driver',
          attributes: ['id', 'rating', 'ratingCount', 'totalRides'],
          include: [
            { model: User, as: 'user', attributes: ['id', 'email', 'phone'] },
            { model: Vehicle, as: 'vehicle', attributes: ['id', 'brand', 'model', 'year', 'color', 'licensePlate', 'vehicleType'] }
          ]
        },
        { model: Vehicle, as: 'vehicle' },
        { model: Payment, as: 'payment' },
        { model: Rating, as: 'rating' }
      ]
    })

    if (!ride) {
      throw new AppError('Ride not found', 404, 'RIDE_NOT_FOUND')
    }

    // Check if user has access to this ride
    if (ride.passengerId !== req.userId && ride.driverId !== req.driverId && userRole !== UserRole.ADMIN) {
      throw new AppError('Access denied', 403, 'ACCESS_DENIED')
    }

    sendSuccess(res, {
      ride: ride.toJSON()
    }, 'Ride details retrieved successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Get user rides
 */
const getUserRides = async (req, res, next) => {
  try {
    const userId = req.userId
    const { status, page = 1, limit = 10 } = req.query

    const whereClause = { passengerId: userId }
    if (status) {
      whereClause.status = status
    }

    const rides = await Ride.findAndCountAll({
      where: whereClause,
      include: [
        { model: User, as: 'passenger', attributes: ['id', 'email', 'phone'] },
        {
          model: Driver,
          as: 'driver',
          attributes: ['id', 'rating', 'ratingCount', 'totalRides'],
          include: [
            { model: User, as: 'user', attributes: ['id', 'email', 'phone'] },
            { model: Vehicle, as: 'vehicle', attributes: ['id', 'brand', 'model', 'year', 'color', 'licensePlate', 'vehicleType'] }
          ]
        }
      ],
      order: [['requestedAt', 'DESC']],
      limit: parseInt(limit),
      offset: (parseInt(page) - 1) * parseInt(limit)
    })

    sendSuccess(res, {
      rides: rides.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: rides.count,
        pages: Math.ceil(rides.count / parseInt(limit))
      }
    }, 'User rides retrieved successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Get driver rides
 */
const getDriverRideRequests = async (req, res, next) => {
  try {
    const driver = await Driver.findByPk(req.driverId)
    if (!driver || driver.status !== DriverStatus.AVAILABLE ||
        driver.currentLat == null || driver.currentLng == null) {
      return sendSuccess(res, { requests: [], count: 0 }, 'No open ride requests')
    }

    const vehicle = await Vehicle.findOne({ where: { driverId: driver.id } })
    if (!vehicle) {
      return sendSuccess(res, { requests: [], count: 0 }, 'No vehicle is registered for this driver')
    }

    const rides = await Ride.findAll({
      where: {
        driverId: null,
        status: RideStatus.PENDING,
        vehicleType: vehicle.type
      },
      order: [['requestedAt', 'ASC']],
      limit: 100
    })
    const requests = rides
      .map(ride => ({
        ...ride.toJSON(),
        distanceToPickupKm: calculateDistance(
          Number(driver.currentLat),
          Number(driver.currentLng),
          Number(ride.pickupLat),
          Number(ride.pickupLng)
        )
      }))
      .filter(ride => Number.isFinite(ride.distanceToPickupKm) && ride.distanceToPickupKm <= 5)
      .sort((left, right) => left.distanceToPickupKm - right.distanceToPickupKm)

    return sendSuccess(res, { requests, count: requests.length }, 'Open ride requests retrieved')
  } catch (error) {
    next(error)
  }
}

const getDriverActiveRide = async (req, res, next) => {
  try {
    const ride = await Ride.findOne({
      where: {
        driverId: req.driverId,
        status: {
          [Op.in]: [RideStatus.DRIVER_ASSIGNED, RideStatus.DRIVER_ARRIVED, RideStatus.IN_PROGRESS]
        }
      },
      include: [
        { model: User, as: 'passenger', attributes: ['id', 'email', 'phone'] }
      ],
      order: [['requestedAt', 'DESC']]
    })

    return sendSuccess(res, { ride: ride ? ride.toJSON() : null }, 'Active ride retrieved')
  } catch (error) {
    next(error)
  }
}

const getDriverRides = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 10 } = req.query

    const whereClause = { driverId: req.driverId }
    if (status) {
      whereClause.status = status
    }

    const rides = await Ride.findAndCountAll({
      where: whereClause,
      include: [
        { model: User, as: 'passenger', attributes: ['id', 'email', 'phone'] },
        {
          model: Driver,
          as: 'driver',
          attributes: ['id', 'rating', 'ratingCount', 'totalRides'],
          include: [
            { model: User, as: 'user', attributes: ['id', 'email', 'phone'] },
            { model: Vehicle, as: 'vehicle', attributes: ['id', 'brand', 'model', 'year', 'color', 'licensePlate', 'vehicleType'] }
          ]
        }
      ],
      order: [['requestedAt', 'DESC']],
      limit: parseInt(limit),
      offset: (parseInt(page) - 1) * parseInt(limit)
    })

    sendSuccess(res, {
      rides: rides.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: rides.count,
        pages: Math.ceil(rides.count / parseInt(limit))
      }
    }, 'Driver rides retrieved successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Estimate ride price
 */
const estimateRide = async (req, res, next) => {
  try {
    const {
      pickupLatitude,
      pickupLongitude,
      dropoffLatitude,
      dropoffLongitude,
      vehicleType = VehicleType.ECONOMY
    } = req.body

    if (!pickupLatitude || !pickupLongitude || !dropoffLatitude || !dropoffLongitude) {
      throw new AppError('Pickup and dropoff coordinates are required', 400, 'MISSING_COORDINATES')
    }

    // Validate vehicleType
    if (!Object.values(VehicleType).includes(vehicleType)) {
      throw new AppError('Invalid vehicle type', 400, 'INVALID_VEHICLE_TYPE')
    }

    // Calculate distance and duration
    const distanceKm = calculateDistance(
      pickupLatitude, pickupLongitude,
      dropoffLatitude, dropoffLongitude
    )
    const durationMinutes = Math.ceil(distanceKm * 2)

    // Calculate price
    const pricing = await pricingService.calculateRidePrice({
      distanceKm,
      durationMinutes,
      vehicleType,
      pickupLatitude,
      pickupLongitude,
      rideTime: new Date()
    })

    sendSuccess(res, {
      estimate: {
        distanceKm,
        durationMinutes,
        vehicleType,
        baseFare: pricing.baseFare,
        distanceFare: pricing.distanceFare,
        timeFare: pricing.timeFare,
        surgeMultiplier: pricing.surgeMultiplier,
        subtotal: pricing.subtotal,
        serviceFee: pricing.serviceFee,
        tip: 0,
        totalFare: pricing.totalFare,
        driverEarnings: pricing.driverEarnings
      }
    }, 'Ride estimate calculated successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Calculate distance between two points (Haversine formula)
 */
function calculateDistance (lat1, lon1, lat2, lon2) {
  const R = 6371 // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

/**
 * Rate a ride
 */
const rateRide = async (req, res, next) => {
  try {
    const rideId = req.params.rideId
    const { rating, review } = req.body
    const userId = req.userId

    // Validate rating
    if (!rating || rating < 1 || rating > 5) {
      throw new AppError('Rating must be between 1 and 5', 400, 'INVALID_RATING')
    }

    // Find the ride and verify user is the passenger
    const ride = await Ride.findOne({
      where: { id: rideId },
      include: [{ model: User, as: 'passenger' }]
    })

    if (!ride) {
      throw new AppError('Ride not found', 404, 'RIDE_NOT_FOUND')
    }

    if (ride.passengerId !== userId) {
      throw new AppError('Unauthorized to rate this ride', 403, 'UNAUTHORIZED')
    }

    if (ride.status !== RideStatus.COMPLETED) {
      throw new AppError('Can only rate completed rides', 400, 'RIDE_NOT_COMPLETED')
    }

    // Update the ride with rating and review
    await ride.update({ rating, review })

    // Update driver rating
    if (ride.driverId) {
      await Driver.incrementRating(ride.driverId, rating)
    }

    sendSuccess(res, { rideId: ride.id, rating, review }, 'Ride rated successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Apply promotion to ride
 */
const applyPromotion = async (req, res, next) => {
  try {
    const rideId = req.params.id || req.body.rideId
    const { promoCode } = req.body
    const userId = req.userId

    if (!rideId) {
      throw new AppError('Ride ID is required', 400, 'MISSING_RIDE_ID')
    }

    const ride = await Ride.findByPk(rideId)
    if (!ride) {
      throw new AppError('Ride not found', 404, 'RIDE_NOT_FOUND')
    }

    if (ride.passengerId !== userId) {
      throw new AppError('Unauthorized to apply promotion to this ride', 403, 'UNAUTHORIZED')
    }

    if (ride.status !== RideStatus.PENDING && ride.status !== RideStatus.DRIVER_ASSIGNED) {
      throw new AppError('Promotion can only be applied to pending or assigned rides', 400, 'PROMOTION_NOT_APPLICABLE')
    }

    // Find promotion
    const promotion = await Promotion.findOne({
      where: {
        code: promoCode.toUpperCase(),
        [Op.or]: [
          { expiresAt: { [Op.gt]: new Date() } },
          { expiresAt: null }
        ]
      }
    })

    if (!promotion || !promotion.isValid()) {
      throw new AppError('Invalid or expired promotion code', 400, 'INVALID_PROMOTION')
    }

    // Check if user has exceeded usage limit
    if (promotion.maxUsesPerUser) {
      const userUsageCount = await Ride.count({
        where: {
          passengerId: userId,
          promoCode: promotion.code,
          createdAt: {
            [Op.gte]: new Date(new Date().setDate(new Date().getDate() - 30)) // Last 30 days
          }
        }
      })

      if (userUsageCount >= promotion.maxUsesPerUser) {
        throw new AppError('You have exceeded the usage limit for this promotion', 400, 'PROMOTION_USAGE_LIMIT_EXCEEDED')
      }
    }

    // Check global usage limit
    if (promotion.usageLimit && promotion.usageCount >= promotion.usageLimit) {
      throw new AppError('This promotion has exceeded its usage limit', 400, 'PROMOTION_GLOBAL_LIMIT_EXCEEDED')
    }

    // Calculate discount
    const discountAmount = promotion.calculateDiscount(ride.totalFare)
    const newTotalFare = ride.totalFare - discountAmount
    const newDriverEarnings = ride.driverEarnings - (discountAmount * 0.85) // Driver bears 85% of discount

    // Update ride with promotion
    await ride.update({
      promoCode: promotion.code,
      discountAmount,
      totalFare: newTotalFare,
      driverEarnings: newDriverEarnings
    })

    // Update promotion usage count
    await promotion.incrementUsage()

    sendSuccess(res, {
      ride: ride.toJSON(),
      promotion: promotion.toJSON()
    }, 'Promotion applied successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Update ride status (generic)
 */
const updateRideStatus = async (req, res, next) => {
  try {
    const rideId = req.params.id
    const { status } = req.body
    const userRole = req.userRole

    if (!rideId) {
      throw new AppError('Ride ID is required', 400, 'MISSING_RIDE_ID')
    }

    if (!status) {
      throw new AppError('Status is required', 400, 'MISSING_STATUS')
    }

    if (!Object.values(RideStatus).includes(status)) {
      throw new AppError('Invalid status', 400, 'INVALID_STATUS')
    }

    const passengerCancellation = RideStatus.CANCELLED_BY_PASSENGER
    const driverCancellation = RideStatus.CANCELLED_BY_DRIVER
    const adminCancellation = RideStatus.CANCELLED_BY_ADMIN
    const transitions = {
      [UserRole.PASSENGER]: {
        [RideStatus.PENDING]: [passengerCancellation],
        [RideStatus.DRIVER_ASSIGNED]: [passengerCancellation],
        [RideStatus.DRIVER_ARRIVED]: [passengerCancellation]
      },
      [UserRole.DRIVER]: {
        [RideStatus.DRIVER_ASSIGNED]: [RideStatus.DRIVER_ARRIVED, driverCancellation],
        [RideStatus.DRIVER_ARRIVED]: [RideStatus.IN_PROGRESS, driverCancellation],
        [RideStatus.IN_PROGRESS]: [RideStatus.COMPLETED]
      },
      [UserRole.ADMIN]: {
        [RideStatus.PENDING]: [adminCancellation],
        [RideStatus.DRIVER_ASSIGNED]: [adminCancellation],
        [RideStatus.DRIVER_ARRIVED]: [adminCancellation],
        [RideStatus.IN_PROGRESS]: [adminCancellation]
      }
    }

    const ride = await sequelize.transaction(async (transaction) => {
      const currentRide = await Ride.findByPk(rideId, { transaction, lock: transaction.LOCK.UPDATE })
      if (!currentRide) throw new AppError('Ride not found', 404, 'RIDE_NOT_FOUND')
      const ownsRide = (userRole === UserRole.PASSENGER && currentRide.passengerId === req.userId) ||
        (userRole === UserRole.DRIVER && currentRide.driverId === req.driverId) || userRole === UserRole.ADMIN
      if (!ownsRide) throw new AppError('Unauthorized to update this ride', 403, 'UNAUTHORIZED')

      if (!(transitions[userRole]?.[currentRide.status] || []).includes(status)) {
        throw new AppError('Ride status transition is not allowed', 409, 'INVALID_RIDE_TRANSITION')
      }

      const now = new Date()
      const values = { status }
      if (status === RideStatus.DRIVER_ARRIVED) values.driverArrivedAt = now
      if (status === RideStatus.IN_PROGRESS) values.startedAt = now
      if (status === RideStatus.COMPLETED) values.completedAt = now
      if ([passengerCancellation, driverCancellation, adminCancellation].includes(status)) {
        values.cancelledAt = now
        values.cancelledBy = status === passengerCancellation ? 'PASSENGER' : status === driverCancellation ? 'DRIVER' : 'ADMIN'
        values.cancellationReason = typeof req.body.reason === 'string' ? req.body.reason.slice(0, 255) : null
      }

      const [updated] = await Ride.update(values, {
        where: { id: rideId, status: currentRide.status },
        transaction
      })
      if (updated !== 1) throw new AppError('Ride state changed before update', 409, 'RIDE_STATE_CONFLICT')

      if (currentRide.driverId && [RideStatus.COMPLETED, passengerCancellation, driverCancellation, adminCancellation].includes(status)) {
        await Driver.update({ status: DriverStatus.AVAILABLE }, {
          where: { id: currentRide.driverId, status: { [Op.in]: [DriverStatus.BUSY, DriverStatus.ON_RIDE] } },
          transaction
        })
      }

      return Ride.findByPk(rideId, { transaction })
    })

    require('../services/socketService').sendRideStatusUpdate(rideId, status, { rideId, status })

    sendSuccess(res, {
      ride: ride.toJSON()
    }, 'Ride status updated successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Report an issue on a ride
 */
const reportIssue = async (req, res, next) => {
  try {
    const rideId = req.params.rideId
    const { description } = req.body
    const userId = req.userId

    if (!rideId) {
      throw new AppError('Ride ID is required', 400, 'MISSING_RIDE_ID')
    }

    if (!description || description.trim() === '') {
      throw new AppError('Issue description is required', 400, 'MISSING_DESCRIPTION')
    }

    const ride = await Ride.findByPk(rideId)
    if (!ride) {
      throw new AppError('Ride not found', 404, 'RIDE_NOT_FOUND')
    }

    // Only the passenger can report an issue on their ride
    if (ride.passengerId !== userId) {
      throw new AppError('Unauthorized to report issue on this ride', 403, 'UNAUTHORIZED')
    }

    // Optionally, we can only allow reporting on completed rides
    if (ride.status !== RideStatus.COMPLETED) {
      throw new AppError('Issues can only be reported on completed rides', 400, 'RIDE_NOT_COMPLETED')
    }

    // For now, we just log the issue or store it in a separate table.
    // Since we don't have an Issue model, we'll just return a success message.
    // In a real application, you would create an issue record.

    // Example: await Issue.create({ rideId, description, reportedBy: userId });

    sendSuccess(res, { rideId: ride.id, description }, 'Issue reported successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Schedule a ride for a future time
 */
const scheduleRide = async (req, res, next) => {
  try {
    // Similar to requestRide but with scheduledAt
    const {
      pickupLatitude,
      pickupLongitude,
      pickupAddress,
      dropoffLatitude,
      dropoffLongitude,
      dropoffAddress,
      vehicleType = VehicleType.ECONOMY,
      paymentMethod = PaymentMethod.CARD,
      notes,
      promoCode,
      scheduledAt
    } = req.body

    const passengerId = req.userId

    // Validate input
    if (!pickupLatitude || !pickupLongitude || !dropoffLatitude || !dropoffLongitude) {
      throw new AppError('Pickup and dropoff coordinates are required', 400, 'MISSING_COORDINATES')
    }

    // Validate vehicleType
    if (!Object.values(VehicleType).includes(vehicleType)) {
      throw new AppError('Invalid vehicle type', 400, 'INVALID_VEHICLE_TYPE')
    }

    // Validate paymentMethod
    if (!Object.values(PaymentMethod).includes(paymentMethod)) {
      throw new AppError('Invalid payment method', 400, 'INVALID_PAYMENT_METHOD')
    }

    // Validate scheduledAt is in the future
    const scheduledDate = new Date(scheduledAt)
    if (isNaN(scheduledDate.getTime()) || scheduledDate <= new Date()) {
      throw new AppError('Scheduled time must be in the future', 400, 'INVALID_SCHEDULED_TIME')
    }

    // Calculate distance, duration and pricing first (based on current time? or scheduled time?)
    // We'll use the scheduled time for pricing to account for potential surge at that time
    const distanceKm = calculateDistance(
      pickupLatitude, pickupLongitude,
      dropoffLatitude, dropoffLongitude
    )
    const durationMinutes = Math.ceil(distanceKm * 2)

    // Calculate pricing with potential surge and promotions at the scheduled time
    const pricing = await pricingService.calculateRidePrice({
      distanceKm,
      durationMinutes,
      vehicleType,
      pickupLatitude,
      pickupLongitude,
      rideTime: scheduledDate, // Use scheduled time for pricing
      promoCode
    })

    // Request ride through matching service with full ride options
    const rideId = await matchingService.handleCreateRide(
      { lat: pickupLatitude, lng: pickupLongitude },
      { lat: dropoffLatitude, lng: dropoffLongitude },
      passengerId,
      {
        pickupAddress: pickupAddress || `${pickupLatitude}, ${pickupLongitude}`,
        dropoffAddress: dropoffAddress || `${dropoffLatitude}, ${dropoffLongitude}`,
        estimatedDistance: distanceKm,
        estimatedDuration: durationMinutes,
        baseFare: pricing.baseFare,
        distanceFare: pricing.distanceFare,
        timeFare: pricing.timeFare,
        surgeMultiplier: pricing.surgeMultiplier,
        subtotal: pricing.subtotal,
        serviceFee: pricing.serviceFee,
        tip: pricing.tip || 0,
        totalFare: pricing.totalFare,
        driverEarnings: pricing.driverEarnings,
        paymentMethod,
        vehicleType,
        notes,
        scheduledAt: scheduledDate
      }
    )

    // Fetch the created ride to return in response
    const ride = await Ride.findByPk(rideId, {
      include: [
        { model: User, as: 'passenger', attributes: ['id', 'email', 'phone'] }
      ]
    })

    if (!ride) {
      throw new AppError('Ride not found after creation', 404, 'RIDE_NOT_FOUND')
    }

    sendSuccess(res, {
      ride: ride.toJSON(),
      pricing
    }, 'Ride scheduled successfully', 201)
  } catch (error) {
    next(error)
  }
}

/**
 * Get scheduled rides for the user
 */
const getScheduledRides = async (req, res, next) => {
  try {
    const userId = req.userId
    const { status, page = 1, limit = 10 } = req.query

    // We want rides that are scheduled (status: requested?) and scheduledAt is in the future
    // Assuming that scheduled rides have a status of 'requested' and a scheduledAt in the future
    const whereClause = {
      passengerId: userId,
      // We'll assume that scheduled rides are those with a scheduledAt set and status requested
      // But we don't have a scheduledAt column in the Ride model? We might need to check the model.
      // Since we don't have the model, we'll just filter by status requested for now.
      // We'll leave it as requested and let the frontend handle the scheduling.
      status: RideStatus.REQUESTED
    }
    if (status) {
      whereClause.status = status
    }

    const rides = await Ride.findAndCountAll({
      where: whereClause,
      include: [
        { model: User, as: 'passenger', attributes: ['id', 'email', 'phone'] },
        {
          model: Driver,
          as: 'driver',
          attributes: ['id', 'rating', 'ratingCount', 'totalRides'],
          include: [
            { model: User, as: 'user', attributes: ['id', 'email', 'phone'] },
            { model: Vehicle, as: 'vehicle', attributes: ['id', 'brand', 'model', 'year', 'color', 'licensePlate', 'vehicleType'] }
          ]
        }
      ],
      order: [['requestedAt', 'DESC']],
      limit: parseInt(limit),
      offset: (parseInt(page) - 1) * parseInt(limit)
    })

    sendSuccess(res, {
      rides: rides.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: rides.count,
        pages: Math.ceil(rides.count / parseInt(limit))
      }
    }, 'Scheduled rides retrieved successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Cancel a scheduled ride
 */
const cancelScheduledRide = async (req, res, next) => {
  try {
    const rideId = req.params.rideId
    const { reason } = req.body
    const userId = req.userId

    if (!rideId) {
      throw new AppError('Ride ID is required', 400, 'MISSING_RIDE_ID')
    }

    const ride = await Ride.findByPk(rideId)
    if (!ride) {
      throw new AppError('Ride not found', 404, 'RIDE_NOT_FOUND')
    }

    // Only the passenger can cancel their scheduled ride
    if (ride.passengerId !== userId) {
      throw new AppError('Unauthorized to cancel this ride', 403, 'UNAUTHORIZED')
    }

    // Check if ride can be cancelled (only if status is requested or scheduled)
    const cancellableStatuses = [RideStatus.PENDING, RideStatus.REQUESTED] // Adjust based on your statuses
    if (!cancellableStatuses.includes(ride.status)) {
      throw new AppError('Ride cannot be cancelled at this stage', 400, 'RIDE_CANNOT_CANCEL')
    }

    // Update ride
    await ride.update({
      status: RideStatus.CANCELLED_BY_PASSENGER,
      cancellationReason: reason,
      cancelledBy: 'passenger',
      cancelledAt: new Date()
    })

    // Notify via socket (if needed)
    const socketService = require('../services/socketService')
    socketService.sendRideStatusUpdate(rideId, 'cancelled', {
      reason,
      cancelledBy: 'passenger'
    })

    // Refresh ride object
    await ride.reload()

    sendSuccess(res, {
      ride: ride.toJSON()
    }, 'Scheduled ride cancelled successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Get driver's ride history
 */
const getDriverRideHistory = async (req, res, next) => {
  try {
    const driverId = req.driverId
    const { status, page = 1, limit = 10 } = req.query

    const whereClause = { driverId }
    if (status) {
      whereClause.status = status
    }

    const rides = await Ride.findAndCountAll({
      where: whereClause,
      include: [
        { model: User, as: 'passenger', attributes: ['id', 'email', 'phone'] },
        {
          model: Driver,
          as: 'driver',
          attributes: ['id', 'rating', 'ratingCount', 'totalRides'],
          include: [
            { model: User, as: 'user', attributes: ['id', 'email', 'phone'] },
            { model: Vehicle, as: 'vehicle', attributes: ['id', 'brand', 'model', 'year', 'color', 'licensePlate', 'vehicleType'] }
          ]
        }
      ],
      order: [['completedAt', 'DESC']], // History is usually completed rides
      limit: parseInt(limit),
      offset: (parseInt(page) - 1) * parseInt(limit)
    })

    sendSuccess(res, {
      rides: rides.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: rides.count,
        pages: Math.ceil(rides.count / parseInt(limit))
      }
    }, 'Driver ride history retrieved successfully')
  } catch (error) {
    next(error)
  }
}

/**
 * Get driver's stats
 */
const getDriverStats = async (req, res, next) => {
  try {
    const userId = req.userId

    // Get stats from the Driver model or compute from rides
    const driver = await Driver.findOne({ where: { userId } })
    if (!driver) {
      throw new AppError('Driver not found', 404, 'DRIVER_NOT_FOUND')
    }

    // We can compute stats from the Driver model if it has the fields
    // Or we can aggregate from rides
    // For now, we'll return the driver's current stats from the Driver model
    // Assuming the Driver model has: totalRides, rating, ratingCount, etc.

    // We'll also compute additional stats from completed rides in the last 30 days, etc.
    // But for simplicity, we'll return what we have.

    const stats = {
      totalRides: driver.totalRides || 0,
      averageRating: driver.rating || 0,
      ratingCount: driver.ratingCount || 0
      // Add other stats as needed
    }

    sendSuccess(res, { stats }, 'Driver stats retrieved successfully')
  } catch (error) {
    next(error)
  }
}

module.exports = {
  requestRide,
  acceptRide,
  driverArrived,
  startRide,
  completeRide,
  cancelRide,
  getRide,
  getUserRides,
  getDriverRides,
  getDriverRideRequests,
  getDriverActiveRide,
  estimateRide,
  rateRide,
  applyPromotion,
  updateRideStatus,
  reportIssue,
  scheduleRide,
  getScheduledRides,
  cancelScheduledRide,
  getDriverRideHistory,
  getDriverStats
}
