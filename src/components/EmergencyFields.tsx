import { EMERGENCY_INCIDENT_LABELS, type EmergencyDispatchErrors, type EmergencyDispatchValues } from '../utils/validation';

interface EmergencyFieldsProps {
  prefix: 'emg' | 'urgent';
  values: EmergencyDispatchValues;
  errors: EmergencyDispatchErrors;
  onChange: (field: keyof EmergencyDispatchValues, value: string) => void;
}

export function EmergencyFields({ prefix, values, errors, onChange }: EmergencyFieldsProps) {
  return (
    <div className="compact-fields emergency-fields">
      <div className="form-field field-wide">
        <label htmlFor={prefix + '-incident'}>Tipo de ocorrência</label>
        <select id={prefix + '-incident'} name="incidentType" value={values.incidentType}
          onChange={e => onChange('incidentType', e.target.value)}>
          {Object.entries(EMERGENCY_INCIDENT_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor={prefix + '-location'}>Local da ocorrência</label>
        <input id={prefix + '-location'} name="location" value={values.location} required
          placeholder="Rodovia, km ou bairro" onChange={e => onChange('location', e.target.value)}
          aria-invalid={Boolean(errors.location)} aria-describedby={errors.location ? prefix + '-location-error' : undefined} />
        {errors.location && <p id={prefix + '-location-error'} role="alert">{errors.location}</p>}
      </div>
      <div className="form-field">
        <label htmlFor={prefix + '-phone'}>Telefone com DDD</label>
        <input id={prefix + '-phone'} name="phone" type="tel" autoComplete="tel-national" value={values.phone} required
          placeholder="(21) 99999-9999" onChange={e => onChange('phone', e.target.value)}
          aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? prefix + '-phone-error' : undefined} />
        {errors.phone && <p id={prefix + '-phone-error'} role="alert">{errors.phone}</p>}
      </div>
      <div className="form-field field-wide">
        <label htmlFor={prefix + '-ref'}>Placa ou referência <span>(opcional)</span></label>
        <input id={prefix + '-ref'} name="plateOrRef" value={values.plateOrRef}
          placeholder="Placa, isca RF ou gerenciadora" onChange={e => onChange('plateOrRef', e.target.value)} />
      </div>
    </div>
  );
}
