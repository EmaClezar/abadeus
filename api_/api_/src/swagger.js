const swaggerJsdoc = require('swagger-jsdoc');
const path = require('path');

module.exports = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'SGEC - Sistema de Gestão de Espaços Compartilhados',
      version: '2.0.0',
      description:
        'API REST (Node + Express + PostgreSQL). Faça login em POST /auth/login, copie o token e clique em "Authorize".',
    },
    servers: [{ url: '/api' }],
    security: [{ bearerAuth: [] }],
    components: {
      securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      parameters: {
        Id: { in: 'path', name: 'id', required: true, schema: { type: 'integer' }, description: 'ID do registro' },
      },
      responses: {
        NotFound: { description: 'Registro não encontrado' },
        Forbidden: { description: 'Sem permissão para esta ação' },
      },
    },
  },
  apis: [path.join(__dirname, 'routes', '*.js')],
});
