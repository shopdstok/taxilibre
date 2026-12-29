const { PricingZone, Vehicle, PromoCode } = require('../models')
// const { calculateSurgeMultiplier } = require('./matchingService');
let redis
try {
  redis = require('../config/redis')
} catch (e) {
  redis = {
    get: async () => null,
    setex: async () => {},
    del: async () => {},
    incr: async () => 1,
    getAsync: async () => null,
    setexAsync: async () => {}
  }
}
const { Sequelize, Op } = require('sequelize')
const { logger } = require('./loggingService')

class PricingService {
  constructor () {
    // Default pricing fallbacks if no zone found
    this.defaultPricing = {
      ECONOMY: { base: 2.50, perKm: 1.20, perMinute: 0.25, minimum: 5.00 },
      COMFORT: { base: 3.50, perKm: 1.80, perMinute: 0.35, minimum: 7.00 },
      PREMIUM: { base: 5.00, perKm: 2.50, perMinute: 0.50, minimum: 10.00 },
      VAN: { base: 4.00, perKm: 2.00, perMinute: 0.40, minimum: 8.00 },
      ACCESSIBLE: { base: 3.50, perKm: 1.80, perMinute: 0.35, minimum: 7.00 }
    }
  }

  async calculateRidePrice (rideData) {
    const {
      distanceKm,
      durationMinutes,
      vehicleTypeId,
      pickupLatitude,
      pickupLongitude,
      dropoffLatitude,
      dropoffLongitude,
      rideTime = new Date(),
      passengerId = null,
      promoCode = null
    } = rideData

    try {
      // Determine vehicle type string
      let vehicleType = 'ECONOMY'
      if (typeof vehicleTypeId === 'string' && !vehicleTypeId.match(/^[0-9a-fA-F-]+$/)) {
        // vehicleTypeId is already the type string
        vehicleType = vehicleTypeId
      } else if (vehicleTypeId) {
        // vehicleTypeId is an ID, look it up
        const vehicle = await Vehicle.findByPk(vehicleTypeId)
        if (vehicle) vehicleType = vehicle.type
      } else if (rideData.vehicleType) {
        vehicleType = rideData.vehicleType
      }

      // Normalize vehicleType case
      vehicleType = vehicleType.toUpperCase()

      // Get pricing zones for pickup and dropoff locations
      const pickupZone = await this.getPricingZone(pickupLatitude, pickupLongitude)
      const dropoffZone = await this.getPricingZone(dropoffLatitude, dropoffLongitude)

      // Use pickup zone pricing as primary (or dropoff if pickup not found)
      const pricingZone = pickupZone || dropoffZone

      // Get pricing config for vehicle type in this zone
      const vehiclePricing = this.getVehiclePricing(pricingZone, vehicleType) ||
                            this.defaultPricing[vehicleType] ||
                            this.defaultPricing.ECONOMY

      const billableDistance = Math.max(distanceKm, vehiclePricing.baseDistance || 1)

      const basePrice = vehiclePricing.base
      const distancePrice = billableDistance * vehiclePricing.perKm
      const timePrice = durationMinutes * vehiclePricing.perMinute

      const zoneSurcharges = 0

      const hour = rideTime.getHours()
      const timeMultiplier = this.getTimeMultiplier(hour)
      const weatherMultiplier = await this.getWeatherMultiplier(pickupLatitude, pickupLongitude)
      const demandMultiplier = await this.getDemandMultiplier(pickupLatitude, pickupLongitude)
      const surgeMultiplier = await this.getSurgeMultiplier(pickupLatitude, pickupLongitude, vehicleType)

      const subtotal = basePrice + distancePrice + timePrice + zoneSurcharges
      const calculatedPrice = subtotal *
        surgeMultiplier *
        timeMultiplier *
        weatherMultiplier *
        demandMultiplier
      const multipliedPrice = Math.max(calculatedPrice, Number(vehiclePricing.minimum) || 0)

      const serviceFee = Math.max(multipliedPrice * 0.15, 1.00)
      const taxes = multipliedPrice * 0.10

      const promoResult = promoCode
        ? await this.applyPromoCode(multipliedPrice, promoCode, passengerId)
        : { isValid: false, finalPrice: multipliedPrice }

      const finalPrice = promoResult.finalPrice + serviceFee + taxes
      const fareSubtotal = Math.round(multipliedPrice * 100) / 100
      const normalizedServiceFee = Math.round(serviceFee * 100) / 100
      const promoDiscount = promoResult.isValid
        ? Math.round((multipliedPrice - promoResult.finalPrice) * 100) / 100
        : 0
      const totalFare = Math.round(finalPrice * 100) / 100

      return {
        basePrice: Math.round(basePrice * 100) / 100,
        distancePrice: Math.round(distancePrice * 100) / 100,
        timePrice: Math.round(timePrice * 100) / 100,
        zoneSurcharges: Math.round(zoneSurcharges * 100) / 100,
        surgeMultiplier: Math.round(surgeMultiplier * 100) / 100,
        timeMultiplier: Math.round(timeMultiplier * 100) / 100,
        weatherMultiplier: Math.round(weatherMultiplier * 100) / 100,
        demandMultiplier: Math.round(demandMultiplier * 100) / 100,
        serviceFee: normalizedServiceFee,
        taxes: Math.round(taxes * 100) / 100,
        promoDiscount,
        discountAmount: promoDiscount,
        promoCode: promoResult.isValid ? promoResult.promoCode : null,
        totalPrice: totalFare,
        baseFare: Math.round(basePrice * 100) / 100,
        distanceFare: Math.round(distancePrice * 100) / 100,
        timeFare: Math.round(timePrice * 100) / 100,
        subtotal: fareSubtotal,
        tip: 0,
        totalFare,
        driverEarnings: Math.max(0, Math.round((fareSubtotal - normalizedServiceFee) * 100) / 100),
        platformFee: normalizedServiceFee,
        effectiveSurgeMultiplier: Math.round(
          surgeMultiplier * timeMultiplier * weatherMultiplier * demandMultiplier * 100
        ) / 100,
        currency: 'EUR',
        breakdown: {
          vehicleType,
          distanceKm: Math.round(distanceKm * 100) / 100,
          durationMinutes,
          billableDistance: Math.round(billableDistance * 100) / 100,
          zones: {
            pickup: pickupZone ? pickupZone.nom : 'Standard',
            dropoff: dropoffZone ? dropoffZone.nom : 'Standard'
          },
          pricing: vehiclePricing,
          rideTime: rideTime.toISOString(),
          surgeApplied: surgeMultiplier > 1.0
        }
      }
    } catch (error) {
      logger.error('Erreur lors du calcul du prix du trajet', { error, rideData })
      throw new Error('Échec du calcul du prix du trajet')
    }
  }

