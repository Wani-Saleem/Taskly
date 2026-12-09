import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import Button from "../../../../components/Button/Button";
import Input from "../../../../components/Input/Input";
import { useFirebaseAuth } from "../context/firebaseAuthContext";
import { getFirebaseAuthErrorMessage } from "../services/authServices";
import type { SignupCredentials } from "../services/authServices";
import "./style.css";

const SignUpScreen = () => {
  const { signUp } = useFirebaseAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState<SignupCredentials>({
    name: "",
    username: "",
    email: "",
    password: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setValues((currentValues) => ({
      ...currentValues,
      [name]: value,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      await signUp(values);
      navigate("/firebase", { replace: true });
    } catch (error) {
      setErrorMessage(getFirebaseAuthErrorMessage(error, "sign-up"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section
        className="auth-layout auth-layout-signup"
        aria-labelledby="firebase-signup-heading"
      >
        <div className="auth-content">
          <div className="auth-brand" aria-label="Taskly">
            Taskly
          </div>
          <h1 className="auth-title" id="firebase-signup-heading">
            Create your account
          </h1>
          <p className="auth-description">
            Sign up to continue to your workspace. New accounts start with the user role.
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
            <Input
              id="firebase-signup-password"
              name="password"
              label="Password"
              placeHolder="Create a password"
              type="password"
              autoComplete="new-password"
              minLength={6}
              value={values.password}
              onChange={handleChange}
              required
            />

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
    </main>
  );
};

export default SignUpScreen;
