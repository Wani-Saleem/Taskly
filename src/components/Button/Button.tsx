import "./Button.css";

type ButtonType = "primary" | "secondary" | "tertiary";

interface ButtonProp {
    title: string;
    type: ButtonType;
    onPress?: () => void;
    buttonType?: "button" | "submit" | "reset";
    disabled?: boolean;
}

const Button = ({
    title,
    type,
    onPress,
    buttonType = "button",
    disabled = false,
}: ButtonProp) => {
    return (
        <div>
            <button
                className={`custom-button ${type}`}
                onClick={onPress}
                type={buttonType}
                disabled={disabled}
            >
                {title}
            </button>
        </div>
    );
};

export default Button;