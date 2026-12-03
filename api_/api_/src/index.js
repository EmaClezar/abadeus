require('dotenv').config();
const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./swagger');
const { testConnection } = require('./db/db');
const routes = require('./routes');
const { errorHandler } = require('./utils/helpers');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => res.redirect('/api-docs'));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use('/api', routes);
app.use('/api', (req, res) => res.status(404).json({ error: `Rota ${req.method} ${req.originalUrl} não encontrada` }));
app.use(errorHandler);

const PORT = process.env.PORT || 3001;

testConnection()
  .then((db) => {
    console.log(`PostgreSQL conectado (banco "${db}")`);
    app.listen(PORT, () => {
      console.log(`API rodando em http://localhost:${PORT}`);
      console.log(`Swagger em   http://localhost:${PORT}/api-docs`);
    });
  })
  .catch((err) => {
    console.error('Não foi possível conectar ao PostgreSQL:', err.message);
    console.error('Confira o DATABASE_URL no .env e rode "npm run db:init" na primeira vez.');
    process.exit(1);
  });
