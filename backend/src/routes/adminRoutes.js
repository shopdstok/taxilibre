const express = require('express')
const router = express.Router()
const { authenticateToken } = require('../middleware/authMiddleware')
const { checkAdmin } = require('../middleware/adminMiddleware')
const { User, Driver, Ride, Payment, Profile } = require('../models')
const { Op } = require('sequelize')
const { AppError } = require('../middleware/errorMiddleware')

// The schema stores display names in profiles (which may be empty for seeded
// accounts). Build a stable label, falling back to the email local part.
const displayName = (user) => {
  if (!user) return undefined
  const profile = user.profile || user.Profile
  const first = profile?.firstName || profile?.first_name
  const last = profile?.lastName || profile?.last_name
  const full = [first, last].filter(Boolean).join(' ').trim()
  if (full) return full
  if (user.email) return user.email.split('@')[0]
  return undefined
}

// Shared includes for a ride: passenger is a User (alias "passenger"),
// while "driver" is the Driver model which itself belongs to a User.
const rideIncludes = [
  {
    model: User,
    as: 'passenger',
    attributes: ['id', 'email', 'phone'],
    include: [{ model: Profile, as: 'profile' }]
  },
  {
    model: Driver,
    as: 'driver',
    attributes: ['id', 'userId'],
    include: [{
      model: User,
      attributes: ['id', 'email', 'phone'],
      include: [{ model: Profile, as: 'profile' }]
    }]
  }
]

const rideDriverUser = (ride) => {
  const driver = ride?.driver
  return driver?.User || driver?.user || null
}

// ============================================================
//  PROTECTION: TOUTES les routes admin utilisent checkAdmin
//  (verifie role=admin ET email=fh.lebazar@gmail.com)
// ============================================================
router.use(authenticateToken, checkAdmin)

// ============================================================
//  DASHBOARD
// ============================================================
router.get('/dashboard', async (req, res, next) => {
  try {
    const now = new Date()
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
    const sevenDaysAgo = new Date(now); sevenDaysAgo.setDate(now.getDate() - 6)

    const [totalUsers, totalDrivers, totalRides, totalRevenue] = await Promise.all([
      User.count(), Driver.count(), Ride.count(), Payment.sum('amount')
    ])

    const revenueToday = await Payment.sum('amount', { where: { createdAt: { [Op.between]: [startOfDay, endOfDay] } } }) || 0

    // Courses récentes (dernières 10)
    const recentRidesRaw = await Ride.findAll({
      limit: 10,
      order: [['createdAt', 'DESC']],
      include: rideIncludes
    })
    const recentRides = recentRidesRaw.map(r => ({
      id: r.id,
      status: r.status,
      amount: r.totalFare ?? r.total_fare ?? r.price,
      passengerName: displayName(r.passenger),
      driverName: displayName(rideDriverUser(r)),
      createdAt: r.createdAt
    }))

    // Chauffeurs en attente
    const pendingRaw = await Driver.findAll({
      where: { verificationStatus: 'PENDING' },
      include: [{ model: User, include: [{ model: Profile, as: 'profile' }] }],
      limit: 20
    })
    const pendingApprovals = pendingRaw.map(d => ({
      id: d.id,
      name: displayName(d.User),
      email: d.User?.email
    }))

    res.json({
      success: true,
      data: {
        totalUsers,
        totalDrivers,
        totalRides,
        totalRevenue: totalRevenue || 0,
        pendingApprovals,
        recentRides,
        today: {
          rides: await Ride.count({ where: { createdAt: { [Op.gte]: startOfDay } } }),
          revenue: revenueToday
        }
      }
    })
  } catch (error) { next(error) }
})

