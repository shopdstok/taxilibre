'use strict'

/**
 * Seeder Script: Populate TaxiLibre Database with Initial Data
 * Creates:
 *   - 1 admin user
 *   - 2 drivers with vehicles
 *   - 5 passengers
 *   - 3-4 rides of test (completed, cancelled, etc.)
 */

const { logger } = require('../services/loggingService')
const bcrypt = require('bcryptjs')

// Import dynamique pour éviter les erreurs circulaires
let sequelize
let User, Driver, Vehicle, Ride, Payment, Rating, Promotion

async function seed () {
  let transaction

  try {
    // Import de la configuration de la base de données
    const dbConfig = require('../config/database')
    sequelize = dbConfig.sequelize

    // Import des modèles
    User = require('../models/User')
    Driver = require('../models/Driver')
    Vehicle = require('../models/Vehicle')
    Ride = require('../models/Ride')
    Payment = require('../models/Payment')
    Rating = require('../models/Rating')
    Promotion = require('../models/Promotion')

    // Test de la connexion
    console.log('[SEEDER] Testing database connection...')
    await sequelize.authenticate()
    console.log('[SEEDER] ��� � � ✓ Database connection successful')

    // Commencer une transaction pour garantir l'atomicité
    transaction = await sequelize.transaction()
    console.log('[SEEDER] ��� � Transaction started')

    // 1. Créer l'admin
    console.log('[SEEDER] Creating admin user...')
    const adminPassword = await bcrypt.hash('AdminSecurePass123!', 12)
    const admin = await User.create({
      email: 'admin@taxilibre.com',
      passwordHash: adminPassword,
      firstName: 'Admin',
      lastName: 'User',
      role: 'admin',
      isVerified: true
    }, { transaction })
    console.log('[SEEDER] Admin created: ' + admin.email)

    // 2. Créer les passagers
    console.log('[SEEDER] Creating passengers...')
    const passengers = []
    for (let i = 1; i <= 5; i++) {
      const password = await bcrypt.hash('passenger123', 12)
      const passenger = await User.create({
        email: `passenger${i}@taxilibre.com`,
        passwordHash: password,
        firstName: `Passenger${i}`,
        lastName: `${i}`,
        phone: `+3360000${10 + i}`,
        role: 'passenger',
        isVerified: true
      }, { transaction })
      passengers.push(passenger)
      console.log('[SEEDER] Passenger created: ' + passenger.email)
    }

    // 3. Créer les conducteurs avec véhicules
    console.log('[SEEDER] Creating drivers with vehicles...')
    const drivers = []
    const vehicles = []

    for (let i = 1; i <= 2; i++) {
      // Créer l'utilisateur conducteur
      const driverPassword = await bcrypt.hash('driver123', 12)
      const driverUser = await User.create({
        email: `driver${i}@taxilibre.com`,
        passwordHash: driverPassword,
        firstName: `Driver${i}`,
        lastName: `${i}`,
        phone: `+3370000${10 + i}`,
        role: 'driver',
        isVerified: true
      }, { transaction })

      // Créer le profil conducteur
      const driver = await Driver.create({
        userId: driverUser.id,
        isAvailable: true,
        currentLat: 48.8566 + (i * 0.01), // Paris coordinates
        currentLng: 2.3522 + (i * 0.01),
        ratingAvg: 4.5 + (i * 0.1),
        ratingCount: 50 + (i * 10),
        documentsStatus: 'approved'
      }, { transaction })
      drivers.push({ user: driverUser, driver })

      // Créer le véhicule associé
      const vehicle = await Vehicle.create({
        driverId: driver.id,
        type: i === 1 ? 'ECONOMY' : 'COMFORT',
        brand: i === 1 ? 'Toyota' : 'Honda',
        model: i === 1 ? 'Prius' : 'Civic',
        color: i === 1 ? 'Blue' : 'Red',
        licensePlate: `TAXI-00${i}`,
        year: 2020 + i,
        seats: 4,
        isApproved: true
      }, { transaction })
      vehicles.push(vehicle)

      console.log('[SEEDER] Driver and vehicle created: ' + driverUser.email)
    }

    // 4. Créer quelques promotions
    console.log('[SEEDER] Creating promotions...')
    const promotions = []
    const day = 86400000

    const promo1 = await Promotion.create({
      code: 'WELCOME10',
      description: '10% de réduction de bienvenue',
      discountType: 'PERCENTAGE',
      discountValue: 10,
      maxDiscountAmount: 5,
      minimumFare: 5,
      validFrom: new Date(Date.now() - day),
      validUntil: new Date(Date.now() + day * 30),
      status: 'ACTIVE'
    }, { transaction })
    promotions.push(promo1)
    console.log('[SEEDER] Promotion created: ' + promo1.code)

    const promo2 = await Promotion.create({
      code: 'SAVE2EURO',
      description: '2 EUR de réduction',
      discountType: 'FIXED_AMOUNT',
      discountValue: 2,
      minimumFare: 10,
      validFrom: new Date(Date.now() - day),
      validUntil: new Date(Date.now() + day * 60),
      status: 'ACTIVE'
    }, { transaction })
    promotions.push(promo2)
    console.log('[SEEDER] Promotion created: ' + promo2.code)

    // 5. Créer des courses de test
    console.log('[SEEDER] Creating test rides...')
    const rides = []

    const fare = (base, dist, time, fee) => ({
      baseFare: base,
      distanceFare: dist,
      timeFare: time,
      subtotal: base + dist + time,
      serviceFee: fee,
      totalFare: base + dist + time + fee,
      driverEarnings: base + dist + time,
      platformFee: fee
    })

    // Course 1: Complétée
    const ride1 = await Ride.create({
      passengerId: passengers[0].id,
      driverId: drivers[0].driver.id,
      vehicleId: vehicles[0].id,
      status: 'COMPLETED',
      pickupAddress: '1 Rue de Rivoli, Paris',
      pickupLat: 48.8566,
      pickupLng: 2.3522,
      dropoffAddress: '5 Avenue des Champs-Élysées, Paris',
      dropoffLat: 48.8606,
      dropoffLng: 2.3376,
      vehicleType: 'ECONOMY',
      distance: 1.5,
      duration: 300,
      ...fare(2.5, 1.5, 0.5, 0.9),
      requestedAt: new Date(Date.now() - day * 2),
      driverAssignedAt: new Date(Date.now() - day * 2 + 60000),
      startedAt: new Date(Date.now() - day * 2 + 120000),
      completedAt: new Date(Date.now() - day * 2 + 420000),
      passengerRating: 5,
      driverRating: 5,
      passengerReview: 'Excellent service, very professional driver!',
      driverReview: 'Great passenger, smooth ride.'
    }, { transaction })
    rides.push(ride1)
    console.log('[SEEDER] Completed ride created: ' + ride1.id)

    // Créer le paiement pour la course 1
    await Payment.create({
      rideId: ride1.id,
      amount: ride1.totalFare,
      currency: 'EUR',
      method: 'CARD',
      status: 'CAPTURED',
      platformFee: ride1.platformFee,
      driverEarnings: ride1.driverEarnings,
      processedAt: ride1.completedAt
    }, { transaction })
    console.log('[SEEDER] Payment created for completed ride: ' + ride1.id)

    // Créer une évaluation pour la course 1 (passenger -> driver)
    await Rating.create({
      rideId: ride1.id,
      fromUserId: passengers[0].id,
      toUserId: drivers[0].driver.userId,
      score: 5,
      comment: 'Excellent service, very professional driver!'
    }, { transaction })
    console.log('[SEEDER] Rating created for completed ride: ' + ride1.id)

    // Course 2: Annulée
    const ride2 = await Ride.create({
      passengerId: passengers[1].id,
      driverId: drivers[1].driver.id,
      vehicleId: vehicles[1].id,
      status: 'CANCELLED_BY_PASSENGER',
      pickupAddress: '10 Boulevard Haussmann, Paris',
      pickupLat: 48.8738,
      pickupLng: 2.2950,
      dropoffAddress: '20 Rue de la Paix, Paris',
      dropoffLat: 48.8584,
      dropoffLng: 2.2945,
      vehicleType: 'COMFORT',
      distance: 2.1,
      duration: 420,
      ...fare(3.0, 2.0, 1.0, 1.0),
      requestedAt: new Date(Date.now() - day),
      driverAssignedAt: new Date(Date.now() - day + 60000),
      cancelledAt: new Date(Date.now() - day + 300000),
      cancelledBy: 'PASSENGER',
      cancellationReason: 'Changed plans'
    }, { transaction })
    rides.push(ride2)
    console.log('[SEEDER] Cancelled ride created: ' + ride2.id)

    // Course 3: En attente
    const ride3 = await Ride.create({
      passengerId: passengers[2].id,
      status: 'PENDING',
      pickupAddress: '30 Rue du Faubourg Saint-Honoré, Paris',
      pickupLat: 48.8848,
      pickupLng: 2.3469,
      dropoffAddress: '1 Rue de Rivoli, Paris',
      dropoffLat: 48.8566,
      dropoffLng: 2.3522,
      vehicleType: 'ECONOMY',
      distance: 1.8,
      duration: 360,
      ...fare(2.5, 1.6, 0.7, 0.9),
      requestedAt: new Date()
    }, { transaction })
    rides.push(ride3)
    console.log('[SEEDER] Requested ride created: ' + ride3.id)

    // Valider la transaction
    await transaction.commit()
    console.log('[SEEDER] Transaction committed successfully')

    // Afficher le résumé
    console.log('\n[SEEDER] Seeding completed successfully!')
    console.log('[SEEDER] Summary:')
    console.log('[SEEDER]    • 1 admin user')
    console.log('[SEEDER]    • ' + passengers.length + ' passengers')
    console.log('[SEEDER]    • ' + drivers.length + ' drivers with vehicles')
    console.log('[SEEDER]    • ' + promotions.length + ' promotions')
    console.log('[SEEDER]    • ' + rides.length + ' rides')
    console.log('[SEEDER]    • 1 payment')
    console.log('[SEEDER]    • 1 rating')

    return true
  } catch (error) {
    // Annuler la transaction en cas d'erreur
    if (transaction) await transaction.rollback()
    console.error('[SEEDER] Seeding failed:', error.message)
    logger.error('[SEEDER] Seeding failed:', error)
    return false
  }
}

// Exporter la fonction pour utilisation dans d'autres scripts
module.exports = seed

// Exécution directe : node scripts/seed.js
if (require.main === module) {
  seed()
    .then(success => {
      if (success) {
        console.log('[SEEDER] Process completed')
        process.exit(0)
      } else {
        console.log('[SEEDER] Process completed with errors')
        process.exit(1)
      }
    })
    .catch(err => {
      console.error('[SEEDER] Fatal error:', err.message)
      process.exit(1)
    })
}
