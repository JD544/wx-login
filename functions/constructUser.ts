import { User } from "firebase/auth";

const constructUser =  (User: User) => {
      const { uid, email, displayName, emailVerified, phoneNumber, providerData } = User;

      return {
        id: uid,
        email: email || '',
        firstName: displayName?.split(' ')[0] || '',
        lastName: displayName?.split(' ')[1] || '',
        role: 'user',
        phoneNumber: phoneNumber || '',
        emailVerified: emailVerified || false,
        signInMethod: providerData[0]?.providerId || '',
      }
    }

export default constructUser;