const express = require('express');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use('/auth', require('./authRoutes')); // login e cadastro são públicos

router.use(authenticate); // tudo abaixo exige token (REQUIRE_AUTH=false desliga)
router.use('/usuarios', require('./usuariosRoutes'));
router.use('/empresas', require('./empresasRoutes'));
router.use('/espacos', require('./espacosRoutes'));
router.use('/disponibilidade', require('./disponibilidadeRoutes'));
router.use('/reservas', require('./reservasRoutes'));
router.use('/checkins', require('./checkinsRoutes'));
router.use('/stats', require('./statsRoutes'));

module.exports = router;
