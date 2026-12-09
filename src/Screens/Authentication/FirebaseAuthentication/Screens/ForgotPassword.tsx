import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link } from "react-router-dom";
import Button from "../../../../components/Button/Button";
import Input from "../../../../components/Input/Input";
import { useToast } from "../../../../components/Toast/ToastProvider";
import { useFirebaseAuth } from "../context/firebaseAuthContext";
import { getFirebaseAuthErrorMessage } from "../services/authServices";
import "./style.css";

const ForgotPasswordScreen = () => {
  const { resetPassword } = useFirebaseAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setEmail(event.target.value);
    setErrorMessage("");
    setStatusMessage("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setStatusMessage("");
    setIsSubmitting(true);

    try {
      await resetPassword(email.trim());
      const msg =
        "If an account exists for this email, you'll receive a password reset link shortly.";
      setStatusMessage(msg);
      showToast({
        title: "Reset link sent",
        description: msg,
        variant: "success",
      });
    } catch (error) {
      const msg = getFirebaseAuthErrorMessage(error, "password-reset");
      setErrorMessage(msg);
      showToast({ title: "Reset failed", description: msg, variant: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section
        className="auth-layout"
        style={{ maxWidth: "430px" }}
        aria-labelledby="firebase-forgot-password-heading"
      >
        <div className="auth-content">
          <div className="auth-brand" aria-label="Taskly">
            <span className="auth-brand-mark" aria-hidden="true">
              T
            </span>
            <span>Taskly</span>
          </div>
          <p className="auth-eyebrow">ACCOUNT RECOVERY</p>
          <h1 className="auth-title" id="firebase-forgot-password-heading">
            Reset your password
          </h1>
          <p className="auth-description">
            Enter the email address associated with your account and we’ll send
            you a password reset link.
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <Input
              id="firebase-reset-email"
              name="email"
              label="Email"
              placeHolder="you@example.com"
              type="email"
              autoComplete="email"
              value={email}
              onChange={handleChange}
              required
            />
            {errorMessage && (
              <p className="auth-form-message auth-form-error" role="alert">
                {errorMessage}
              </p>
            )}
            {statusMessage && (
              <p className="auth-form-message auth-form-success" role="status">
                {statusMessage}
              </p>
            )}
            <div className="auth-actions">
              <Button
                title={isSubmitting ? "Sending reset link..." : "Send reset link"}
                type="primary"
                buttonType="submit"
                disabled={isSubmitting}
              />
            </div>
          </form>

          <p className="auth-switch">
            Remember your password?{" "}
            <Link to="/firebase/login">Back to log in</Link>
          </p>
        </div>
      </section>
    </main>
  );
};

export default ForgotPasswordScreen;
