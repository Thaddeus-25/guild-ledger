// Wires a form's inputs to their error messages. Each input gets
// aria-invalid and aria-describedby, so screen readers read the message
// out; the message itself is drawn under the field.

export function fieldErrors<Field extends string>(
  formId: string,
  errors: Partial<Record<Field, string>>,
) {
  return {
    // Spread onto the input: {...errs.props("amount")}
    props(field: Field) {
      return errors[field]
        ? { "aria-invalid": true, "aria-describedby": `${formId}-${field}-error` }
        : {};
    },
    // The id an input that can't take the props (a picker) should point at.
    id(field: Field) {
      return errors[field] ? `${formId}-${field}-error` : undefined;
    },
    // Drawn under the field: {errs.message("amount")}
    message(field: Field) {
      return (
        errors[field] && (
          <p id={`${formId}-${field}-error`} className="field-error">
            {errors[field]}
          </p>
        )
      );
    },
  };
}
