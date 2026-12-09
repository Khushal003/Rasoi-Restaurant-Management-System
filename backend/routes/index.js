import { Router } from 'express';
import { asyncHandler as ah } from '../utils/asyncHandler.js';
import { requireAuth, requireAuthLoose, requireRole, requireMaster } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import * as auth from '../controllers/authController.js';
import * as master from '../controllers/masterController.js';
import * as rest from '../controllers/restaurantController.js';
import * as floor from '../controllers/floorController.js';
import * as billing from '../controllers/billingController.js';
import * as orders from '../controllers/orderController.js';
import * as menu from '../controllers/menuController.js';
import * as dash from '../controllers/dashboardController.js';
import * as assets from '../controllers/assetController.js';

const r = Router();
const OWNER = requireRole('owner');
const WAITER = requireRole('waiter');
const KITCHEN_WAITER = requireRole('kitchen', 'waiter');
const OWNER_WAITER = requireRole('owner', 'waiter');
const ANY_STAFF = requireRole('owner', 'waiter', 'kitchen');

const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30, message: 'Too many login attempts. Try again in a few minutes.' });
const masterLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many login attempts. Try again in a few minutes.' });

// ---- Public -------------------------------------------------------------
r.get('/assets/:id', ah(assets.getAsset));
r.post('/auth/login', loginLimiter, ah(auth.login));

// ---- Master Admin (separate token, separate signing key) -----------------
r.post('/master/login', masterLimiter, ah(master.login));
r.get('/master/me', requireMaster, ah(master.me));
r.post('/master/change-password', requireMaster, ah(master.changePassword));
r.get('/master/overview', requireMaster, ah(master.overview));
r.get('/master/restaurants', requireMaster, ah(master.listRestaurants));
r.post('/master/restaurants', requireMaster, ah(master.createRestaurant));
r.get('/master/restaurants/:id', requireMaster, ah(master.getRestaurant));
r.patch('/master/restaurants/:id', requireMaster, ah(master.updateRestaurant));
r.get('/master/users', requireMaster, ah(master.listUsers));
r.get('/master/reports', requireMaster, ah(master.reports));
r.get('/master/notifications', requireMaster, ah(master.notifications));

// ---- Staff session -------------------------------------------------------
r.get('/auth/me', requireAuthLoose, ah(auth.me));
r.post('/auth/change-password', requireAuthLoose, ah(auth.changePassword));
r.patch('/auth/profile', requireAuth, ah(auth.updateProfile));

// ---- Restaurant + team ---------------------------------------------------
r.get('/restaurant', requireAuth, ah(rest.getRestaurant));
r.patch('/restaurant', requireAuth, OWNER, ah(rest.updateRestaurant));
r.get('/staff', requireAuth, OWNER, ah(rest.listStaff));
r.post('/staff', requireAuth, OWNER, ah(rest.createStaff));
r.get('/staff/:id', requireAuth, OWNER, ah(rest.getStaff));
r.patch('/staff/:id', requireAuth, OWNER, ah(rest.updateStaff));
r.post('/staff/:id/reset-login', requireAuth, OWNER, ah(rest.resetStaffLogin));
r.delete('/staff/:id', requireAuth, OWNER, ah(rest.deleteStaff));

// ---- Images --------------------------------------------------------------
r.post('/assets', requireAuth, OWNER, ah(assets.createAsset));

// ---- Floors and tables ---------------------------------------------------
r.get('/floors', requireAuth, OWNER_WAITER, ah(floor.listFloors));
r.post('/floors', requireAuth, OWNER, ah(floor.createFloor));
r.patch('/floors/:id', requireAuth, OWNER, ah(floor.updateFloor));
r.delete('/floors/:id', requireAuth, OWNER, ah(floor.deleteFloor));
r.post('/floors/:id/sections', requireAuth, OWNER, ah(floor.createSection));
r.patch('/floors/:id/sections/:sectionId', requireAuth, OWNER, ah(floor.updateSection));
r.delete('/floors/:id/sections/:sectionId', requireAuth, OWNER, ah(floor.deleteSection));

r.get('/tables', requireAuth, OWNER_WAITER, ah(floor.listTables));
r.post('/tables', requireAuth, OWNER, ah(floor.createTable));
r.get('/tables/:id', requireAuth, OWNER_WAITER, ah(floor.getTableDetail));
r.patch('/tables/:id', requireAuth, OWNER, ah(floor.updateTable));
r.delete('/tables/:id', requireAuth, OWNER, ah(floor.deleteTable));
r.post('/tables/:id/away', requireAuth, OWNER_WAITER, ah(floor.setAway));
r.post('/tables/:id/seat', requireAuth, OWNER_WAITER, ah(billing.seatTable));
r.post('/tables/:id/cleaned', requireAuth, OWNER_WAITER, ah(billing.markCleaned));

// ---- Sessions, orders, billing -------------------------------------------
r.post('/sessions/:id/transfer', requireAuth, OWNER_WAITER, ah(billing.transferSession));
r.post('/sessions/:id/orders', requireAuth, WAITER, ah(orders.createOrder));
r.post('/sessions/:id/bill', requireAuth, OWNER_WAITER, ah(billing.generateBill));
r.get('/bills', requireAuth, OWNER_WAITER, ah(billing.listBills));
r.post('/bills/:id/pay', requireAuth, OWNER_WAITER, ah(billing.payBill));
r.post('/bills/:id/confirm-upi', requireAuth, OWNER_WAITER, ah(billing.confirmUpi));

// Orders are read-only for the owner. Only kitchen and waiter can change them.
r.get('/orders', requireAuth, ANY_STAFF, ah(orders.listOrders));
r.patch('/orders/:id/status', requireAuth, KITCHEN_WAITER, ah(orders.updateOrderStatus));
r.patch('/orders/:id/items/:itemId/status', requireAuth, KITCHEN_WAITER, ah(orders.updateItemStatus));
r.patch('/orders/:id/items/:itemId', requireAuth, WAITER, ah(orders.editItem));
r.post('/orders/:id/items/:itemId/cancel', requireAuth, KITCHEN_WAITER, ah(orders.cancelItem));

// ---- Menu ----------------------------------------------------------------
r.get('/menu', requireAuth, ANY_STAFF, ah(menu.getMenu));
r.post('/menu/categories', requireAuth, OWNER, ah(menu.createCategory));
r.post('/menu/items', requireAuth, OWNER, ah(menu.createItem));
r.patch('/menu/items/:id', requireAuth, OWNER, ah(menu.updateItem));

// ---- Analytics, activity, notifications ----------------------------------
r.get('/dashboard', requireAuth, OWNER, ah(dash.getDashboard));
r.get('/activity', requireAuth, OWNER, ah(dash.listActivity));
// Notification bell (owner and waiter): successful payments only.
r.get('/notifications', requireAuth, OWNER_WAITER, ah(dash.listActivity));

export default r;