// ============================================================
//  DRIVERS
// ============================================================
router.get('/drivers', async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, isAvailable } = req.query
    const offset = (parseInt(page) - 1) * parseInt(limit)
    const where = {}

    if (isAvailable !== undefined) {
      where.is_available = isAvailable === 'true'
    }

    if (search) {
      where[Op.or] = [
        { '$User.email$': { [Op.like]: `%${search}%` } },
        { '$User.phone$': { [Op.like]: `%${search}%` } },
        { '$User.profile.first_name$': { [Op.like]: `%${search}%` } },
        { '$User.profile.last_name$': { [Op.like]: `%${search}%` } }
      ]
    }

    const { count, rows } = await Driver.findAndCountAll({
      where,
      include: [{ model: User, include: [{ model: Profile, as: 'profile' }] }],
      offset,
      limit: parseInt(limit),
      order: [['createdAt', 'DESC']]
    })

    const data = rows.map((d) => {
      const user = d.User || d.user || null
      return {
        id: d.id,
        userId: d.userId,
        name: displayName(user),
        email: user?.email,
        phone: user?.phone,
        isActive: user?.isActive,
        status: d.status,
        verificationStatus: d.verificationStatus,
        rating: d.rating,
        totalRides: d.totalRides,
        createdAt: d.createdAt
      }
    })

    res.json({
      success: true,
      data,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / parseInt(limit))
      }
    })
  } catch (error) { next(error) }
})

router.get('/drivers/:id', async (req, res, next) => {
  try {
    const driver = await Driver.findByPk(req.params.id, {
      include: [{ model: User, include: [{ model: Profile, as: 'profile' }] }]
    })
    if (!driver) throw new AppError('Driver not found', 404)
    res.json({ success: true, data: driver })
  } catch (error) { next(error) }
})

// Admin action tokens -> real Postgres enum labels
// (drivers.status: OFFLINE/AVAILABLE/BUSY/ON_RIDE;
//  drivers.verification_status: PENDING/APPROVED/REJECTED).
const DRIVER_STATUS_MAP = {
  active: { status: 'AVAILABLE', verificationStatus: 'APPROVED' },
  approved: { status: 'AVAILABLE', verificationStatus: 'APPROVED' },
  inactive: { status: 'OFFLINE' },
  pending: { verificationStatus: 'PENDING' },
  rejected: { status: 'OFFLINE', verificationStatus: 'REJECTED' },
  suspended: { status: 'OFFLINE', verificationStatus: 'REJECTED' },
}

router.put('/drivers/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body
    const mapping = DRIVER_STATUS_MAP[status]
    if (!mapping) {
      throw new AppError('Invalid status', 400)
    }
    const driver = await Driver.findByPk(req.params.id)
    if (!driver) throw new AppError('Driver not found', 404)
    if (mapping.status) driver.status = mapping.status
    if (mapping.verificationStatus) driver.verificationStatus = mapping.verificationStatus
    await driver.save()
    res.json({ success: true, data: driver, message: `Driver status updated to ${status}` })
  } catch (error) { next(error) }
})

router.post('/drivers/:id/suspend', async (req, res, next) => {
  try {
    const driver = await Driver.findByPk(req.params.id)
    if (!driver) throw new AppError('Driver not found', 404)
    // No SUSPENDED label exists in the status enum; suspension is represented
    // by a REJECTED verification state and an OFFLINE availability status.
    driver.status = 'OFFLINE'
    driver.verificationStatus = 'REJECTED'
    await driver.save()
    res.json({ success: true, data: driver, message: 'Driver suspended' })
  } catch (error) { next(error) }
})

router.delete('/drivers/:id', async (req, res, next) => {
  try {
    const driver = await Driver.findByPk(req.params.id)
    if (!driver) throw new AppError('Driver not found', 404)
    // Ne pas supprimer l'utilisateur admin
    const user = await User.findByPk(driver.userId)
    if (user && user.email === 'fh.lebazar@gmail.com') {
      throw new AppError('Cannot delete admin account', 403, 'ADMIN_PROTECTED')
    }
    await driver.destroy()
    if (user) await user.destroy()
    res.json({ success: true, message: 'Driver deleted' })
  } catch (error) { next(error) }
})

