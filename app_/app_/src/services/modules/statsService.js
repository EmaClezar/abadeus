import { httpClient } from '../httpClient';

export const statsService = {
  async get() {
    const r = await httpClient.get('/stats');
    return { ...r, data: { approvedToday: r.data.aprovadas_hoje, pending: r.data.pendentes, activeSpaces: r.data.espacos_ativos } };
  },
};

export default statsService;
