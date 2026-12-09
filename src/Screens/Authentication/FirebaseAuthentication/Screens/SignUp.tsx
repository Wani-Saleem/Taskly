import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../../../../components/Button/Button";
import Input from "../../../../components/Input/Input";
import { useToast } from "../../../../components/Toast/ToastProvider";
import { useFirebaseAuth } from "../context/firebaseAuthContext";
import { getFirebaseAuthErrorMessage } from "../services/authServices";
import type { SignupCredentials } from "../services/authServices";
import "./style.css";

const getPasswordStrength = (password: string) => {
  if (!password) {
    return { label: "", pct: 0, color: "#dfe1e6" };
  }
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { label: "Weak", pct: 25, color: "#e2483d" };
  if (score === 2) return { label: "Fair", pct: 50, color: "#cf9f02" };
  if (score === 3) return { label: "Good", pct: 75, color: "#0c66e4" };
  return { label: "Strong", pct: 100, color: "#22a06b" };
};

const SignUpScreen = () => {
  const { signUp } = useFirebaseAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState<SignupCredentials>({
    name: "",
    username: "",
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const strength = getPasswordStrength(values.password);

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
      await signUp(values);
      showToast({
        title: "Account created!",
        description: "Welcome to your Taskly workspace.",
        variant: "success",
      });
      navigate("/firebase", { replace: true });
    } catch (error) {
      const msg = getFirebaseAuthErrorMessage(error, "sign-up");
      setErrorMessage(msg);
      showToast({ title: "Sign-up failed", description: msg, variant: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-shell">
        <aside className="auth-showcase" aria-hidden="true">
          <div className="auth-showcase-brand">
            <span className="auth-brand-mark">T</span>
            <span>Taskly</span>
          </div>
          <h2>Join your team in seconds.</h2>
          <p>
            Create your account to collaborate on Kanban boards, track subtasks,
            log story points, and stay notified in real time.
          </p>
          <div className="auth-role-pills">
            <span className="auth-role-pill is-admin">⚡ Epics & Sprints</span>
            <span className="auth-role-pill is-manager">🏷️ Labels & Points</span>
            <span className="auth-role-pill is-user">🔔 Live Toasts</span>
          </div>
          <div className="auth-mini-board">
            <div className="auth-mini-col">
              <span className="auth-mini-col-title">Backlog</span>
              <div className="auth-mini-card">
                <strong>Onboard team</strong>
                <div className="auth-mini-card-meta">
                  <span>TM-201</span>
                  <span>2 pts</span>
                </div>
              </div>
            </div>
            <div className="auth-mini-col is-progress">
              <span className="auth-mini-col-title">In review</span>
              <div className="auth-mini-card is-story">
                <strong>API integration</strong>
                <div className="auth-mini-card-meta">
                  <span>TM-202</span>
                  <span>5 pts</span>
                </div>
              </div>
            </div>
            <div className="auth-mini-col is-done">
              <span className="auth-mini-col-title">Done</span>
              <div className="auth-mini-card is-story">
                <strong>Workspace setup</strong>
                <div className="auth-mini-card-meta">
                  <span>TM-203</span>
                  <span>✓ Done</span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <section
          className="auth-layout auth-layout-signup"
          aria-labelledby="firebase-signup-heading"
        >
          <div className="auth-content">
            <div className="auth-brand" aria-label="Taskly">
              <span className="auth-brand-mark" aria-hidden="true">
                T
              </span>
              <span>Taskly</span>
            </div>
            <p className="auth-eyebrow">NEW ACCOUNT</p>
            <h1 className="auth-title" id="firebase-signup-heading">
              Create your account
            </h1>
            <p className="auth-description">
              Sign up to continue to your workspace. New accounts start with the
              user role.
            </p>

            <form className="auth-form" onSubmit={handleSubmit}>
              <Input
                id="firebase-signup-name"
                name="name"
                label="Full name"
                placeHolder="Enter your full name"
                autoComplete="name"
                value={values.name}
                onChange={handleChange}
                required
              />
              <Input
                id="firebase-signup-username"
                name="username"
                label="Username"
                placeHolder="Choose a username"
                autoComplete="username"
                value={values.username}
                onChange={handleChange}
                required
              />
              <Input
                id="firebase-signup-email"
                name="email"
                label="Email address"
                placeHolder="you@example.com"
                type="email"
                autoComplete="email"
                value={values.email}
                onChange={handleChange}
                required
              />
              <p className="auth-field-hint">
                Use this email address whenever you sign in.
              </p>
              <div className="auth-password-wrap">
                <Input
                  id="firebase-signup-password"
                  name="password"
                  label="Password"
                  placeHolder="Create a password (min. 6 characters)"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={6}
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
              {values.password && (
                <div className="auth-strength" aria-live="polite">
                  <div className="auth-strength-track">
                    <span
                      className="auth-strength-fill"
                      style={{
                        width: `${strength.pct}%`,
                        background: strength.color,
                      }}
                    />
                  </div>
                  <span
                    className="auth-strength-label"
                    style={{ color: strength.color }}
                  >
                    Password strength: {strength.label}
                  </span>
                </div>
              )}

              {errorMessage && (
                <p className="auth-form-message auth-form-error" role="alert">
                  {errorMessage}
                </p>
              )}

              <div className="auth-actions">
                <Button
                  title={isSubmitting ? "Creating account..." : "Create account"}
                  type="primary"
                  buttonType="submit"
                  disabled={isSubmitting}
                />
              </div>
            </form>

            <p className="auth-switch">
              Already have an account? <Link to="/firebase/login">Log in</Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
};

export default SignUpScreen;
