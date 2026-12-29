const locationService = require('../services/locationService')
const geolocationService = require('../services/geolocationService')
const matchingService = require('../services/matchingService')
const { sendSuccess } = require('../utils/response')
const AppError = require('../middleware/errorMiddleware').AppError
const { Ride, RideStatus, Driver, Vehicle, DriverStatus } = require('../models')

/**
 * Get address from coordinates
 */
const getAddressFromCoords = async (req, res, next) => {
  try {
    const { lat, lng } = req.query

    if (!lat || !lng) {
      throw new AppError('Latitude and longitude are required', 400, 'MISSING_COORDS')
    }

    const result = await locationService.getAddressFromCoords(parseFloat(lat), parseFloat(lng))

    return sendSuccess(res, result, 'Address retrieved successfully', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Get coordinates from address
 */
const getCoordsFromAddress = async (req, res, next) => {
  try {
    const { address } = req.query

    if (!address) {
      throw new AppError('Address is required', 400, 'MISSING_ADDRESS')
    }

    const result = await locationService.getCoordsFromAddress(address)

    return sendSuccess(res, result, 'Coordinates retrieved successfully', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Autocomplete addresses
 */
const autocompleteAddress = async (req, res, next) => {
  try {
    const { input, lat, lng, radius } = req.query

    if (!input) {
      throw new AppError('Input is required', 400, 'MISSING_INPUT')
    }

    const location = lat && lng ? { lat: parseFloat(lat), lng: parseFloat(lng) } : null
    const result = await locationService.autocompleteAddress(input, location, radius ? parseInt(radius) : null)

    return sendSuccess(res, result, 'Autocomplete results retrieved successfully', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Get place details
 */
const getPlaceDetails = async (req, res, next) => {
  try {
    const { placeId } = req.params

    if (!placeId) {
      throw new AppError('Place ID is required', 400, 'MISSING_PLACE_ID')
    }

    const result = await locationService.getPlaceDetails(placeId)

    return sendSuccess(res, result, 'Place details retrieved successfully', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Calculate distance
 */
const calculateDistance = async (req, res, next) => {
  try {
    const { lat1, lng1, lat2, lng2 } = req.body

    if (!lat1 || !lng1 || !lat2 || !lng2) {
      throw new AppError('All coordinates are required', 400, 'MISSING_COORDS')
    }

    const result = locationService.calculateDistance(
      parseFloat(lat1),
      parseFloat(lng1),
      parseFloat(lat2),
      parseFloat(lng2)
    )

    return sendSuccess(res, result, 'Distance calculated successfully', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Get distance matrix
 */
const getDistanceMatrix = async (req, res, next) => {
  try {
    const { origins, destinations, mode } = req.body

    if (!origins || !destinations) {
      throw new AppError('Origins and destinations are required', 400, 'MISSING_LOCATIONS')
    }

    const result = await locationService.getDistanceMatrix(origins, destinations, mode || 'driving')

    return sendSuccess(res, result, 'Distance matrix retrieved successfully', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Get directions
 */
const getDirections = async (req, res, next) => {
  try {
    const { origin, destination, waypoints, mode } = req.body

    if (!origin || !destination) {
      throw new AppError('Origin and destination are required', 400, 'MISSING_LOCATIONS')
    }

    const result = await locationService.getDirections(
      origin,
      destination,
      waypoints || [],
      mode || 'driving'
    )

    return sendSuccess(res, result, 'Directions retrieved successfully', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Start tracking driver location
 */
const startDriverTracking = async (req, res, next) => {
  try {
    const { lat, lng } = req.body || {}
    const driverId = req.driverId
    const latitude = Number(lat)
    const longitude = Number(lng)

    if (lat === undefined || lat === null || lng === undefined || lng === null ||
        !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new AppError('Valid latitude and longitude are required', 400, 'INVALID_COORDS')
    }

    const result = await geolocationService.startTrackingDriver(driverId, { lat: latitude, lng: longitude })
    const driver = await Driver.findByPk(driverId)
    const vehicle = await Vehicle.findOne({ where: { driverId } })
    if (driver?.status === DriverStatus.AVAILABLE && vehicle) {
      await matchingService.updateDriverLocation(driverId, latitude, longitude, vehicle.type)
    }

    return sendSuccess(res, result, 'Driver tracking started', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Stop tracking driver location
 */
const stopDriverTracking = async (req, res, next) => {
  try {
    const driverId = req.driverId
    const vehicle = await Vehicle.findOne({ where: { driverId } })
    const result = await geolocationService.stopTrackingDriver(driverId)
    if (vehicle) await matchingService.removeDriverFromMatching(driverId, vehicle.type)

    return sendSuccess(res, result, 'Driver tracking stopped', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Update driver location
 */
const updateDriverLocation = async (req, res, next) => {
  try {
    const { lat, lng } = req.body || {}
    const driverId = req.driverId
    const latitude = Number(lat)
    const longitude = Number(lng)

    if (lat === undefined || lat === null || lng === undefined || lng === null ||
        !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new AppError('Valid latitude and longitude are required', 400, 'INVALID_COORDS')
    }

    const driver = await Driver.findByPk(driverId)
    if (!driver) throw new AppError('Driver not found', 404, 'DRIVER_NOT_FOUND')

    const result = await geolocationService.updateDriverLocation(driverId, { lat: latitude, lng: longitude })
    const vehicle = await Vehicle.findOne({ where: { driverId } })
    if (driver.status === DriverStatus.AVAILABLE && vehicle) {
      await matchingService.updateDriverLocation(driverId, latitude, longitude, vehicle.type)
    } else if (vehicle) {
      await matchingService.removeDriverFromMatching(driverId, vehicle.type)
    }

    return sendSuccess(res, result, 'Driver location updated', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Get driver location
 */
const getDriverLocation = async (req, res, next) => {
  try {
    const { driverId } = req.params
    const isOwnDriverProfile = req.userRole === 'driver' && req.driverId === driverId
    const isAdmin = req.userRole === 'admin'
    const activeRide = isAdmin || isOwnDriverProfile
      ? null
      : await Ride.findOne({
        where: {
          driverId,
          passengerId: req.userId,
          status: [RideStatus.DRIVER_ASSIGNED, RideStatus.DRIVER_ARRIVED, RideStatus.IN_PROGRESS]
        }
      })

    if (!isAdmin && !isOwnDriverProfile && !activeRide) {
      throw new AppError('Access denied', 403, 'ACCESS_DENIED')
    }

    const result = await geolocationService.getDriverLocation(driverId)

    if (!result) {
      throw new AppError('Driver location not found', 404, 'LOCATION_NOT_FOUND')
    }

    return sendSuccess(res, result, 'Driver location retrieved', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Update passenger location
 */
const updatePassengerLocation = async (req, res, next) => {
  try {
    const { lat, lng } = req.body
    const userId = req.userId

    if (!lat || !lng) {
      throw new AppError('Latitude and longitude are required', 400, 'MISSING_COORDS')
    }

    const result = await geolocationService.updatePassengerLocation(userId, { lat, lng })

    return sendSuccess(res, result, 'Passenger location updated', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Get nearby drivers
 */
const getNearbyDrivers = async (req, res, next) => {
  try {
    const { lat, lng, radius, limit, vehicleType } = req.query

    if (!lat || !lng) {
      throw new AppError('Latitude and longitude are required', 400, 'MISSING_COORDS')
    }

    const latitude = Number(lat)
    const longitude = Number(lng)
    const searchRadius = radius === undefined ? undefined : Number(radius)
    const resultLimit = limit === undefined ? undefined : Number(limit)
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
      (searchRadius !== undefined && (!Number.isFinite(searchRadius) || searchRadius <= 0 || searchRadius > 20)) ||
      (resultLimit !== undefined && (!Number.isInteger(resultLimit) || resultLimit < 1 || resultLimit > 10))) {
      throw new AppError('Invalid location search parameters', 400, 'INVALID_LOCATION_QUERY')
    }

    const result = await geolocationService.getNearbyDrivers(
      { lat: latitude, lng: longitude },
      searchRadius,
      resultLimit
    )

    // Filter by vehicle type if specified
    let filteredDrivers = result
    if (vehicleType) {
      filteredDrivers = result.filter(d => d.vehicle === vehicleType)
    }

    return sendSuccess(res, filteredDrivers, 'Nearby drivers retrieved', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Get matching drivers for ride
 */
const getMatchingDrivers = async (req, res, next) => {
  try {
    const { pickupLat, pickupLng, dropoffLat, dropoffLng, vehicleType, limit } = req.body

    if (!pickupLat || !pickupLng || !dropoffLat || !dropoffLng) {
      throw new AppError('Pickup and dropoff coordinates are required', 400, 'MISSING_COORDS')
    }

    const result = await geolocationService.getMatchingDrivers(
      { lat: parseFloat(pickupLat), lng: parseFloat(pickupLng) },
      { lat: parseFloat(dropoffLat), lng: parseFloat(dropoffLng) },
      {
        vehicleType,
        limit: limit ? parseInt(limit) : 5
      }
    )

    return sendSuccess(res, result, 'Matching drivers retrieved', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Calculate route
 */
const calculateRoute = async (req, res, next) => {
  try {
    const { origin, destination } = req.body

    if (!origin || !destination) {
      throw new AppError('Origin and destination are required', 400, 'MISSING_LOCATIONS')
    }

    const result = await geolocationService.calculateRoute(origin, destination)

    return sendSuccess(res, result, 'Route calculated successfully', 200)
  } catch (error) {
    next(error)
  }
}

/**
 * Get online drivers count
 */
const getOnlineDriversCount = async (req, res, next) => {
  try {
    const count = await geolocationService.getOnlineDriversCount()

    return sendSuccess(res, { count }, 'Online drivers count retrieved', 200)
  } catch (error) {
    next(error)
  }
}

module.exports = {
  getAddressFromCoords,
  getCoordsFromAddress,
  autocompleteAddress,
  getPlaceDetails,
  calculateDistance,
  getDistanceMatrix,
  getDirections,
  startDriverTracking,
  stopDriverTracking,
  updateDriverLocation,
  getDriverLocation,
  updatePassengerLocation,
  getNearbyDrivers,
  getMatchingDrivers,
  calculateRoute,
  getOnlineDriversCount
}