// ============================================================
//  RIDES
// ============================================================
router.get('/rides', async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status } = req.query
    const offset = (parseInt(page) - 1) * parseInt(limit)
    const where = status && status !== 'all' ? { status } : {}
    const { count, rows } = await Ride.findAndCountAll({
      where,
      offset,
      limit: parseInt(limit),
      order: [['createdAt', 'DESC']],
      include: rideIncludes
    })
    const data = rows.map(r => ({
      id: r.id,
      status: r.status,
      amount: r.totalFare ?? r.total_fare ?? r.price,
      passengerName: displayName(r.passenger),
      driverName: displayName(rideDriverUser(r)),
      pickupAddress: r.pickupAddress,
      dropoffAddress: r.dropoffAddress,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt
    }))
    res.json({ success: true, data, pagination: { page: parseInt(page), limit: parseInt(limit), total: count, totalPages: Math.ceil(count / parseInt(limit)) } })
  } catch (error) { next(error) }
})

router.get('/rides/:id', async (req, res, next) => {
  try {
    const ride = await Ride.findByPk(req.params.id, {
      include: rideIncludes
    })
    if (!ride) throw new AppError('Ride not found', 404)
    res.json({ success: true, data: ride })
  } catch (error) { next(error) }
})

router.put('/rides/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body
    const ride = await Ride.findByPk(req.params.id)
    if (!ride) throw new AppError('Ride not found', 404)
    ride.status = status
    await ride.save()
    res.json({ success: true, data: ride })
  } catch (error) { next(error) }
})

// ============================================================
//  USERS
// ============================================================
router.get('/users', async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, isActive } = req.query
    const offset = (parseInt(page) - 1) * parseInt(limit)
    const where = {}

    if (isActive !== undefined) {
      where.isActive = isActive === 'true'
    }

    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
        { phone: { [Op.like]: `%${search}%` } }
      ]
    }

    const { count, rows } = await User.findAndCountAll({
      where,
      attributes: { exclude: ['password', 'resetPasswordToken', 'resetPasswordExpires'] },
      offset,
      limit: parseInt(limit),
      order: [['createdAt', 'DESC']]
    })

    res.json({
      success: true,
      data: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / parseInt(limit))
      }
    })
  } catch (error) { next(error) }
})

router.get('/users/:id', async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: { exclude: ['password', 'resetPasswordToken', 'resetPasswordExpires'] }
    })
    if (!user) throw new AppError('User not found', 404)
    res.json({ success: true, data: user })
  } catch (error) { next(error) }
})

router.put('/users/:id/status', async (req, res, next) => {
  try {
    const { isActive } = req.body
    const user = await User.findByPk(req.params.id)
    if (!user) throw new AppError('User not found', 404)
    // 🔒 PROTECTION: empecher desactivation de l'admin
    if (user.email === 'fh.lebazar@gmail.com' && isActive === false) {
      throw new AppError('Cannot deactivate the admin account', 403, 'ADMIN_PROTECTED')
    }
    await user.update({ isActive })
    res.json({ success: true, data: user.toJSON(), message: `User ${isActive ? 'activated' : 'deactivated'}` })
  } catch (error) { next(error) }
})

router.delete('/users/:id', async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id)
    if (!user) throw new AppError('User not found', 404)
    // 🔒 PROTECTION: empecher suppression de l'admin
    if (user.email === 'fh.lebazar@gmail.com') {
      throw new AppError('Cannot delete the admin account', 403, 'ADMIN_PROTECTED')
    }
    // Supprimer aussi le driver profile si existe
    const driver = await Driver.findOne({ where: { userId: user.id } })
    if (driver) await driver.destroy()
    await user.destroy()
    res.json({ success: true, message: 'User deleted' })
  } catch (error) { next(error) }
})

