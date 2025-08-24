import React, { useEffect, useState } from 'react';
import { Modal } from './modal';
import useStorage from '../../../func/hooks/useStorage';
import { Plugin } from '../plugins';
import { useBuilder } from '../../../func/hooks/useBuilder';
import { account, loginForm } from './loginPlugin';
import { getAuth, GoogleAuthProvider, reauthenticateWithPopup, signInWithPopup } from 'firebase/auth';
import { FirebaseApp, FirebaseOptions, getApps, initializeApp } from 'firebase/app';
import { usePluginApi } from '../../../func/hooks/useWxpluginAPI';
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

type FirebaseProjectApi = {
    projectId: string;
  projectNumber: string;
  displayName: string;
  name: string;
  resources: {
    hostingSite?: string;
    locationId?: string;
  };
  state: 'ACTIVE' | 'DELETE_REQUESTED' | string;
  etag: string;
};

interface AuthConfig {
  emailAuth: boolean;
  googleAuth: boolean;
  appleAuth: boolean;
  githubAuth: boolean;
  anonymousAuth: boolean;
  testMode: boolean;
  emailVerification: boolean;
  passwordMinLength: number;
  customDomain: string;
  redirectUrl: string;
}

interface AuthStats {
  totalUsers: number;
  activeUsers: number;
  newUsers24h: number;
  signInLast24h: number;
}

interface AuthPages {
  displayName: string;
  description: string;
  path: string;  
}

interface Settings {
  pages: {
    allowDelete: boolean;
  }
}

interface FirebaseAccount {
  isLinked: boolean;
  projectId: string;
  accountEmail: string;
  config: FirebaseOptions;
}

