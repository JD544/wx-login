import React, { useEffect, useLayoutEffect, useState } from 'react';
import './loginPage.css';
import useStorage from '../../../../func/hooks/useStorage';
import { useBuilder } from '../../../../func/hooks/useBuilder';
import { GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup, onAuthStateChanged } from 'firebase/auth';
import { useAuth } from '../hooks/getAuth';
import constructUser from '../functions/constructUser';
import { useSearchParams } from 'react-router-dom';


const LoginForm = () => {
  const { getState } = useStorage();
  const { constructPageURL } = useBuilder();
  const auth = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [testAuth, setTestAuth] = useState(false);
  const [ validApp, setValidApp ] = useState(false);
  const [isError, setIsError] = useState(false);
  const [ providers, setProviders] = useState<{
    email: boolean;
    google: boolean;
    apple: boolean;
  }>({
    email: true,
    google: false,
    apple: false,
  });
  
  const [ searchParams ] = useSearchParams()
  
  const redirection = searchParams.get('redirect')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    if (!email || !password) {      
      setIsLoading(false);
      return;
    }

    // Check if we are in test mode
    if (testAuth) {
      setIsLoading(false);

      const users = getState('Authentication')?.users;

      if (!users) return;

      const user = users.find((user: any) => user.email === email && user.password === password);

      if (!user) {
        return setIsError(true);
      }

      setIsError(false);
      return window.location.href = constructPageURL('account');
    }

    if (!auth) {
      console.error('Authentication not initialized');
      setIsLoading(false);
      return;
    }

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      setIsError(false);
    } catch (error) {
      console.error('Login error:', error);
      setIsError(true);
      return;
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

  useLayoutEffect(() => {
    if (!auth) return;

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        localStorage.setItem('wx-auth-user', JSON.stringify(constructUser(user)));

        if (redirection)
          return window.location.href = constructPageURL(redirection)
        window.location.href = constructPageURL('account');
      }
    });

    return () => unsubscribe();
  }, [auth]);

  const googleAuth = async () => {
    setIsError(false);
    if (!providers.google) {
      console.error('Google authentication is not enabled');
      return;
    }
    
    if (!auth) 
      return console.error('Authentication not initialized');

    // Check if the app is valid
    if (!validApp) {
      console.error('App is not configured for authentication');
      return;
    }

    if (testAuth) return console.error('Google authentication is not available in test mode');

    const provider = new GoogleAuthProvider();

    try {
      const result = await signInWithPopup(auth, provider);
      console.log('Google login successful:', result);      
    } catch (error) {
      console.error('Google login error:', error);
      setIsError(true);
    }
  }

  return (
    <div className="wx-auth-login-container">
      <div className="wx-auth-login-card">
        <div className="wx-auth-login-header">
        {!auth && <div className="wx-auth-alert wx-auth-alert-error">
                Authentication is not initialized. Please check your configuration.
                </div>
         }
        {testAuth && <div className="wx-auth-alert wx-auth-alert-warning">
                Test mode is active. Authentication will use test credentials only.
                </div>
            }
          {!validApp && <div className="wx-auth-alert wx-auth-alert-warning">
                App is not configured for authentication. Please configure the app in the admin panel.
                </div>
          }
          <h1 className="wx-auth-login-title">Welcome back</h1>
          <p className="wx-auth-login-subtitle">Sign in to your account</p>
        </div>

        <form onSubmit={handleSubmit}>
        { isError && <div className="wx-auth-alert wx-auth-alert-error">
                Email or password is incorrect.
          </div>
        }
        {providers.email && (
          <>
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

          <button
            type="submit"
            className="wx-auth-login-button"
            disabled={isLoading}
          >
            {isLoading ? 'Signing in...' : 'Sign in'}
          </button>

          <div className="wx-auth-forgot-password">
            <a href="#reset">Forgot password?</a>
          </div>
          </>
          )}

          <div className="wx-auth-divider">
            <span>or continue with</span>
          </div>

          {providers.google && <button type="button" className="wx-auth-social-login"
            onClick={googleAuth}>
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

export default LoginForm;