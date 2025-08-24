import { useEffect, useState } from "react";
import { usePluginApi } from "../../../../func/hooks/useWxpluginAPI";
import { Auth } from "firebase/auth";

export const useAuth = (): Auth | undefined => {
  const { awaitRegistration } = usePluginApi();

  const [ auth, setAuth ] = useState<Auth | undefined>(undefined);

  useEffect(() => {
    (async () => {
      try {
        const auth = await awaitRegistration('wx-login');
        
        const firebaseApp: Auth = auth.methods.find(method => method.name === 'getAuth')?.method();

        if (!firebaseApp) {
          console.error('Firebase app not found in wx-login plugin');
          return;
        }
        
        setAuth(firebaseApp);
      } catch (error) {
        console.error('Error fetching auth providers:', error);
      }
    })();
  }, []);

  return auth;
}