  getTimeMultiplier (hour) {
    const peakPeriods = [
      { start: 7, end: 9, multiplier: 1.3 },
      { start: 17, end: 19, multiplier: 1.4 },
      { start: 22, end: 5, multiplier: 1.2 }
    ]

    for (const period of peakPeriods) {
      if (period.start <= period.end) {
        if (hour >= period.start && hour <= period.end) {
          return period.multiplier
        }
      } else {
        if (hour >= period.start || hour <= period.end) {
          return period.multiplier
        }
      }
    }

    return 1.0
  }

  async getPricingZone (latitude, longitude) {
    try {
      const cacheKey = 'zone:' + Math.floor(latitude * 1000) + ':' + Math.floor(longitude * 1000)
      const cachedZone = await redis.get(cacheKey)
      if (cachedZone) return JSON.parse(cachedZone)

      const point = Sequelize.fn(
        'ST_SetSRID',
        Sequelize.fn('ST_MakePoint', Number(longitude), Number(latitude)),
        4326
      )
      const zone = await PricingZone.findOne({
        where: {
          [Op.and]: [
            { status: 'ACTIVE' },
            Sequelize.where(
              Sequelize.fn('ST_Contains', Sequelize.col('boundaries'), point),
              true
            )
          ]
        },
        order: [['priority', 'DESC'], ['createdAt', 'ASC']]
      })

      if (zone) {
        await redis.setex(cacheKey, 3600, JSON.stringify(zone.get({ plain: true })))
      }
      return zone
    } catch (error) {
      logger.warn('Erreur lors de la recherche de zone de tarification', { error, latitude, longitude })
      return null
    }
  }

  getVehiclePricing (pricingZone, vehicleType) {
    if (!pricingZone) return null

    const applicableTypes = pricingZone.applicableVehicleTypes
    if (Array.isArray(applicableTypes) &&
        applicableTypes.length > 0 &&
        !applicableTypes.includes(vehicleType)) {
      return null
    }

    const pricing = {
      base: Number(pricingZone.baseFare),
      perKm: Number(pricingZone.perKmRate),
      perMinute: Number(pricingZone.perMinuteRate),
      minimum: Number(pricingZone.minimumFare) || 0,
      baseDistance: 1
    }
    return [pricing.base, pricing.perKm, pricing.perMinute].every(Number.isFinite)
      ? pricing
      : null
  }

  async getWeatherMultiplier (latitude, longitude) {
    try {
      const cacheKey = 'weather:' + Math.floor(latitude * 100) + ':' + Math.floor(longitude * 100)
      const cachedWeather = await redis.get(cacheKey)
      if (!cachedWeather) return 1.0

      const weather = JSON.parse(cachedWeather)
      const multiplier = Number(weather.multiplier)
      return Number.isFinite(multiplier) && multiplier >= 1 ? multiplier : 1.0
    } catch (error) {
      return 1.0
    }
  }