const AuthDashboard = ({ pluginSettings }: { pluginSettings: Plugin }) => {
  const { addPage, getPages } = useBuilder();
  const { putItemInStore, getState } = useStorage();
  const { registerPlugin } = usePluginApi();
  const [activeSection, setActiveSection] = useState<string>('overview');
  const [ projects, setProjects ] = useState<FirebaseProjectApi[]>([]);
  const [ firebaseAccount, setFirebaseAccount ] = useState<FirebaseAccount>(getState(pluginSettings.name)?.firebaseAccount || {
    isLinked: false,
    projectId: '',
    accountEmail: '',
    config: {}
  });
  const [ authSettings, setAuthSettings] = useState<Settings>({
    pages: {
      allowDelete: true
    }
  });
  const [authConfig, setAuthConfig] = useState<AuthConfig>(getState(pluginSettings.name)?.authConfig  || {
    emailAuth: true,
    googleAuth: true,
    appleAuth: false,
    githubAuth: false,
    testMode: false,
    anonymousAuth: false,
    emailVerification: true,
    passwordMinLength: 8,
    customDomain: 'myapp.com',
    redirectUrl: 'https://myapp.com/auth/callback'
  });

  const [stats] = useState<AuthStats>({
    totalUsers: 2547,
    activeUsers: 1823,
    newUsers24h: 127,
    signInLast24h: 456
  });
  
  const [users, setUsers] = useState<Array<{
    id: string;
    uid: string;
    name: string;
    email: string;
    role: string;
    bio: string;
    authMethod: string;
    lastLogin: string;
  }>>(getState(pluginSettings.name)?.users as Array<{
    id: string;
    uid: string;
    name: string;
    email: string
    role: string;
    bio: string;
    authMethod: string;
    lastLogin: string;
  }> || [])

  const [ pages ] = useState<AuthPages[]>(getState(pluginSettings.name)?.pages as AuthPages[] || [
    {
      displayName: 'Login',
      description: 'Login page',
      path: '/login'
    },
    {
      displayName: 'Sign Up',
      description: 'Sign up page',
      path: '/signup'
    },
    {
      displayName: 'Account',
      description: 'User account page',
      path: '/account'
    }
  ]);
  
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [ modal, setModal] = useState<{
    isOpen: boolean;
    title: string;
    content: React.ReactNode;
  }>({
    isOpen: false,
    title: '',
    content: null
  });

  // Initialize Firebase with the plugin auth config
  function getOrInitFirebase(config: FirebaseOptions, name: string) {
  const existing = getApps().find(app => app.name === name);
  return existing || initializeApp(config, name);
}

  // Initialize Firestore with the plugin auth config
  function getOrInitFirestore(app: FirebaseApp) {
    const firestore = getFirestore(app);
    return firestore || initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  }


// Example: use projectId so each linked Firebase account is isolated
const wxApp = getOrInitFirebase(firebaseAccount.config, `wx-${firebaseAccount.projectId}`);
const auth = getAuth(wxApp);
const db = getOrInitFirestore(wxApp);

  
  useEffect(() => {
    const pages = getPages();

    if (!pages) 
        return;

    // Check if any of the specific pages exist
    const existingPage = pages.find(page => 
        ['/login', '/signup', '/account'].includes(page.url)
    );

    // If none of these pages exist, add them
    if (!existingPage) {
        addPage({
            id: Math.random().toString(36).substring(2, 15),
            name: 'Login',
            description: 'Login page',
            url: 'login',
            hidden: true,
            components: [
              loginForm
            ]
        });

        addPage({
            id: Math.random().toString(36).substring(2, 15),
            name: 'Sign Up',
            description: 'Sign up page',
            url: 'signup',
            hidden: true,
            components: []
        });

        addPage({
            id: Math.random().toString(36).substring(2, 15),
            name: 'Account',
            description: 'User account page',
            url: 'account',
            hidden: true,
            components: [
              account
            ]
        });
    }
}, [getPages()]);

  useEffect(() => {
    // putItemInStore(pluginSettings.name, authConfig);
    const config = {
      users: users,
      pages: pages,
      authConfig: authConfig,
      firebaseAccount: firebaseAccount
    }

    putItemInStore(pluginSettings.name, config);
  }, [authConfig, users, pages, firebaseAccount]);

  useEffect(() => {
    registerPlugin('wx-login', [
      {
        name: 'getAuth',
        description: 'Returns the authentication object',
        method: () => auth
      },
      {
        name: 'getApp',
        description: 'Returns the Firebase app instance',
        method: () => wxApp
      },
      {
        name: 'getFirestore',
        description: 'Returns the Firestore instance',
        method: () => db
      }
    ], null)
  }, [])

  const handleProviderToggle = (provider: keyof AuthConfig): void => {
    setAuthConfig(prev => ({
      ...prev,
      [provider]: !prev[provider]
    }));
  };

  const handleFirebaseUnlink = async () => {
    return setFirebaseAccount(prev => ({
      ...prev,
      isLinked: false,
      projectId: '',
      accountEmail: '',
      config: {}
    }));
  }

  const handleFirebaseRetrieve = async (projectId: string) => {
    const auth = getAuth();
    const user = auth.currentUser;

    if (!user) {
      console.error('User not authenticated');
      alert('Please sign in again.');
      return;
    }

    // Step 1: Set up Google provider with required scopes
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/firebase');
    provider.addScope('https://www.googleapis.com/auth/cloud-platform.read-only');

      try {
        // Step 2: Reauthenticate to get fresh access token
        const result = await reauthenticateWithPopup(user, provider);
        const credential = GoogleAuthProvider.credentialFromResult(result);

        if (!credential || !credential.accessToken) {
          throw new Error('Failed to obtain access token');
        }

        const accessToken = credential.accessToken;

        // Step 3: List Web Apps for the selected project
        const webAppsResponse = await fetch(
          `https://firebase.googleapis.com/v1beta1/projects/${projectId}/webApps`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }
        );

        if (!webAppsResponse.ok) {
          throw new Error('Failed to list web apps for project');
        }

        const webAppsData = await webAppsResponse.json();
        const firstApp = webAppsData.apps?.[0];

        if (!firstApp) {
          alert('No web apps found in this project. You may need to create one.');
          return;
        }

        // Step 4: Fetch config for the first web app
        const appId = firstApp.appId;
        const configResponse = await fetch(
          `https://firebase.googleapis.com/v1beta1/projects/${projectId}/webApps/${appId}/config`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }
        );

        if (!configResponse.ok) {
          throw new Error('Failed to fetch Firebase config');
        }

        const firebaseConfig = await configResponse.json() as FirebaseOptions;
        if (!firebaseConfig.projectId) {
          return console.error('Firebase project ID not found in config.');
        }

        setFirebaseAccount({
          isLinked: true,
          projectId: firebaseConfig.projectId,
          accountEmail: user.email || '',
          config: firebaseConfig,
        })
        return;
      } catch (error) {
        console.error('Error retrieving Firebase config:', error);
        alert('Failed to retrieve Firebase config.');
      }
  };

  const handleFirebaseAccountLink = async () => {
    const auth = getAuth(); // or getAuth(app) if needed
    const user = auth.currentUser;

    if (!user) {
      console.error('User not authenticated');
      alert('Your account has expired. Please log in again.');
      return;
    }

    const hasGoogleProvider = user.providerData.some(
        (info) => info.providerId === 'google.com'
      );

      if (!hasGoogleProvider) {
        console.error('User does not have a Google account linked');
        alert('Please link your Google account to your account in settings.');
        return;
      }

    // Setup provider with extra scopes
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/cloud-platform.read-only');
    provider.addScope('https://www.googleapis.com/auth/firebase.readonly');

    try {
      // Reauthenticate to get fresh access token
      const result = await reauthenticateWithPopup(user, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);

      if (!credential || !credential.accessToken) {
        console.error('No access token returned from Google');
        return;
      }

      const accessToken = credential.accessToken;

      // Step 1: Get all GCP projects
      const res = await fetch('https://cloudresourcemanager.googleapis.com/v1/projects', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      const { projects = [] }: {
        projects: FirebaseProjectApi[]
      } = await res.json();

      // Step 2: Filter Firebase-enabled projects
      const firebaseProjects: FirebaseProjectApi[] = [];

      for (const project of projects) {
        try {
          const fbRes = await fetch(
            `https://firebase.googleapis.com/v1beta1/projects/${project.projectId}`,
            {
              headers: {
                Authorization: `Bearer ${accessToken}`,
              },
            }
          );

          if (fbRes.ok) {
            const fbProject = await fbRes.json() as FirebaseProjectApi;
            firebaseProjects.push(fbProject);
          }
        } catch (err) {
          // Ignore non-Firebase projects or permission errors
        }
      }

      setProjects(firebaseProjects);
      console.log('Firebase Projects:', firebaseProjects);
    } catch (error) {
      console.error('Error reauthenticating or fetching projects:', error);
      alert('There was a problem linking your Firebase account.');
    }
  };

  const filteredUsers = users.filter(user => 
    user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.uid.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredPages = pages.filter(page =>
    page.displayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    page.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    page.path.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const AddUserForm = ({ onSubmit, onClose }: { onSubmit: (e: React.FormEvent) => void, onClose: () => void }) => {        
      return (
      <form onSubmit={onSubmit} className="wx-auth-modal-form">
        <div className="wx-auth-field">
          <label className="wx-auth-label">Name</label>
          <input type="text" className="wx-auth-input" name='name' required />
        </div>
        <div className="wx-auth-field">
          <label className="wx-auth-label">Email</label>
          <input type="email" className="wx-auth-input" name='email' required />
        </div>
        <div className="wx-auth-field">
          <label className="wx-auth-label">Role</label>
          <input type="text" className="wx-auth-input" name='role' required />
        </div>
        <div className="wx-auth-field">
          <label className="wx-auth-label">Password</label>
          <input type="password" className="wx-auth-input" name='password' required />
        </div>
        <div className="wx-auth-modal-actions">
          <button type="button" className="wx-auth-button wx-auth-button-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="wx-auth-button">
            Add User
          </button>
        </div>
      </form>
    )}

    const CloseModal = () => {
      setModal({ isOpen: false, title: '', content: null });
    };

    const addUser = (form: React.FormEvent) => {
      form.preventDefault();
      form.stopPropagation();
      
      const name = (form.target as HTMLFormElement).elements.namedItem('name') as HTMLInputElement;
      const email = (form.target as HTMLFormElement).elements.namedItem('email') as HTMLInputElement;
      const role = (form.target as HTMLFormElement).elements.namedItem('role') as HTMLInputElement;
      const password = (form.target as HTMLFormElement).elements.namedItem('password') as HTMLInputElement;

      if (users.find(user => user.email === email.value)) {
        alert('User with this email already exists.');
        return;
      }

      const uid = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      const newUser = {
        id: uid,
        uid: uid,
        name: name.value,
        email: email.value,
        role: role.value,
        password: password.value,
        bio: '',
        authMethod: 'Email',
        lastLogin: new Date().toISOString()
      };

      setUsers([...users, newUser]);

      return CloseModal();
    }
    
  const renderContent = () => {
    switch (activeSection) {
      case 'overview':
        return (
          <div className="wx-auth-card">
            {authConfig.testMode && <div className="wx-auth-alert wx-auth-alert-warning">
                Test mode is active. Authentication will use test credentials only.
                </div>
            }
            {firebaseAccount && firebaseAccount.config.authDomain !== authConfig.customDomain && 
            <div className="wx-auth-alert wx-auth-alert-warning">
                <p>Your Firebase project is not configured to use the custom domain <strong>{authConfig.customDomain}</strong>. 
                Please update your Firebase project settings to use this domain.</p>
            </div>
            }
            <h2 className="wx-auth-section-title">Authentication Overview</h2>
            <div className="wx-auth-stats-grid">
              <div className="wx-auth-stat-card">
                <span className="wx-auth-stat-value">{stats.totalUsers}</span>
                <span className="wx-auth-stat-label">Total Users</span>
              </div>
              <div className="wx-auth-stat-card">
                <span className="wx-auth-stat-value">{stats.activeUsers}</span>
                <span className="wx-auth-stat-label">Active Users</span>
              </div>
              <div className="wx-auth-stat-card">
                <span className="wx-auth-stat-value">{stats.newUsers24h}</span>
                <span className="wx-auth-stat-label">New Users (24h)</span>
              </div>
              <div className="wx-auth-stat-card">
                <span className="wx-auth-stat-value">{stats.signInLast24h}</span>
                <span className="wx-auth-stat-label">Sign-ins (24h)</span>
              </div>
            </div>
          </div>
        );

        case 'providers':
            return (
              <div className="wx-auth-card">
                <h2 className="wx-auth-section-title">Authentication Providers</h2>
                <div className="wx-auth-providers-list">
                  <div className="wx-auth-provider-item">
                    <div>
                      <h3 className="wx-auth-provider-name">Email/Password</h3>
                      <p className="wx-auth-provider-description">Traditional email and password authentication</p>
                    </div>
                    <div 
                      className={`wx-auth-toggle ${authConfig.emailAuth ? 'active' : 'inactive'}`}
                      onClick={() => handleProviderToggle('emailAuth')}
                    >
                      <div className={`wx-auth-toggle-handle ${authConfig.emailAuth ? 'active' : 'inactive'}`} />
                    </div>
                  </div>
                  
                  <div className="wx-auth-provider-item">
                    <div>
                      <h3 className="wx-auth-provider-name">Google</h3>
                      <p className="wx-auth-provider-description">Sign in with Google account</p>
                    </div>
                    <div 
                      className={`wx-auth-toggle ${authConfig.googleAuth ? 'active' : 'inactive'}`}
                      onClick={() => handleProviderToggle('googleAuth')}
                    >
                      <div className={`wx-auth-toggle-handle ${authConfig.googleAuth ? 'active' : 'inactive'}`} />
                    </div>
                  </div>
          
                  <div className="wx-auth-provider-item">
                    <div>
                      <h3 className="wx-auth-provider-name">Apple</h3>
                      <p className="wx-auth-provider-description">Sign in with Apple ID</p>
                    </div>
                    <div 
                      className={`wx-auth-toggle ${authConfig.appleAuth ? 'active' : 'inactive'}`}
                      onClick={() => handleProviderToggle('appleAuth')}
                    >
                      <div className={`wx-auth-toggle-handle ${authConfig.appleAuth ? 'active' : 'inactive'}`} />
                    </div>
                  </div>
                </div>
              </div>
            );

      case 'settings':
        return (
          <div className="wx-auth-card">
            <h2 className="wx-auth-section-title">Authentication Settings</h2>                  
            {firebaseAccount && firebaseAccount.config.authDomain !== authConfig.customDomain && 
            <div className="wx-auth-alert wx-auth-alert-warning">
                <p>Your Firebase project is not configured to use the custom domain <strong>{authConfig.customDomain} expects {firebaseAccount.config.authDomain}</strong>. 
                Please update your Firebase project settings to use this domain.</p>
            </div>
            }
            <div className="wx-auth-account-section">
            <h3 className="wx-auth-subsection-title">Firebase Account</h3>
            {firebaseAccount.isLinked ? (
                <div className="wx-auth-linked-account">
                <div className="wx-auth-account-info">
                    <p className="wx-auth-account-label">Project ID</p>
                    <p className="wx-auth-account-value">{firebaseAccount.projectId}</p>
                    <p className="wx-auth-account-label">Account Email</p>
                    <p className="wx-auth-account-value">{firebaseAccount.accountEmail}</p>
                </div>
                <button 
                    className="wx-auth-button wx-auth-button-danger"
                    onClick={handleFirebaseUnlink}
                >
                    Disconnect Firebase Account
                </button>
                </div>
            ) : (
                <div className="wx-auth-unlinked-account">
                <p className="wx-auth-text-secondary">
                    Connect your Firebase account to enable authentication features
                </p>
                <button 
                    className="wx-auth-button"
                    onClick={handleFirebaseAccountLink}
                >
                    Link Firebase Account
                </button>
                <div className="wx-auth-project-list">
                    {projects.map((project, index) => (
                      <div key={index} className="wx-auth-project-item">
                      <p className="wx-auth-project-name">{project.name}</p>
                      <button
                          className="wx-auth-button wx-auth-button-secondary"
                          onClick={() => handleFirebaseRetrieve(project.projectId)}
                      >
                          Select
                      </button>
                      </div>
                  ))}
                  </div>
                </div>
            )}
            </div>
                
      <div className="wx-auth-setting-item">
        <div>
          <h3 className="wx-auth-setting-title">Test Mode</h3>
          <p className="wx-auth-setting-description">Enable test mode to simulate authentication flows</p>
        </div>
        <div 
          className={`wx-auth-toggle ${authConfig.testMode ? 'active' : 'inactive'}`}
          onClick={() => setAuthConfig(prev => ({ ...prev, testMode: !prev.testMode }))}
        >
          <div className={`wx-auth-toggle-handle ${authConfig.testMode ? 'active' : 'inactive'}`} />
        </div>
      </div>
      
      {authConfig.testMode && (
        <div className="wx-auth-alert wx-auth-alert-warning">
          Test mode is active. Authentication will use test credentials only.
        </div>
      )}

      {/* Other settings can use the same pattern */}
      <div className="wx-auth-setting-item">
        <div>
          <h3 className="wx-auth-setting-title">Email Verification</h3>
          <p className="wx-auth-setting-description">Require email verification before login</p>
        </div>
        <div 
          className={`wx-auth-toggle ${authConfig.emailVerification ? 'active' : 'inactive'}`}
          onClick={() => setAuthConfig(prev => ({ ...prev, emailVerification: !prev.emailVerification }))}
        >
          <div className={`wx-auth-toggle-handle ${authConfig.emailVerification ? 'active' : 'inactive'}`} />
        </div>
      </div>
            

            <div className="wx-auth-settings-form">
              <div className="wx-auth-field">
                <label className="wx-auth-label">Custom Domain</label>
                <input 
                  type="text"
                  className="wx-auth-input"
                  value={authConfig.customDomain}
                  onChange={(e) => setAuthConfig(prev => ({...prev, customDomain: e.target.value}))}
                />
              </div>
              
              <div className="wx-auth-field">
                <label className="wx-auth-label">Auth Redirect URL</label>
                <input 
                  type="text"
                  className="wx-auth-input"
                  value={authConfig.redirectUrl}
                  onChange={(e) => setAuthConfig(prev => ({...prev, redirectUrl: e.target.value}))}
                />
              </div>

              <div className="wx-auth-field">
                <label className="wx-auth-label">Minimum Password Length</label>
                <input 
                  type="number"
                  className="wx-auth-input"
                  value={authConfig.passwordMinLength}
                  onChange={(e) => setAuthConfig(prev => ({...prev, passwordMinLength: parseInt(e.target.value)}))}
                />
              </div>
            </div>
          </div>
        );

        case 'users':
  return (
    <div className="wx-auth-card">
    <div className="wx-auth-header">
      <h2 className="wx-auth-section-title">Users</h2>
      <div className="wx-auth-search">
        <input
          type="text"
          placeholder="Search users..."
          className="wx-auth-search-input"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>
   {authConfig.testMode && <button className="wx-auth-button wx-auth-button-action"
      onClick={() => setModal({
        isOpen: true,
        title: 'Add User',
        content: <AddUserForm onSubmit={addUser} onClose={CloseModal} />
    })}>
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="feather feather-plus"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
        </button>
    }
    </div>
    
    <div className="wx-auth-users-list">
      {!authConfig.testMode && <div className="wx-auth-alert wx-auth-alert-warning">
        The users here do not represent real users, they are only for testing purposes.
        </div>}
      {filteredUsers.map(user => (
        <div key={user.id} className="wx-auth-user-item">
          <div className="wx-auth-user-info">
            <div className="wx-auth-user-primary">
              <h3 className="wx-auth-user-name">{user.name}</h3>
              <span className={`wx-auth-method-badge wx-auth-method-${user.authMethod.toLowerCase()}`}>
                {user.authMethod}
              </span>
              <span className={`wx-auth-method-badge wx-auth-method-${user.authMethod.toLowerCase()}`}>
                {user.role}
              </span>
            </div>
            <div className="wx-auth-user-details">
              <span>{user.email}</span>
                <span className="wx-auth-user-uid">UID: {user.uid}</span>
              <span className="wx-auth-user-date">Last login: {user.lastLogin}</span>
            </div>
          </div>
          <div className="wx-auth-user-actions">
            <button
              className="wx-auth-icon-button wx-auth-delete-button"
              onClick={() => {
                if (!authConfig.testMode) 
                  return;
                if (window.confirm('Are you sure you want to delete this user?')) {
                  setUsers(prevUsers => prevUsers.filter(u => u.id !== user.id));
                }
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
              </svg>
            </button>
            <button
                    className="wx-auth-icon-button"
                    onClick={() => navigator.clipboard.writeText(user.uid)}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                    </svg>
            </button>
          </div>
        </div>
      ))}
    </div>
  </div>
  );

  case 'pages':
    return (
      <div className="wx-auth-card">
      <div className="wx-auth-header">
        <h2 className="wx-auth-section-title">Pages</h2>
        <div className="wx-auth-search">
          <input
            type="text"
            placeholder="Search pages..."
            className="wx-auth-search-input"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      <button className="wx-auth-button wx-auth-button-action">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="feather feather-plus"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          </button>
      </div>
      
      <div className="wx-auth-users-list">
        {filteredPages.map((page, idx) => (
          <div key={idx} className="wx-auth-user-item">
            <div className="wx-auth-user-info">
              <div className="wx-auth-user-primary">
                <h3 className="wx-auth-user-name">{page.displayName}</h3>
                {/* <span className={`wx-auth-method-badge wx-auth-method-${user.authMethod.toLowerCase()}`}>
                  {user.authMethod}
                </span> */}
              </div>
              <div className="wx-auth-user-details">
                <span>{page.path}</span>
              </div>
            </div>
            <div className="wx-auth-user-actions">
              <button
                className="wx-auth-icon-button wx-auth-delete-button"                
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                </svg>
              </button>
              <button
                      className="wx-auth-icon-button"                      
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                      </svg>
              </button>
            </div>
          </div>
        ))}
      </div>
      <h3  className="wx-auth-section-title">Page Settings</h3>

      <div className="wx-auth-setting-item">
        <div>
          <h3 className="wx-auth-setting-title">Allow Deletion</h3>
          <p className="wx-auth-setting-description">Lets the user delete their account</p>
        </div>
        <div 
          className={`wx-auth-toggle ${authSettings.pages.allowDelete ? 'active' : 'inactive'}`}
          onClick={() => {
            setAuthSettings({
              ...authSettings,
              pages: {
                ...authSettings.pages,
                allowDelete: !authSettings.pages.allowDelete
              }
            });
          }}
        >
          <div className={`wx-auth-toggle-handle ${authSettings.pages.allowDelete ? 'active' : 'inactive'}`} />
        </div>
      </div>
    </div>
    );

      default:
        return null;
    }
  };

  return (
    <div className="wx-auth-container">
      <div className="wx-auth-topbar">
        <h1 className="wx-auth-title">Firebase Authentication</h1>
        <button className="wx-auth-button wx-auth-button-secondary">Documentation</button>
      </div>

      <div className="wx-auth-content">
        <div className="wx-auth-sidebar">
          <nav className="wx-auth-menu">
            <div
              className={`wx-auth-menu-item ${activeSection === 'overview' ? 'active' : ''}`}
              onClick={() => setActiveSection('overview')}
            >
              Overview
            </div>
            <div
              className={`wx-auth-menu-item ${activeSection === 'providers' ? 'active' : ''}`}
              onClick={() => setActiveSection('providers')}
            >
              Providers
            </div>
            <div
              className={`wx-auth-menu-item ${activeSection === 'pages' ? 'active' : ''}`}
              onClick={() => setActiveSection('pages')}
            >
              Pages
            </div>
            <div
              className={`wx-auth-menu-item ${activeSection === 'users' ? 'active' : ''}`}
              onClick={() => setActiveSection('users')}
            >
              Users
            </div>
            <div
              className={`wx-auth-menu-item ${activeSection === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveSection('settings')}
            >
              Settings
            </div>            
          </nav>
        </div>

        <main className="wx-auth-main">
          {renderContent()}
        </main>
      </div>
      <Modal isOpen={modal.isOpen} onClose={() => setModal({
        isOpen: false,
        title: '',
        content: null,
      })} title={modal.title}>
          {modal.content}
      </Modal>
    </div>
  );
};
export default AuthDashboard;