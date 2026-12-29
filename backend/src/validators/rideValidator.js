const { z } = require('zod')

const coordinate = (minimum, maximum) => z.preprocess((value) => {
  if (typeof value === 'string' && value.trim() !== '') return Number(value)
  return value
}, z.number().finite().min(minimum).max(maximum))

const normalizeVehicleType = (value) => {
  if (typeof value !== 'string') return value
  const normalized = value.trim().toUpperCase()
  const aliases = {
    STANDARD: 'ECONOMY',
    SEDAN: 'ECONOMY',
    SUV: 'VAN',
    XL: 'VAN',
    LUXURY: 'PREMIUM'
  }
  return aliases[normalized] || normalized
}

const createRideSchema = z.preprocess((value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value

  const body = { ...value }
  const pickup = body.pickup && typeof body.pickup === 'object' ? body.pickup : {}
  const destination = body.destination && typeof body.destination === 'object' ? body.destination : {}

  body.pickupLatitude ??= pickup.lat ?? pickup.latitude
  body.pickupLongitude ??= pickup.lng ?? pickup.longitude
  body.pickupAddress ??= pickup.address
  body.dropoffLatitude ??= destination.lat ?? destination.latitude
  body.dropoffLongitude ??= destination.lng ?? destination.longitude
  body.dropoffAddress ??= destination.address
  body.notes ??= body.specialRequests

  return body
}, z.object({
  pickupLatitude: coordinate(-90, 90),
  pickupLongitude: coordinate(-180, 180),
  pickupAddress: z.string().trim().max(255).optional(),
  dropoffLatitude: coordinate(-90, 90),
  dropoffLongitude: coordinate(-180, 180),
  dropoffAddress: z.string().trim().max(255).optional(),
  vehicleType: z.preprocess(normalizeVehicleType,
    z.enum(['ECONOMY', 'COMFORT', 'PREMIUM', 'VAN', 'ACCESSIBLE']).optional()),
  paymentMethod: z.preprocess((value) => (
    typeof value === 'string' ? value.trim().toUpperCase() : value
  ), z.enum(['CARD', 'CASH', 'WALLET', 'PAYPAL', 'APPLE_PAY', 'GOOGLE_PAY']).optional()),
  notes: z.string().trim().max(1000).optional(),
  promoCode: z.string().trim().max(50).optional()
}))

const acceptRideSchema = z.object({
  rideId: z.string().uuid()
})

module.exports = {
  createRideSchema,
  acceptRideSchema
}
