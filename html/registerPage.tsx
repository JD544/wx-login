import React, { useEffect, useLayoutEffect, useState } from 'react';
import './loginPage.css';
import useStorage from '../../../../func/hooks/useStorage';
import { useAuth } from '../hooks/getAuth';
import { createUserWithEmailAndPassword, onAuthStateChanged, updateProfile } from 'firebase/auth';
import { useBuilder } from '../../../../func/hooks/useBuilder';
import constructUser from '../functions/constructUser';

interface PasswordRequirements {
    length: number;
    uppercase: boolean;
    lowercase: boolean;
    number: boolean;
    special: boolean;
}

const PasswordRequirements: PasswordRequirements = {
    length: 8,
    uppercase: true,
    lowercase: true,
    number: true,
    special: true,
}

const RegisterForm = () => {
  const { getState } = useStorage();
  const { constructPageURL } = useBuilder();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const auth = useAuth();
  const [ displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [testAuth, setTestAuth] = useState(false);
  const [ validApp, setValidApp] = useState(false);
  const [ errorMessage, setErrorMessage] = useState('');
  const [ providers, setProviders] = useState<{
    email: boolean;
    google: boolean;
    apple: boolean;
  }>({
    email: true,
    google: false,
    apple: false,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage('');

    if (!email || !password ||
        !displayName) {      
      setIsLoading(false);
      return;
    }

    if (!email.includes('@') && password.length <= PasswordRequirements.length) {
        setErrorMessage('Please enter a valid email address and password');
        setIsLoading(false);
        return;
    }
    
    const confirmPassword = document.getElementById('confirmPassword') as HTMLInputElement;
    if (!validateConfirmPassword(confirmPassword as unknown as React.ChangeEvent<HTMLInputElement>)) return;
    
    // Check if we are in test mode
    if (testAuth) return setErrorMessage('Registration is not available in test mode') 

    if (!auth) return setErrorMessage('Authentication not initialized');

    try {
      const registeredUser = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(registeredUser.user, { displayName: displayName });
    } catch (error) {
      setErrorMessage('Registration error');
      console.error('Registration error:', error);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const auth_config = getState('Authentication')?.authConfig;

    if (!auth_config) return;

  setProviders({
      email: auth_config.emailAuth,
      google: auth_config.googleAuth,
      apple: auth_config.appleAuth,
    });

    setTestAuth(auth_config.testMode);

    if (auth_config.customDomain === window.location.hostname) {
      setValidApp(true);
    }
    
  }, [getState]);

  /**
   * Validates a password based on the password requirements. If the password is invalid, sets the error message and sets isError to true. Otherwise, sets isError to false.
   * @param {React.ChangeEvent<HTMLInputElement>} e - The input event of the password input.
   */
  const validatePassword = (e: React.ChangeEvent<HTMLInputElement>) => {
    const password = e.target.value;
    const passwordRegex = new RegExp(
      `^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[!@#$%^&*()_+\\-=\\[\\]{};':\\|,.<>/?]).{${PasswordRequirements.length},}$`
    );
    
    if (!passwordRegex.test(password)) {
       setErrorMessage('Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.');
       return false;    
  };

   setErrorMessage('');
   return true;
}

/**
 * Checks if the confirm password matches the password input.
 * If the passwords do not match, sets isError to true and sets the error message to 'Passwords do not match'.
 * If the passwords match, calls validatePassword to check if the password meets the password requirements.
 * @param {React.ChangeEvent<HTMLInputElement>} e - The input event of the confirm password input.
 */
  const validateConfirmPassword = (e: React.ChangeEvent<HTMLInputElement>) => {
    const confirmPassword = e.target.value;
    if (password !== confirmPassword) {
        return setErrorMessage('Passwords do not match');
    } 

    return validatePassword(e);
  };

    useLayoutEffect(() => {
    if (!auth) return;

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        localStorage.setItem('wx-auth-user', JSON.stringify(constructUser(user)));

        window.location.href = constructPageURL('account');
      }
    });

    return () => unsubscribe();
  }, [auth]);

  return (
    <div className="wx-auth-login-container">
      <div className="wx-auth-login-card">
        <div className="wx-auth-login-header">
        {testAuth && <div className="wx-auth-alert wx-auth-alert-warning">
                Test mode is active. Authentication will use test credentials only.
                </div>
            }
          {!validApp && <div className="wx-auth-alert wx-auth-alert-warning">
                App is not configured for authentication. Please configure the app in the admin panel.
                </div>
          }
          <h1 className="wx-auth-login-title">Sign Up</h1>
          <p className="wx-auth-login-subtitle">
            Create an account to get started.            
          </p>
        </div>

        <form onSubmit={handleSubmit}>
        { errorMessage && <div className="wx-auth-alert wx-auth-alert-error">
            {errorMessage}
          </div>
        }
        {providers.email && (
          <>
            <div className="wx-auth-form-group">
                <label className="wx-auth-form-label" htmlFor="name">
                 Display Name
                </label>
                <input
                id="name"
                className="wx-auth-form-input"
                type="text"
                placeholder="Enter your name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                />
            </div>
          <div className="wx-auth-form-group">
            <label className="wx-auth-form-label" htmlFor="email">
              Email address
            </label>
            <input
              id="email"
              className="wx-auth-form-input"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="wx-auth-form-group">
            <label className="wx-auth-form-label" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              className="wx-auth-form-input"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />            
          </div>

            <div className="wx-auth-form-group">
                <label className="wx-auth-form-label" htmlFor="confirm-password">
                Confirm Password
                </label>
                <input
                id="confirm-password"
                className="wx-auth-form-input"
                type="password"
                placeholder="Re-enter your password"
                onChange={validateConfirmPassword}
                required
                />
            </div>

          <button
            type="submit"
            className="wx-auth-login-button"
            disabled={isLoading}
          >
            {isLoading ? 'Signing up...' : 'Sign Up'}
          </button>

          <div className="wx-auth-forgot-password">
            <a href={constructPageURL('login')}>
                Already have an account? Sign in
            </a>
          </div>
            </>
          )}

          <div className="wx-auth-divider">
            <span>or continue with</span>
          </div>

          {providers.google && <button type="button" className="wx-auth-social-login">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>
          }

          {providers.apple && <button type="button" className="wx-auth-social-login">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="white">
              <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.26.82-.577v-2.234c-3.338.725-4.042-1.416-4.042-1.416-.546-1.387-1.333-1.757-1.333-1.757-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.237 1.838 1.237 1.07 1.835 2.807 1.305 3.492.997.107-.775.418-1.305.762-1.605-2.665-.306-5.466-1.334-5.466-5.93 0-1.31.469-2.38 1.235-3.22-.123-.306-.535-1.54.117-3.216 0 0 1.008-.322 3.301 1.23a11.505 11.505 0 0 1 3.003-.404 11.495 11.495 0 0 1 3.003.404c2.292-1.552 3.3-1.23 3.3-1.23.653 1.676.241 2.91.118 3.216.768.84 1.233 1.91 1.233 3.22 0 4.61-2.805 5.62-5.475 5.92.43.372.823 1.103.823 2.222v3.293c0 .319.218.694.825.576C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12z"/>
          </svg>
            Continue with Apple
          </button>
        }
        </form>
      </div>
    </div>
  );
};

export default RegisterForm;