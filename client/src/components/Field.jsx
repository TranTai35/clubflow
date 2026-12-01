// Form fields: a visible <label>, the error next to the field after the first
// try, tied to it with aria-describedby so a screen reader reads it when Tab
// reaches the field. `name` is the contract's field path (for 400 details).

function describedBy(id, hint, error) {
  return [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
}

export function FieldError({ id, error }) {
  if (!error) return null;
  return (
    <p className="field-error" id={`${id}-error`}>
      {error}
    </p>
  );
}

/** <input> (or as="textarea" / as="select") with its label, hint and error. */
export function Field({
  id,
  name,
  label,
  hint,
  error,
  as: Tag = 'input',
  className = '',
  children,
  ...rest
}) {
  return (
    <div className={`field ${error ? 'has-error' : ''} ${className}`.trim()}>
      <label htmlFor={id}>{label}</label>
      {hint ? (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      <Tag
        id={id}
        name={name}
        data-field={name}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy(id, hint, error)}
        {...rest}
      >
        {children}
      </Tag>
      <FieldError id={id} error={error} />
    </div>
  );
}

/** A group of checkboxes or radios in a <fieldset> with its legend and error. */
export function ChoiceGroup({
  id,
  name,
  legend,
  hint,
  error,
  type = 'checkbox',
  options,
  value,
  onChange,
  disabled,
  inline = false,
}) {
  const selected = type === 'checkbox' ? value : [value];
  const toggle = (v, checked) => {
    if (type === 'radio') onChange(v);
    else onChange(checked ? [...value, v] : value.filter((x) => x !== v));
  };
  return (
    <fieldset
      className={`choices ${inline ? 'inline' : ''} ${error ? 'has-error' : ''}`.trim()}
      disabled={disabled}
    >
      <legend>{legend}</legend>
      {hint ? (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      {options.map((o, i) => (
        <label className="choice" key={o.value} htmlFor={`${id}-${i}`}>
          <input
            id={`${id}-${i}`}
            type={type}
            name={name}
            value={o.value}
            data-field={i === 0 ? name : undefined}
            checked={selected.includes(o.value)}
            onChange={(e) => toggle(o.value, e.target.checked)}
            aria-describedby={describedBy(id, hint, error)}
          />
          <span>{o.label}</span>
        </label>
      ))}
      <FieldError id={id} error={error} />
    </fieldset>
  );
}

/** A form-level message (the API refused the whole request). */
export function FormMessage({ kind = 'error', children }) {
  if (!children) return null;
  return (
    <div className={`form-message ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}
