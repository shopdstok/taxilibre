const { User } = require('../models')
const { AppError } = require('../middleware/errorMiddleware')

/**
 * Middleware pour vérifier si l'utilisateur est un administrateur.
 *
 * Par défaut, tout compte dont le rôle est "admin" est autorisé, ce qui
 * permet au compte admin de démonstration (admin@taxilibre.com, créé par le
 * seed) d'utiliser la console.
 *
 * Une liste optionnelle d'emails autorisés peut être définie via la variable
 * d'environnement ADMIN_EMAILS (séparée par des virgules) pour restreindre
 * davantage l'accès sur une instance hébergée.
 */
const checkAdmin = async (req, res, next) => {
  try {
    // L'utilisateur est déjà authentifié par authenticateToken ; req.userId est défini.
    const user = await User.findByPk(req.userId)

    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND')
    }

    if (user.role !== 'admin') {
      throw new AppError('Admin access denied', 403, 'ADMIN_ACCESS_DENIED')
    }

    const allowlist = (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)

    if (allowlist.length > 0 && !allowlist.includes(String(user.email).toLowerCase())) {
      throw new AppError('Admin access denied', 403, 'ADMIN_ACCESS_DENIED')
    }

    next()
  } catch (error) {
    next(error)
  }
}

module.exports = { checkAdmin }