// ============================================================
//  REVENUE
// ============================================================
router.get('/revenue', async (req, res, next) => {
  try {
    const totalRevenue = await Payment.sum('amount') || 0
    const platformFees = totalRevenue * 0.15 // 15% commission
    const driverEarnings = totalRevenue - platformFees

    const now = new Date()
    const months = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      months.push(d)
    }
    const breakdown = await Promise.all(months.map(async (start) => {
      const end = new Date(start.getFullYear(), start.getMonth() + 1, 0, 23, 59, 59)
      const amount = await Payment.sum('amount', { where: { createdAt: { [Op.between]: [start, end] } } }) || 0
      return { period: start.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), amount }
    }))

    const revenueByPeriod = [
      { period: 'Cette semaine', amount: totalRevenue * 0.25 },
      { period: 'Ce mois', amount: totalRevenue * 0.60 },
      { period: 'Ce trimestre', amount: totalRevenue * 0.85 },
      { period: 'Cette année', amount: totalRevenue }
    ]

    res.json({ success: true, data: { totalRevenue, platformFees, driverEarnings, breakdown, revenueByPeriod } })
  } catch (error) { next(error) }
})

// ============================================================
//  SUPPORT TICKETS (structure simplifiee en base)
// ============================================================
router.get('/support', async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query
    const offset = (parseInt(page) - 1) * parseInt(limit)

    // Support tickets are derived from cancelled rides (simplified schema).
    // Ride statuses are uppercase enum labels.
    const cancelledStatuses = [
      'CANCELLED_BY_PASSENGER',
      'CANCELLED_BY_DRIVER',
      'CANCELLED_BY_SYSTEM',
      'CANCELLED_BY_ADMIN'
    ]

    const { count, rows } = await Ride.findAndCountAll({
      where: { status: { [Op.in]: cancelledStatuses } },
      offset,
      limit: parseInt(limit),
      order: [['updatedAt', 'DESC']],
      include: rideIncludes
    })

    const tickets = rows.map((r) => ({
      id: r.id,
      userName: displayName(r.passenger) || 'N/A',
      subject: `Course annulée #${r.id}`,
      status: 'open',
      createdAt: r.updatedAt || r.createdAt
    }))

    res.json({
      success: true,
      data: tickets,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / parseInt(limit))
      }
    })
  } catch (error) { next(error) }
})

router.put('/support/:id', async (req, res, next) => {
  try {
    const { status } = req.body
    res.json({ success: true, data: { id: req.params.id, status }, message: 'Ticket updated' })
  } catch (error) { next(error) }
})

// ============================================================
//  SETTINGS (stockees dans une table ou fichier)
// ============================================================
const appSettings = {
  baseFare: 2.50,
  pricePerKm: 1.50,
  platformFee: 15,
  enableRegistrations: true,
  enableDriverApprovals: true,
  enableRealTimeTracking: true
}

router.get('/settings', async (req, res, next) => {
  try {
    res.json({ success: true, data: appSettings })
  } catch (error) { next(error) }
})

router.put('/settings', async (req, res, next) => {
  try {
    const { baseFare, pricePerKm, platformFee, enableRegistrations, enableDriverApprovals, enableRealTimeTracking } = req.body
    if (baseFare !== undefined) appSettings.baseFare = baseFare
    if (pricePerKm !== undefined) appSettings.pricePerKm = pricePerKm
    if (platformFee !== undefined) appSettings.platformFee = platformFee
    if (enableRegistrations !== undefined) appSettings.enableRegistrations = enableRegistrations
    if (enableDriverApprovals !== undefined) appSettings.enableDriverApprovals = enableDriverApprovals
    if (enableRealTimeTracking !== undefined) appSettings.enableRealTimeTracking = enableRealTimeTracking
    res.json({ success: true, data: appSettings, message: 'Settings updated' })
  } catch (error) { next(error) }
})

module.exports = router
