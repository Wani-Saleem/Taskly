import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../../../../components/Button/Button";
import Input from "../../../../components/Input/Input";
import { useToast } from "../../../../components/Toast/ToastProvider";
import { useFirebaseAuth } from "../context/firebaseAuthContext";
import { getFirebaseAuthErrorMessage } from "../services/authServices";
import type { LoginCredentials } from "../services/authServices";
import "./style.css";

const LogInScreen = () => {
  const { signIn } = useFirebaseAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState<LoginCredentials>({
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setValues((currentValues) => ({
      ...currentValues,
      [name]: value,
    }));
    setErrorMessage("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      await signIn(values);
      showToast({
        title: "Welcome back to Taskly",
        description: "Opening your workspace…",
        variant: "success",
      });
      navigate("/firebase", { replace: true });
    } catch (error) {
      const msg = getFirebaseAuthErrorMessage(error, "sign-in");
      setErrorMessage(msg);
      showToast({ title: "Sign-in failed", description: msg, variant: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section
        className="auth-layout"
        aria-labelledby="firebase-login-heading"
      >
        <div className="auth-content">
          <div className="auth-brand" aria-label="Taskly">
            <span className="auth-brand-mark" aria-hidden="true">
              T
            </span>
            <span>Taskly</span>
          </div>
          <p className="auth-eyebrow">WORKSPACE SIGN IN</p>
          <h1 className="auth-title" id="firebase-login-heading">
            Log in to continue
          </h1>
          <p className="auth-description">
            Enter your credentials to access your boards, sprints, and issues.
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <Input
              id="firebase-login-email"
              name="email"
              label="Email"
              placeHolder="you@example.com"
              type="email"
              autoComplete="email"
              value={values.email}
              onChange={handleChange}
              required
            />
            <div className="auth-password-wrap">
              <Input
                id="firebase-login-password"
                name="password"
                label="Password"
                placeHolder="Enter your password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={values.password}
                onChange={handleChange}
                required
              />
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {errorMessage && (
              <p className="auth-form-message auth-form-error" role="alert">
                {errorMessage}
              </p>
            )}
            <div className="auth-actions">
              <Button
                title={isSubmitting ? "Logging in..." : "Log in"}
                type="primary"
                buttonType="submit"
                disabled={isSubmitting}
              />
            </div>
            <div className="auth-forgot-row">
              <Link
                className="auth-text-button auth-text-link"
                to="/firebase/forgot-password"
              >
                Forgot password?
              </Link>
            </div>
          </form>

          <p className="auth-switch">
            New to Taskly?{" "}
            <Link to="/firebase/signup">Create an account</Link>
          </p>
        </div>
      </section>
    </main>
  );
};

export default LogInScreen;
