const express = require('express');
const { authenticatePlatform } = require('../middleware/auth');
const platform = require('../controllers/platformController');

// Separate API surface for platform administration. It is mounted before restaurant authentication.
const router = express.Router();

router.post('/auth/login', platform.loginLimiter, platform.login);

router.use(authenticatePlatform);
router.get('/overview', platform.overview);
router.get('/restaurants', platform.listRestaurants);
router.post('/restaurants', platform.createRestaurant);
router.patch('/restaurants/:id', platform.updateRestaurantStatus);

module.exports = router;