  async getDemandMultiplier (latitude, longitude) {
    try {
      const areaKey = `demand:${Math.floor(latitude * 100)}:${Math.floor(longitude * 100)}`
      const recentRequests = await redis.get(areaKey) || 0

      let demandMultiplier = 1.0
      if (recentRequests > 10) {
        demandMultiplier = 1.2
      } else if (recentRequests > 5) {
        demandMultiplier = 1.1
      }

      return demandMultiplier
    } catch (error) {
      return 1.0
    }
  }

  async getSurgeMultiplier (latitude, longitude, vehicleType) {
    try {
      const cacheKey = 'surge:v2:' + Math.floor(latitude * 1000) + ':' +
        Math.floor(longitude * 1000) + ':' + vehicleType
      const cachedSurge = await redis.get(cacheKey)
      if (cachedSurge) {
        const parsedSurge = Number(cachedSurge)
        if (Number.isFinite(parsedSurge) && parsedSurge >= 1) return parsedSurge
      }

      const zone = await this.getPricingZone(latitude, longitude)
      const applicableTypes = zone?.applicableVehicleTypes
      const appliesToVehicle = !Array.isArray(applicableTypes) ||
        applicableTypes.length === 0 ||
        applicableTypes.includes(vehicleType)
      const configuredMultiplier = appliesToVehicle ? Number(zone?.surgeMultiplier) : 1
      const surgeMultiplier = Number.isFinite(configuredMultiplier)
        ? Math.max(1, Math.min(5, configuredMultiplier))
        : 1

      await redis.setex(cacheKey, 60, String(surgeMultiplier))
      return surgeMultiplier
    } catch (error) {
      return 1.0
    }
  }

  async applyPromoCode (totalPrice, promoCode, passengerId) {
    try {
      if (!promoCode) {
        return { isValid: false, finalPrice: totalPrice }
      }

      const cacheKey = `promo:${promoCode.toUpperCase()}`
      const cachedPromo = await redis.get(cacheKey)

      if (cachedPromo) {
        const promo = JSON.parse(cachedPromo)
        return this.calculatePromoDiscount(totalPrice, promo)
      }

      const promo = await PromoCode.findOne({
        where: {
          code: promoCode.toUpperCase(),
          isActive: true,
          startDate: { [Op.lte]: new Date() },
          endDate: { [Op.gte]: new Date() }
        }
      })

      if (!promo) {
        return { isValid: false, finalPrice: totalPrice }
      }

      await redis.setex(cacheKey, 300, JSON.stringify(promo.get({ plain: true })))

      return this.calculatePromoDiscount(totalPrice, promo)
    } catch (error) {
      logger.warn("Erreur lors de l'application du code promo", {
        error,
        promoCode
      })
      return { isValid: false, finalPrice: totalPrice }
    }
  }

  calculatePromoDiscount (totalPrice, promo) {
    let discountAmount = 0

    if (promo.type === 'PERCENTAGE') {
      discountAmount = totalPrice * (promo.valeur / 100)
      if (promo.valeurMax) {
        discountAmount = Math.min(discountAmount, promo.valeurMax)
      }
    } else if (promo.type === 'FIXED_AMOUNT') {
      if (!promo.montantMinimum || totalPrice >= promo.montantMinimum) {
        discountAmount = promo.valeur
      }
    } else if (promo.type === 'FREE_RIDE') {
      if (totalPrice <= promo.valeurMax) {
        discountAmount = totalPrice
      } else {
        discountAmount = promo.valeurMax
      }
    }

    const finalPrice = Math.max(totalPrice - discountAmount, 0)

    return {
      isValid: true,
      discountAmount: Math.round(discountAmount * 100) / 100,
      finalPrice: Math.round(finalPrice * 100) / 100,
      promoCode: promo.code,
      promoType: promo.type
    }
  }

  async getEstimatedFare (pickup, dropoff, vehicleTypeId = null, options = {}) {
    const distance = this.calculateDistance(
      pickup.latitude, pickup.longitude,
      dropoff.latitude, dropoff.longitude
    )

    const estimatedDuration = Math.ceil(distance * 2.5)

    return await this.calculateRidePrice({
      distanceKm: distance,
      durationMinutes: estimatedDuration,
      vehicleTypeId,
      pickupLatitude: pickup.latitude,
      pickupLongitude: pickup.longitude,
      dropoffLatitude: dropoff.latitude,
      dropoffLongitude: dropoff.longitude,
      ...options
    })
  }

  calculateDistance (lat1, lon1, lat2, lon2) {
    const R = 6371 // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180
    const dLon = (lon2 - lon1) * Math.PI / 180

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2)

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return R * c // Returns distance in km
  }
}

module.exports = new PricingService()
