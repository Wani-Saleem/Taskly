
import "./style.css";

interface InputProps {
    // Basic props
    label: string;
    placeHolder?: string;
    type?: "text" | "email" | "password" | "number" | "tel" | "search" | "url";

    // Value props
    value?: string | number;
    defaultValue?: string | number;
    name?: string;
    id?: string;

    // Event props
    onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
    onFocus?: (e: React.FocusEvent<HTMLInputElement>) => void;

    // Validation props
    required?: boolean;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    min?: number;
    max?: number;
    step?: number;

    // Behavior props
    disabled?: boolean;
    readOnly?: boolean;
    autoFocus?: boolean;
    autoComplete?: string;

    // Accessibility props
    ariaLabel?: string;
    ariaDescribedBy?: string;

    // Styling props
    className?: string;
    paddingTop?: number;
    paddingBottom?: number;
    marginTop?: number;
    marginBottom?: number;
}

const Input = ({
    label,
    placeHolder,
    type = "text",
    value,
    defaultValue,
    name,
    id,
    onChange,
    onBlur,
    onFocus,
    required,
    minLength,
    maxLength,
    pattern,
    min,
    max,
    step,
    disabled,
    readOnly,
    autoFocus,
    autoComplete,
    ariaLabel,
    ariaDescribedBy,
    className = "",
    paddingTop = 12,
    paddingBottom = 12,
    marginTop = 10,
    marginBottom = 10,
}: InputProps) => {
    return (
        <div
            className="input-container"
            style={{ marginTop, marginBottom }}
        >
            <label className="input-label" htmlFor={id}>
                {label}
            </label>

            <input
                id={id}
                name={name}
                type={type}
                placeholder={placeHolder}
                value={value}
                defaultValue={defaultValue}
                onChange={onChange}
                onBlur={onBlur}
                onFocus={onFocus}
                required={required}
                minLength={minLength}
                maxLength={maxLength}
                pattern={pattern}
                min={min}
                max={max}
                step={step}
                disabled={disabled}
                readOnly={readOnly}
                autoFocus={autoFocus}
                autoComplete={autoComplete}
                aria-label={ariaLabel}
                aria-describedby={ariaDescribedBy}
                className={`custom-input ${className}`}
                style={{ paddingTop, paddingBottom }}
            />
        </div>
    );
};

export default Input;
