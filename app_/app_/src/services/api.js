/**
 * SGEC - Fachada de serviços.
 * As telas chamam api.get/post/put/delete('/recurso/id') como no Axios; aqui cada recurso é
 * encaminhado ao serviço que conversa com a API (Node + PostgreSQL) e traduz os dados:
 *   banco/API (português: nome, capacidade, inicio...)  <->  telas (name, capacity, date/start...)
 */
import { httpClient, ApiError } from './httpClient';
import { spacesService } from './modules/spacesService';
import { bookingsService } from './modules/bookingsService';
import { disponibilidadesService } from './modules/disponibilidadesService';
import { empresasService } from './modules/empresasService';
import { usuariosService } from './modules/usuariosService';
import { checkinsService } from './modules/checkinsService';
import { statsService } from './modules/statsService';

export { httpClient, ApiError, spacesService, bookingsService, disponibilidadesService, empresasService, usuariosService, checkinsService, statsService };

const CRUD = {
  spaces: spacesService,
  bookings: bookingsService,
  disponibilidades: disponibilidadesService,
  empresas: empresasService,
  users: usuariosService,
  usuarios: usuariosService,
};

function dispatch(method, url, body) {
  const [resource, id] = url.split('?')[0].replace(/^\//, '').split('/');

  const service = CRUD[resource];
  if (service) {
    if (method === 'get') return id ? service.getById(id) : service.getAll();
    if (method === 'post') return service.create(body);
    if (method === 'put') return service.update(id, body);
    if (method === 'delete') return service.remove(id);
  }

  if (resource === 'checkins') {
    if (method === 'get') return id ? checkinsService.getByCode(id) : checkinsService.getAll();
    if (method === 'put') return checkinsService.update(id, body);
  }
  if (resource === 'stats' && method === 'get') return statsService.get();
  if (resource === 'auth' && method === 'post') {
    if (id === 'login') return usuariosService.login(body.email, body.password);
    if (id === 'register') return usuariosService.register(body);
  }

  return Promise.reject(new ApiError({ message: `Rota ${method.toUpperCase()} ${url} não suportada.`, status: 404 }));
}

export const api = {
  get: (url) => dispatch('get', url),
  post: (url, body) => dispatch('post', url, body),
  put: (url, body) => dispatch('put', url, body),
  delete: (url) => dispatch('delete', url),
};

export default api;
