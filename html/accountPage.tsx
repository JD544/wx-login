import { FormEvent, useEffect, useState } from 'react';
import '../main.css';
import useStorage from '../../../../func/hooks/useStorage';
import { User } from '../../../../types/types';
import { useBuilder } from '../../../../func/hooks/useBuilder';
import { 
  collection,
  doc, 
  getDoc, 
  getDocs, 
  query, 
  setDoc,
  where, 
} from 'firebase/firestore';
import { useDB } from '../hooks/getDB';
import { signOut, updateProfile } from 'firebase/auth';
import { useAuth } from '../hooks/getAuth';
import { Order } from '../types/types';
import { useSearchParams } from 'react-router-dom';
// import { db } from '../../../../firebase/config'; // Adjust path as needed

type Props = {
  name: string;
  value: string;
  description: string;
}

export type AccountUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
}

export type Address = {
  firstName: string;
  lastName: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

const AccountDashboard = (props: { settings: Props[] }) => {
  const { getState, putItemInStore } = useStorage();
  const { constructPageURL } = useBuilder();
  const db = useDB();
  const auth = useAuth();   
  const [ searchParams ] = useSearchParams();
  const page = searchParams.get('page');
  const [activeSection, setActiveSection] = useState(page || 'account');
  const [isEditing, setIsEditing] = useState(false);
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [testmode, setTestmode] = useState(false);
  const [profileData, setProfileData] = useState<AccountUser>(getState('Authentication')?.users.find((user: User) => user.id === props.settings[0].value) || getState('Authentication')?.users[0]);
  
  // Address state
  const [addressData, setAddressData] = useState<Address>({
    firstName: '',
    lastName: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'US'
  });
  const [loading, setLoading] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [securityData, setSecurityData] = useState<{
    signinProvider: string;
    lastPasswordChange: string;
    twoFactorEnabled: boolean;
    loginHistory: { date: string; device: string; location: string }[];
  }>({
    signinProvider: 'email',
    lastPasswordChange: '2024-01-15',
    twoFactorEnabled: true,
    loginHistory: [
      { date: 'Jan 22, 2024', device: 'MacBook Pro', location: 'San Francisco, CA' },
      { date: 'Jan 20, 2024', device: 'iPhone 14', location: 'San Francisco, CA' },
    ]
  });

  const loadOrders = async () => {
    if (!db) return;
    const user = JSON.parse(localStorage.getItem('wx-auth-user') || '{}') as User;
    
    setLoading(true);
    try {
      const ordersCol = query(collection(db, 'Orders'), where('customer.email', '==', user.email));
      const docSnap = await getDocs(ordersCol)
      
      const orders: Order[] = docSnap.docs.map(doc => doc.data() as Order);
      setOrders(orders);
    } catch (error) {
      console.error('Error loading orders:', error);
    } finally {
      setLoading(false);
    }
  };

  // Load address from Firestore
  const loadAddress = async () => {
    if (!db) return;
    const user = JSON.parse(localStorage.getItem('wx-auth-user') || '{}') as User;
    
    setLoading(true);
    try {
      const addressDoc = doc(db, 'users', String(user.id), 'address', 'default');
      const docSnap = await getDoc(addressDoc);
      
      if (docSnap.exists()) {
        setAddressData(docSnap.data() as Address);
      }
    } catch (error) {
      console.error('Error loading address:', error);
    } finally {
      setLoading(false);
    }
  };

  // Save address to Firestore
  const saveAddress = async (addressInfo: Address) => {
    if (!db) return;
    const user = JSON.parse(localStorage.getItem('wx-auth-user') || '{}') as User;

    setLoading(true);
    try {
      const addressDoc = doc(db, 'users', String(user.id), 'address', 'default');
      await setDoc(addressDoc, {
        ...addressInfo,
        updatedAt: new Date()
      }, { merge: true });
      
      console.log('Address saved successfully');
    } catch (error) {
      console.error('Error saving address:', error);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    if (!auth) return;

    await signOut(auth);
    localStorage.removeItem('wx-auth-user');
    window.location.replace(constructPageURL('login'));
  } 

  useEffect(() => {
    const state = getState('Authentication');
    const auth_config = state?.authConfig;
    const user = JSON.parse(localStorage.getItem('wx-auth-user') || '{}') as User;

    if (!auth_config) return;

    // Check if we're out of test mode
    if (auth_config.testMode) return;

    if (!user?.id) return window.location.replace(constructPageURL('login'));
    const signInProvider = user.signInMethod
    setProfileData({
      id: String(user.id),
      name: user.firstName.concat(' ').concat(user.lastName) || 'Alex Johnson',
      email: user.email || 'alex.johnson@example.com',
      phone: user.phoneNumber || '+1 (555) 123-4567'
    });

    setSecurityData({
      signinProvider: signInProvider || 'email',
      lastPasswordChange: '2024-01-15',
      twoFactorEnabled: true,
      loginHistory: [
        { date: 'Jan 22, 2024', device: 'MacBook Pro', location: 'San Francisco, CA' },
        { date: 'Jan 20, 2024', device: 'iPhone 14', location: 'San Francisco, CA' },
      ]
    })
  }, [getState('Authentication')?.authConfig]);

  useEffect(() => {
    const state = getState('Authentication');
    const auth_config = state?.authConfig;

    if (!auth_config) return;

    // Check if we're in test mode
    if (!auth_config.testMode) {
      loadAddress();
      loadOrders();
    } // Load address and orders only when not in test mode

    
    setTestmode(auth_config.testMode);
  }, [getState('Authentication')?.authConfig, db]);
  
  const onDetailsUpdate = (form: FormEvent<HTMLFormElement>) => {
    form.preventDefault();
    form.stopPropagation();
    
    if (testmode) {
      const state = getState('Authentication') // Get the current state
      const userName = profileData.name; // Get the user's name from the profile data

      const updatedState = { ...state, users: [...state.users.map((user: { 
        name: string;
        email: string;
        phone: string;
        role: string;
        bio: string;
      }) => user.name === userName ? { ...user, ...profileData } : user)] };

      putItemInStore('Authentication', updatedState);
      
      setIsEditing(false);
    } else {
      if (!auth || !auth.currentUser) return;

      const user = auth.currentUser;
      const displayName = profileData.name;

      try {
         updateProfile(user, { displayName}).catch((error) => {
          console.error('Error updating profile:', error);
        });
      } catch (error) {
        console.error('Error updating profile:', error);
      }
  }
    setIsEditing(false);
  }


  const onAddressUpdate = (form: FormEvent<HTMLFormElement>) => {
    form.preventDefault();
    form.stopPropagation();
    
    saveAddress(addressData);
    setIsEditingAddress(false);
  };
  
  const renderContent = () => {
    switch (activeSection) {
      case 'address':
        return (
          <div className="wx-card">
            <h2 className="wx-section-title">Shipping Address</h2>
            <form onSubmit={onAddressUpdate}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="wx-field">
                  <label className="wx-label">First Name</label>
                  <input
                    className="wx-input"
                    type="text"
                    value={addressData.firstName}
                    readOnly={!isEditingAddress}
                    onChange={(e) => setAddressData({ ...addressData, firstName: e.target.value })}
                  />
                </div>
                <div className="wx-field">
                  <label className="wx-label">Last Name</label>
                  <input
                    className="wx-input"
                    type="text"
                    value={addressData.lastName}
                    readOnly={!isEditingAddress}
                    onChange={(e) => setAddressData({ ...addressData, lastName: e.target.value })}
                  />
                </div>
              </div>
              
              <div className="wx-field">
                <label className="wx-label">Address Line 1</label>
                <input
                  className="wx-input"
                  type="text"
                  value={addressData.addressLine1}
                  readOnly={!isEditingAddress}
                  onChange={(e) => setAddressData({ ...addressData, addressLine1: e.target.value })}
                />
              </div>
              
              <div className="wx-field">
                <label className="wx-label">Address Line 2 (Optional)</label>
                <input
                  className="wx-input"
                  type="text"
                  value={addressData.addressLine2 || ''}
                  readOnly={!isEditingAddress}
                  onChange={(e) => setAddressData({ ...addressData, addressLine2: e.target.value })}
                />
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                <div className="wx-field">
                  <label className="wx-label">City</label>
                  <input
                    className="wx-input"
                    type="text"
                    value={addressData.city}
                    readOnly={!isEditingAddress}
                    onChange={(e) => setAddressData({ ...addressData, city: e.target.value })}
                  />
                </div>
                <div className="wx-field">
                  <label className="wx-label">State</label>
                  <input
                    className="wx-input"
                    type="text"
                    value={addressData.state}
                    readOnly={!isEditingAddress}
                    onChange={(e) => setAddressData({ ...addressData, state: e.target.value })}
                  />
                </div>
                <div className="wx-field">
                  <label className="wx-label">Postal Code</label>
                  <input
                    className="wx-input"
                    type="text"
                    value={addressData.postalCode}
                    readOnly={!isEditingAddress}
                    onChange={(e) => setAddressData({ ...addressData, postalCode: e.target.value })}
                  />
                </div>
              </div>
              
              <div className="wx-field">
                <label className="wx-label">Country</label>
                {isEditingAddress ? (
                  <select
                    className="wx-input"
                    value={addressData.country}
                    onChange={(e) => setAddressData({ ...addressData, country: e.target.value })}
                  >
                    <option value="US">United States</option>
                    <option value="CA">Canada</option>
                    <option value="GB">United Kingdom</option>
                    <option value="AU">Australia</option>
                    <option value="DE">Germany</option>
                    <option value="FR">France</option>
                    <option value="IT">Italy</option>
                    <option value="ES">Spain</option>
                    <option value="JP">Japan</option>
                    <option value="CN">China</option>
                  </select>
                ) : (
                  <input
                    className="wx-input"
                    type="text"
                    value={addressData.country}
                    readOnly={true}
                  />
                )}
              </div>
              
              <div className="wx-actions">
                {isEditingAddress ? (
                  <>
                    <button 
                      type="button" 
                      onClick={() => setIsEditingAddress(false)} 
                      className="wx-button wx-button-secondary"
                      disabled={loading}
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit" 
                      className="wx-button"
                      disabled={loading}
                    >
                      {loading ? 'Saving...' : 'Save Address'}
                    </button>
                  </>
                ) : (
                  <button 
                    type="button" 
                    onClick={() => setIsEditingAddress(true)} 
                    className="wx-button"
                    disabled={loading}
                  >
                    Edit Address
                  </button>
                )}
              </div>
            </form>
          </div>
        );

      case 'security':
        return (
          <div className="wx-card">
            <h2 className="wx-section-title">Security Settings</h2>
            
            <div className="wx-security-card">
              <h3 className="wx-label">Password</h3>
              <p className="wx-text-secondary">Last changed: {securityData.lastPasswordChange}</p>
              <button className="wx-button">Change Password</button>
            </div>
            <div className="wx-security-card">
              <h3 className="wx-label">Sign-in Method</h3>
              <p className="wx-text-secondary">{securityData.signinProvider}</p>
            </div>

            <div className="wx-security-card">
              <div className="wx-flex wx-justify-between wx-items-center">
                <div>
                  <h3 className="wx-label">Two-Factor Authentication</h3>
                  <p className="wx-text-secondary">
                    {securityData.twoFactorEnabled ? 'Enabled' : 'Disabled'}
                  </p>
                </div>
                <div 
                  className={`wx-toggle ${securityData.twoFactorEnabled ? 'active' : 'inactive'}`}
                  onClick={() => setSecurityData(prev => ({ ...prev, twoFactorEnabled: !prev.twoFactorEnabled }))}
                >
                  <div className={`wx-toggle-handle ${securityData.twoFactorEnabled ? 'active' : 'inactive'}`} />
                </div>
              </div>
            </div>

            <div className="wx-security-card">
              <h3 className="wx-label">Recent Login Activity</h3>
              {securityData.loginHistory.map((login, index) => (
                <div key={index} className="wx-history-item">
                  <div>
                    <div className="wx-text-white">{login.device}</div>
                    <div className="wx-text-secondary">{login.location}</div>
                  </div>
                  <div className="wx-text-secondary">{login.date}</div>
                </div>
              ))}
            </div>
            <div className="wx-security-card">
              <h3 className="wx-label">Active Sessions</h3>
              <p className="wx-text-secondary">Log out from all devices and active sessions</p>
              <button                
                className="wx-button wx-button-secondary"
              >
                Log Out of All Sessions
              </button>
            </div>
          </div>
        );

      case 'orders':
        return (
          <div className="wx-card">
            <h2 className="wx-section-title">My Orders</h2>
            {orders.map((order, index) => (
              <div key={index} className="wx-order-card">
                <div className="wx-order-header">
                  <span className="wx-order-number">#{order.id}</span>
                  <span className="wx-order-date">{new Date(order.createdAt).toDateString()}</span>
                </div>
                <div className="wx-order-status">{order.status}</div>
              </div>
            ))}
          </div>
        );

      default:
        return (
          <div className="wx-card">
            <h2 className="wx-section-title">Account Details</h2>
            <form onSubmit={onDetailsUpdate}>
              <div className="wx-field">
                <label className="wx-label">Phone Number</label>
                <input
                  className="wx-input"
                  type="tel"
                  value={profileData.phone}
                  readOnly={!isEditing}
                  onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                />
              </div>
              <div className="wx-field">
                <label className="wx-label">Display Name</label>
                <input
                  className="wx-input"
                  type="text"
                  value={profileData.name}
                  readOnly={!isEditing}
                  onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                />
              </div>
              <div className="wx-actions">
                {isEditing ? (
                  <>
                    <button type="button" onClick={() => setIsEditing(false)} className="wx-button wx-button-secondary">
                      Cancel
                    </button>
                    <button type="submit" className="wx-button">Save Changes</button>
                  </>
                ) : (
                  <button type="button" onClick={() => setIsEditing(true)} className="wx-button">
                    Edit Profile
                  </button>
                )}
              </div>
            </form>
          </div>
        );
    }
  };

  return (
    profileData &&
    <div className="wx-container">
      <div className="wx-top-bar">
        <div className="wx-avatar">{profileData.name.at(0)?.toUpperCase()}</div>
        <div className="wx-user-info">
          <h1 className="wx-user-name">{profileData.name}</h1>
          <p className="wx-user-role">{profileData.email}</p>
        </div>
        <button className="wx-button wx-button-secondary"
          onClick={logout}>
          Log Out
        </button>
      </div>

      {testmode && profileData.id !== props.settings[0].value  && (
        <div className="wx-auth-alert wx-auth-alert-error"
        style={{
          margin: '10px',
        }}>
          User ID Mismatch
      </div>
      )}
      <div className="wx-content">
        <div className="wx-sidebar">
          <nav className="wx-menu">
            <div
              className={`wx-menu-item ${activeSection === 'account' ? 'active' : ''}`}
              onClick={() => setActiveSection('account')}
            >
              Account Details
            </div>
            <div
              className={`wx-menu-item ${activeSection === 'address' ? 'active' : ''}`}
              onClick={() => setActiveSection('address')}
            >
              Shipping Address
            </div>
            <div
              className={`wx-menu-item ${activeSection === 'orders' ? 'active' : ''}`}
              onClick={() => setActiveSection('orders')}
            >
              Orders
            </div>
            <div
              className={`wx-menu-item ${activeSection === 'security' ? 'active' : ''}`}
              onClick={() => setActiveSection('security')}
            >
              Security
            </div>
          </nav>
        </div>

        <main className="wx-main-content">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};

export default AccountDashboard;