import Field from './Field';
import { TYPES } from '@/lib/utils';

export const EMPTY_SPACE = { name: '', type: 'meet', capacity: 10, location: '', equipment: '', status: 'active' };

/* Equipamentos viram texto no formulário ("a, b, c") e array no "banco" */
export const spaceToForm = (s) => ({ name: s.name, type: s.type, capacity: s.capacity, location: s.location, equipment: s.equipment.join(', '), status: s.status });
export const spaceFromForm = (f) => ({
  name: f.name.trim(), type: f.type, capacity: Number(f.capacity), location: f.location.trim(), status: f.status,
  equipment: f.equipment.split(',').map((x) => x.trim()).filter(Boolean),
});
export function validateSpace(f) {
  const err = {};
  if (f.name.trim().length < 3) err.name = 'Informe o nome do espaço.';
  if (!(Number(f.capacity) >= 1)) err.capacity = 'Capacidade inválida.';
  return err;
}

/* Formulário compartilhado pelas telas create / read / update / delete */
export default function SpaceForm({ space, onChange, readOnly = false, errors = {} }) {
  return (
    <>
      <Field label="Nome" name="name" value={space.name} onChange={onChange} readOnly={readOnly} error={errors.name} />
      <div className="grid-2">
        <Field as="select" label="Tipo" name="type" value={space.type} onChange={onChange} disabled={readOnly}>
          {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Field>
        <Field label="Capacidade" name="capacity" type="number" min="1" value={space.capacity} onChange={onChange} readOnly={readOnly} error={errors.capacity} />
      </div>
      <Field label="Localização" name="location" placeholder="Bloco A · 2º andar" value={space.location} onChange={onChange} readOnly={readOnly} />
      <Field label="Equipamentos (separados por vírgula)" name="equipment" value={space.equipment} onChange={onChange} readOnly={readOnly} />
      <Field as="select" label="Status" name="status" value={space.status} onChange={onChange} disabled={readOnly}>
        <option value="active">Ativo</option><option value="inactive">Inativo</option>
      </Field>
    </>
  );
}
