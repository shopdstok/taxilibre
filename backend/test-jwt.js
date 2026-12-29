const jwtService = require('./src/services/jwtService')

// Set the environment variables (should already be set, but just in case)
process.env.JWT_SECRET = 'test-jwt-secret-key'
process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret-key'

// We need to initialize the database connection for the User model to work
const { sequelize } = require('./src/config/database')

// Initialize the database (we don't need to sync for this test, but we need the model to be defined)
sequelize.authenticate().then(async () => {
  console.log('Database connected')

  // Create a mock user object (we don't need to save it)
  const user = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    email: 'test@example.com',
    role: 'passenger'
  }

  // Generate token pair (values intentionally not printed)
  const tokens = await jwtService.generateTokenPair(user)
  console.log('Generated token pair (values redacted)')

  // Verify the access token
  try {
    const decoded = await jwtService.verifyAccessToken(tokens.accessToken)
    console.log('Decoded payload user:', decoded.userId || decoded.sub, 'role:', decoded.role)
    console.log('Credential is valid')
  } catch (error) {
    console.error('Error verifying token:', error.message)
  }
}).catch(err => {
  console.error('Database connection error:', err)
})
