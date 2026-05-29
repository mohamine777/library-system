const express = require('express');
const router = express.Router();
const usersController = require('../controllers/usersController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

router.use(authenticateToken, requireAdmin);

router.get('/', usersController.getUsers);
router.post('/create-account', usersController.createAccount);
router.delete('/:id', usersController.deleteUser);

module.exports = router;
